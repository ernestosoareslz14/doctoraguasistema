import { PrismaClient, WorkOrderStatus } from '@prisma/client';

export interface BackendProfitabilityQuery {
  startDate?: string;
  endDate?: string;
  technicianId?: string;
  district?: string;
  serviceType?: string;
  laborHourlyRate?: number;
  defaultDurationMinutes?: number;
  fuelCostPerKm?: number;
  defaultDistanceKm?: number;
}

export class ServiceProfitabilityService {
  constructor(private readonly prisma: PrismaClient) {}

  async calculateProfitability(query: BackendProfitabilityQuery = {}) {
    const laborHourlyRate = Number(query.laborHourlyRate ?? 45);
    const defaultDurationMin = Number(query.defaultDurationMinutes ?? 60);
    const fuelCostPerKm = Number(query.fuelCostPerKm ?? 0.85);
    const defaultDistanceKm = Number(query.defaultDistanceKm ?? 12);

    const whereOrder: Record<string, unknown> = {
      isDeleted: false,
      status: WorkOrderStatus.CONCLUIDA,
    };

    if (query.technicianId && query.technicianId !== 'TODOS') {
      whereOrder.assignedTechId = query.technicianId;
    }
    if (query.serviceType && query.serviceType !== 'TODOS') {
      whereOrder.type = query.serviceType;
    }

    const [orders, transactions] = await Promise.all([
      this.prisma.workOrder.findMany({
        where: whereOrder,
        include: {
          customer: { select: { id: true, name: true } },
          address: { select: { district: true } },
          assignedTech: { select: { id: true, name: true } },
          materialsUsed: {
            include: {
              stockItem: { select: { id: true, name: true, costPriceCents: true } },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
      }),
      this.prisma.financialTransaction.findMany({
        where: {
          isDeleted: false,
          type: 'RECEITA',
          workOrderId: { not: null },
        },
      }),
    ]);

    const filteredOrders = orders.filter((o) => {
      const refDate = (o.completedAt || o.scheduledDate || o.createdAt).toISOString().slice(0, 10);
      if (query.startDate && refDate < query.startDate) return false;
      if (query.endDate && refDate > query.endDate) return false;
      if (query.district && query.district !== 'TODOS' && o.address?.district !== query.district) {
        return false;
      }
      return true;
    });

    const items = filteredOrders.map((order) => {
      const linked = transactions.filter(
        (t) => t.workOrderId === order.id && t.status !== 'CANCELADO'
      );

      const hasFinancialRecord = linked.length > 0;
      const billedRevenue = hasFinancialRecord
        ? linked.reduce((acc, t) => acc + t.amountCents / 100, 0)
        : order.totalCents / 100;

      const receivedRevenue = hasFinancialRecord
        ? linked
            .filter((t) => t.status === 'PAGO')
            .reduce((acc, t) => acc + t.amountCents / 100, 0)
        : 0;

      let materialsCost = 0;
      const unknownCostReasons: string[] = [];

      for (const mat of order.materialsUsed) {
        const unitCostCents = mat.unitCostCents > 0 ? mat.unitCostCents : mat.stockItem.costPriceCents;
        if (!unitCostCents || unitCostCents <= 0) {
          unknownCostReasons.push(`Custo desconhecido para '${mat.stockItem.name}'`);
        } else {
          materialsCost += (unitCostCents / 100) * mat.quantity;
        }
      }

      let durationMin = defaultDurationMin;
      let laborBasis: 'DURACAO_REAL' | 'PARAMETRO_PADRAO' = 'PARAMETRO_PADRAO';
      if (order.startedAt && order.completedAt) {
        const diff = Math.round((order.completedAt.getTime() - order.startedAt.getTime()) / 60000);
        if (diff >= 10 && diff <= 480) {
          durationMin = diff;
          laborBasis = 'DURACAO_REAL';
        }
      }

      const laborCost = Number(((durationMin / 60) * laborHourlyRate).toFixed(2));
      const travelCost = Number((fuelCostPerKm * defaultDistanceKm).toFixed(2));
      const totalOperationalCost = Number((materialsCost + laborCost + travelCost).toFixed(2));
      const realizedCashMargin = Number((receivedRevenue - materialsCost).toFixed(2));
      const estimatedContributionMargin = Number((billedRevenue - totalOperationalCost).toFixed(2));

      return {
        workOrderId: order.id,
        workOrderCode: order.code,
        customerName: order.customer.name,
        technicianName: order.assignedTech?.name || 'Não atribuído',
        district: order.address?.district || 'São Luís',
        serviceType: order.type,
        completedDate: (order.completedAt || order.scheduledDate || order.createdAt).toISOString().slice(0, 10),
        billedRevenue: Number(billedRevenue.toFixed(2)),
        receivedRevenue: Number(receivedRevenue.toFixed(2)),
        pendingRevenue: Number(Math.max(0, billedRevenue - receivedRevenue).toFixed(2)),
        materialsCost: Number(materialsCost.toFixed(2)),
        laborCost,
        travelCost,
        totalOperationalCost,
        realizedCashMargin,
        estimatedContributionMargin,
        isNegativeMargin: estimatedContributionMargin < 0,
        hasUnknownCosts: unknownCostReasons.length > 0,
        unknownCostReasons,
        laborBasis,
      };
    });

    const summary = {
      totalOrders: items.length,
      negativeMarginOrdersCount: items.filter((i) => i.isNegativeMargin).length,
      unknownCostOrdersCount: items.filter((i) => i.hasUnknownCosts).length,
      billedRevenue: Number(items.reduce((a, i) => a + i.billedRevenue, 0).toFixed(2)),
      receivedRevenue: Number(items.reduce((a, i) => a + i.receivedRevenue, 0).toFixed(2)),
      materialsCost: Number(items.reduce((a, i) => a + i.materialsCost, 0).toFixed(2)),
      laborCost: Number(items.reduce((a, i) => a + i.laborCost, 0).toFixed(2)),
      travelCost: Number(items.reduce((a, i) => a + i.travelCost, 0).toFixed(2)),
      totalOperationalCost: Number(items.reduce((a, i) => a + i.totalOperationalCost, 0).toFixed(2)),
      realizedCashMargin: Number(items.reduce((a, i) => a + i.realizedCashMargin, 0).toFixed(2)),
      estimatedContributionMargin: Number(items.reduce((a, i) => a + i.estimatedContributionMargin, 0).toFixed(2)),
    };

    return {
      items,
      summary,
      parametersUsed: {
        laborHourlyRate,
        defaultDurationMin,
        fuelCostPerKm,
        defaultDistanceKm,
      },
    };
  }
}
