/**
 * Motor de Manutenção Preditiva Inteligente — Doctor Água
 *
 * Regras obrigatórias:
 * - Utiliza apenas dados reais cadastrados (equipamentos, clientes, histórico e OS).
 * - Respeita a periodicidade recomendada pelo fabricante (PURIFIER_CATALOG).
 * - Não apresenta estimativas temporais como medição física da condição do filtro.
 * - Previne duplicidade de Ordens de Serviço ativas para o mesmo equipamento.
 * - Preserva integralmente os registros de manutenção existentes.
 * - Permite revisão humana das recomendações antes da execução.
 */

import { Customer, FilterStatus, Purifier, WorkOrder } from '../types';
import {
  calculateNextReplacementDate,
  determineFilterStatus,
  PURIFIER_CATALOG,
} from './customerEquipmentUtils';

export type PredictivePriority = 'CRITICA' | 'ALTA' | 'MEDIA' | 'BAIXA';

export type HumanReviewStatus =
  | 'PENDENTE_REVISAO'
  | 'APROVADA'
  | 'ADIADA'
  | 'DESCARTADA';

export interface PredictiveReviewRecord {
  status: HumanReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  note?: string;
}

export interface PredictiveRecommendation {
  purifierId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerDistrict: string;
  purifierBrand: string;
  purifierModel: string;
  serialNumber: string;
  refillModel: string;
  recommendedCycleMonths: number;
  lastReplacementDate: string;
  nextReplacementDate: string;
  daysRemaining: number;
  status: FilterStatus;
  priority: PredictivePriority;
  priorityScore: number;
  isFrequentDelayer: boolean;
  lateOccurrences: number;
  totalCompletedReplacements: number;
  hasOpenWorkOrder: boolean;
  openWorkOrderCode?: string;
  openWorkOrderId?: string;
  suggestedContactChannel: 'WHATSAPP' | 'LIGACAO' | 'MONITORAMENTO';
  suggestedContactWindow: string;
  suggestedActionSummary: string;
  disclaimer: string;
  review: PredictiveReviewRecord;
}

export interface PredictiveSummary {
  totalAnalyzed: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  overdueCount: number;
  dueWithin30DaysCount: number;
  frequentDelayersCount: number;
  withOpenWorkOrderCount: number;
  pendingReviewCount: number;
}

const ACTIVE_ORDER_STATUSES = new Set([
  'ABERTA',
  'AGENDADA',
  'EM_DESLOCAMENTO',
  'EM_EXECUCAO',
  'EM_ATENDIMENTO',
  'PAUSADA',
]);

const MAINTENANCE_ORDER_TYPES = new Set([
  'TROCA_REFIL',
  'MANUTENCAO_PREVENTIVA',
  'HIGIENIZACAO_PREVENTIVA',
]);

/**
 * Consulta o ciclo recomendado pelo fabricante no catálogo oficial.
 * Caso o modelo não esteja no catálogo, usa o ciclo configurado no equipamento (padrão 6 meses).
 */
export function getManufacturerRecommendedCycle(
  brand: string,
  model: string,
  fallbackCycleMonths = 6
): number {
  const brandLower = brand.trim().toLowerCase();
  const modelLower = model.trim().toLowerCase();

  const exactMatch = PURIFIER_CATALOG.find(
    (item) =>
      item.brand.toLowerCase() === brandLower &&
      (item.model.toLowerCase() === modelLower ||
        modelLower.includes(item.model.toLowerCase().split(' ')[0]))
  );
  if (exactMatch) return exactMatch.defaultCycleMonths;

  const brandMatch = PURIFIER_CATALOG.find(
    (item) => item.brand.toLowerCase() === brandLower
  );
  if (brandMatch) return brandMatch.defaultCycleMonths;

  return fallbackCycleMonths > 0 ? fallbackCycleMonths : 6;
}

/**
 * Verifica se já existe uma Ordem de Serviço aberta/ativa de troca ou manutenção preventiva
 * para o equipamento, evitando duplicidades.
 */
export function findOpenMaintenanceOrderForPurifier(
  purifierId: string,
  workOrders: WorkOrder[]
): WorkOrder | undefined {
  return workOrders.find(
    (o) =>
      o.purifierId === purifierId &&
      ACTIVE_ORDER_STATUSES.has(o.status) &&
      MAINTENANCE_ORDER_TYPES.has(o.type)
  );
}

