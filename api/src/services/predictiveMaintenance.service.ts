import { PrismaClient, FilterStatus, WorkOrderPriority, WorkOrderStatus } from '@prisma/client';

export type PredictivePriority = 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAIXA';
export type ReviewStatus = 'PENDENTE_REVISAO' | 'APROVADA' | 'ADIADA' | 'DESCARTADA';

export interface PredictiveQueryFilters {
  customerId?: string;
  purifierId?: string;
  district?: string;
  priority?: PredictivePriority;
  periodDays?: number;
}

const ACTIVE_ORDER_STATUSES: WorkOrderStatus[] = [
  'ABERTA',
  'AGENDADA',
  'EM_DESLOCAMENTO',
  'EM_EXECUCAO',
  'PAUSADA',
];

function computeDaysRemaining(nextDate: Date, referenceDate = new Date()): number {
  const ref = new Date(referenceDate);
  ref.setHours(0, 0, 0, 0);
  const target = new Date(nextDate);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

function mapFilterStatus(daysRemaining: number): FilterStatus {
  if (daysRemaining < 0) return 'VENCIDO';
  if (daysRemaining <= 7) return 'ALERTA_7_DIAS';
  if (daysRemaining <= 15) return 'ALERTA_15_DIAS';
  if (daysRemaining <= 30) return 'ALERTA_30_DIAS';
  return 'EM_DIA';
}

function classifyPriority(daysRemaining: number, isFrequentDelayer: boolean): {
  priority: PredictivePriority;
  score: number;
} {
  if (daysRemaining < -15 || (daysRemaining < 0 && isFrequentDelayer)) {
    return { priority: 'CRITICA', score: 95 };
  }
  if (daysRemaining < 0 || daysRemaining <= 7) {
    return { priority: 'ALTA', score: 80 };
  }
  if (daysRemaining <= 30) {
    return { priority: 'MEDIA', score: 55 };
  }
  return { priority: 'BAIXA', score: 20 };
}

export class PredictiveMaintenanceService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Consulta previsões reais a partir do PostgreSQL 16 (Purifier, PurifierModel, Customer, WorkOrder).
   */
  async listRecommendations(filters: PredictiveQueryFilters = {}) {
    const purifiers = await this.prisma.purifier.findMany({
      where: {
        isDeleted: false,
        ...(filters.customerId ? { customerId: filters.customerId } : {}),
        ...(filters.purifierId ? { id: filters.purifierId } : {}),
        ...(filters.district
          ? { address: { district: { contains: filters.district, mode: 'insensitive' } } }
          : {}),
      },
      include: {
        customer: true,
        address: true,
        purifierModel: {
          include: {
            compatibleRefills: {
              include: { refillModel: true },
              where: { isRecommended: true },
            },
          },
        },
        filterReplacements: {
          orderBy: { scheduledDate: 'desc' },
          take: 10,
        },
        workOrders: {
          where: {
            type: { in: ['TROCA_REFIL', 'MANUTENCAO_PREVENTIVA', 'HIGIENIZACAO_PREVENTIVA'] },
          },
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    const now = new Date();

    const items = purifiers
      .map((p) => {
        const cycleMonths = p.purifierModel.defaultCycleMonths || p.cycleMonths || 6;
        const daysRemaining = computeDaysRemaining(p.nextReplacementDate, now);
        const status = mapFilterStatus(daysRemaining);

        // Detecção de atraso frequente no histórico real
        const lateHistoryCount = p.filterReplacements.filter(
          (fr) =>
            fr.completedDate &&
            fr.completedDate.getTime() - fr.scheduledDate.getTime() > 7 * 24 * 60 * 60 * 1000
        ).length;
        const isFrequentDelayer = lateHistoryCount >= 2 || (daysRemaining < -5 && lateHistoryCount >= 1);

        const { priority, score } = classifyPriority(daysRemaining, isFrequentDelayer);

        const openOrder = p.workOrders.find((o) => ACTIVE_ORDER_STATUSES.includes(o.status));
        const recommendedRefill = p.purifierModel.compatibleRefills[0]?.refillModel;

        return {
          purifierId: p.id,
          customerId: p.customerId,
          customerName: p.customer.name,
          district: p.address?.district || 'Não informado',
          brand: p.purifierModel.brand,
          model: p.purifierModel.modelName,
          recommendedRefill: recommendedRefill?.name || 'Refil Homologado',
          recommendedCycleMonths: cycleMonths,
          lastReplacementDate: p.lastReplacementDate,
          nextReplacementDate: p.nextReplacementDate,
          daysRemaining,
          status,
          priority,
          priorityScore: score,
          isFrequentDelayer,
          lateHistoryCount,
          hasOpenWorkOrder: Boolean(openOrder),
          openWorkOrderCode: openOrder?.code || null,
          disclaimer:
            'Estimativa baseada no ciclo recomendado pelo fabricante e no histórico de trocas. Não representa medição física do elemento filtrante.',
        };
      })
      .filter((item) => {
        if (filters.priority && item.priority !== filters.priority) return false;
        if (typeof filters.periodDays === 'number' && item.daysRemaining > filters.periodDays) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.priorityScore - a.priorityScore || a.daysRemaining - b.daysRemaining);

    return items;
  }

  /**
   * Recalcula status e datas previstas no banco respeitando o ciclo do fabricante.
   */
  async recalculateAll() {
    const purifiers = await this.prisma.purifier.findMany({
      where: { isDeleted: false },
      include: { purifierModel: true },
    });

    let updatedCount = 0;
    const now = new Date();

    for (const p of purifiers) {
      const cycleMonths = p.purifierModel.defaultCycleMonths || p.cycleMonths || 6;
      const baseDate = p.lastReplacementDate || p.installationDate;
      const nextDate = new Date(baseDate);
      nextDate.setMonth(nextDate.getMonth() + cycleMonths);

      const daysRemaining = computeDaysRemaining(nextDate, now);
      const nextStatus = mapFilterStatus(daysRemaining);

      if (
        p.filterStatus !== nextStatus ||
        p.nextReplacementDate.toISOString().split('T')[0] !== nextDate.toISOString().split('T')[0]
      ) {
        await this.prisma.purifier.update({
          where: { id: p.id },
          data: {
            cycleMonths,
            nextReplacementDate: nextDate,
            filterStatus: nextStatus,
          },
        });
        updatedCount += 1;
      }
    }

    return { analyzed: purifiers.length, updated: updatedCount, executedAt: now.toISOString() };
  }

  /**
   * Cria Ordem de Serviço preventiva para um purificador, impedindo duplicidades.
   */
  async createWorkOrderIfNotExists(purifierId: string, createdByUserId?: string) {
    const existingOpen = await this.prisma.workOrder.findFirst({
      where: {
        purifierId,
        type: { in: ['TROCA_REFIL', 'MANUTENCAO_PREVENTIVA', 'HIGIENIZACAO_PREVENTIVA'] },
        status: { in: ACTIVE_ORDER_STATUSES },
      },
    });

    if (existingOpen) {
      return {
        created: false,
        duplicatePrevented: true,
        workOrder: existingOpen,
        message: `OS ${existingOpen.code} já está aberta para este equipamento.`,
      };
    }

    const purifier = await this.prisma.purifier.findUnique({
      where: { id: purifierId },
      include: { purifierModel: true },
    });

    if (!purifier) {
      throw new Error('Purificador não encontrado.');
    }

    const daysRemaining = computeDaysRemaining(purifier.nextReplacementDate);
    const priority: WorkOrderPriority =
      daysRemaining < -15 ? 'URGENTE' : daysRemaining <= 7 ? 'ALTA' : 'NORMAL';

    const code = `OS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const created = await this.prisma.workOrder.create({
      data: {
        code,
        customerId: purifier.customerId,
        addressId: purifier.addressId,
        purifierId: purifier.id,
        type: 'TROCA_REFIL',
        status: 'AGENDADA',
        priority,
        scheduledDate: new Date(),
        description: `Manutenção preditiva (${purifier.purifierModel.brand} ${purifier.purifierModel.modelName}). Ciclo recomendado: ${purifier.purifierModel.defaultCycleMonths} meses.`,
        createdById: createdByUserId,
      },
    });

    return {
      created: true,
      duplicatePrevented: false,
      workOrder: created,
      message: `OS ${created.code} criada com sucesso.`,
    };
  }
}