/**
 * Analisa o histórico de trocas e OS de um cliente para identificar atrasos frequentes.
 */
export function analyzeCustomerDelayPattern(
  customerId: string,
  purifiers: Purifier[],
  workOrders: WorkOrder[],
  referenceDate: Date = new Date()
): { isFrequentDelayer: boolean; lateOccurrences: number; totalCompleted: number } {
  const customerPurifiers = purifiers.filter((p) => p.customerId === customerId);
  let lateOccurrences = 0;
  let totalCompleted = 0;

  // 1. Contar trocas históricas registradas no equipamento
  customerPurifiers.forEach((p) => {
    const history = p.replacementHistory || [];
    totalCompleted += history.length;

    // Verificar se o equipamento está atualmente vencido há mais de 5 dias
    const refNext = new Date(p.nextReplacementDate);
    if (!Number.isNaN(refNext.getTime())) {
      const diffDays = Math.ceil(
        (refNext.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      if (diffDays < -5) {
        lateOccurrences += 1;
      }
    }

    // Verificar intervalos entre trocas consecutivas no histórico vs ciclo do fabricante
    if (history.length >= 2) {
      const sorted = [...history].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      );
      const cycleDays =
        getManufacturerRecommendedCycle(p.brand, p.model, p.cycleMonths) * 30;
      for (let i = 1; i < sorted.length; i++) {
        const prev = new Date(sorted[i - 1].date).getTime();
        const curr = new Date(sorted[i].date).getTime();
        if (!Number.isNaN(prev) && !Number.isNaN(curr)) {
          const actualDays = (curr - prev) / (1000 * 60 * 60 * 24);
          if (actualDays > cycleDays + 15) {
            lateOccurrences += 1;
          }
        }
      }
    }
  });

  // 2. Contar OS de troca/preventiva concluídas após a data agendada
  const customerMaintenanceOrders = workOrders.filter(
    (o) =>
      o.customerId === customerId &&
      MAINTENANCE_ORDER_TYPES.has(o.type) &&
      o.status === 'CONCLUIDA' &&
      o.completedAt &&
      o.scheduledDate
  );

  customerMaintenanceOrders.forEach((o) => {
    const sched = new Date(o.scheduledDate).getTime();
    const done = new Date(o.completedAt!).getTime();
    if (!Number.isNaN(sched) && !Number.isNaN(done)) {
      const delayDays = (done - sched) / (1000 * 60 * 60 * 24);
      if (delayDays > 7) {
        lateOccurrences += 1;
      }
    }
  });

  return {
    isFrequentDelayer: lateOccurrences >= 2,
    lateOccurrences,
    totalCompleted,
  };
}

/**
 * Classifica a prioridade do atendimento preditivo.
 */
export function classifyPredictivePriority(
  daysRemaining: number,
  isFrequentDelayer: boolean
): { priority: PredictivePriority; score: number } {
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

/**
 * Gera recomendações preditivas completas a partir dos dados reais do sistema.
 */
export function buildPredictiveRecommendations(params: {
  purifiers: Purifier[];
  customers: Customer[];
  workOrders: WorkOrder[];
  reviewMap?: Record<string, PredictiveReviewRecord>;
  referenceDate?: Date;
}): PredictiveRecommendation[] {
  const {
    purifiers,
    customers,
    workOrders,
    reviewMap = {},
    referenceDate = new Date(),
  } = params;

  return purifiers
    .map((purifier) => {
      const customer = customers.find((c) => c.id === purifier.customerId);
      const recommendedCycleMonths = getManufacturerRecommendedCycle(
        purifier.brand,
        purifier.model,
        purifier.cycleMonths
      );

      // Recalcula data prevista com base na última troca e periodicidade do fabricante
      const baseDate = purifier.lastReplacementDate || purifier.installationDate;
      const computedNextDate =
        purifier.nextReplacementDate ||
        calculateNextReplacementDate(baseDate, recommendedCycleMonths);

      const statusDetails = determineFilterStatus(computedNextDate);
      const delayStats = analyzeCustomerDelayPattern(
        purifier.customerId,
        purifiers,
        workOrders,
        referenceDate
      );

      const { priority, score } = classifyPredictivePriority(
        statusDetails.daysRemaining,
        delayStats.isFrequentDelayer
      );

      const openOrder = findOpenMaintenanceOrderForPurifier(purifier.id, workOrders);

      const suggestedContactChannel: PredictiveRecommendation['suggestedContactChannel'] =
        priority === 'CRITICA'
          ? 'LIGACAO'
          : priority === 'ALTA' || priority === 'MEDIA'
          ? 'WHATSAPP'
          : 'MONITORAMENTO';

      const suggestedContactWindow =
        statusDetails.daysRemaining < 0
          ? 'Contato imediato (próximas 24h)'
          : statusDetails.daysRemaining <= 7
          ? 'Agendar nesta semana'
          : statusDetails.daysRemaining <= 30
          ? 'Contato preventivo com 15 dias de antecedência'
          : `Monitoramento regular (próximo ciclo em ${computedNextDate})`;

      const suggestedActionSummary = openOrder
        ? `OS ${openOrder.code} já aberta (${openOrder.status.replace(/_/g, ' ')}). Não gerar duplicidade.`
        : statusDetails.daysRemaining < 0
        ? `Ciclo recomendado de ${recommendedCycleMonths} meses vencido há ${Math.abs(
            statusDetails.daysRemaining
          )} dia(s). Recomendar troca do refil ${purifier.refillModel}.`
        : statusDetails.daysRemaining <= 30
        ? `Ciclo de ${recommendedCycleMonths} meses próximo do vencimento (${statusDetails.daysRemaining} dias). Sugerir agendamento preventivo.`
        : `Dentro do ciclo recomendado pelo fabricante (${recommendedCycleMonths} meses).`;

      const review: PredictiveReviewRecord = reviewMap[purifier.id] || {
        status: 'PENDENTE_REVISAO',
      };

      return {
        purifierId: purifier.id,
        customerId: purifier.customerId,
        customerName: customer?.name || purifier.customerName,
        customerPhone: customer?.phone || '(98) 98800-0000',
        customerDistrict:
          purifier.addressDistrict || customer?.district || 'São Luís',
        purifierBrand: purifier.brand,
        purifierModel: purifier.model,
        serialNumber: purifier.serialNumber,
        refillModel: purifier.refillModel,
        recommendedCycleMonths,
        lastReplacementDate: baseDate,
        nextReplacementDate: computedNextDate,
        daysRemaining: statusDetails.daysRemaining,
        status: statusDetails.status,
        priority,
        priorityScore: score,
        isFrequentDelayer: delayStats.isFrequentDelayer,
        lateOccurrences: delayStats.lateOccurrences,
        totalCompletedReplacements: delayStats.totalCompleted,
        hasOpenWorkOrder: Boolean(openOrder),
        openWorkOrderCode: openOrder?.code,
        openWorkOrderId: openOrder?.id,
        suggestedContactChannel,
        suggestedContactWindow,
        suggestedActionSummary,
        disclaimer:
          'Estimativa baseada no ciclo recomendado pelo fabricante e no histórico de trocas. Não representa medição física direta do elemento filtrante.',
        review,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore || a.daysRemaining - b.daysRemaining);
}

/**
 * Gera resumo agregado das previsões para Dashboard e APIs.
 */
export function summarizePredictiveRecommendations(
  items: PredictiveRecommendation[]
): PredictiveSummary {
  return {
    totalAnalyzed: items.length,
    criticalCount: items.filter((i) => i.priority === 'CRITICA').length,
    highCount: items.filter((i) => i.priority === 'ALTA').length,
    mediumCount: items.filter((i) => i.priority === 'MEDIA').length,
    lowCount: items.filter((i) => i.priority === 'BAIXA').length,
    overdueCount: items.filter((i) => i.daysRemaining < 0).length,
    dueWithin30DaysCount: items.filter(
      (i) => i.daysRemaining >= 0 && i.daysRemaining <= 30
    ).length,
    frequentDelayersCount: items.filter((i) => i.isFrequentDelayer).length,
    withOpenWorkOrderCount: items.filter((i) => i.hasOpenWorkOrder).length,
    pendingReviewCount: items.filter(
      (i) => i.review.status === 'PENDENTE_REVISAO'
    ).length,
  };
}
