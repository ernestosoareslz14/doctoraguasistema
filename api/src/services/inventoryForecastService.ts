import { PrismaClient, WorkOrderStatus } from '@prisma/client';

export type StockRiskLevel = 'CRITICO' | 'ALTO' | 'MODERADO' | 'ADEQUADO';

export interface InventoryForecastConfigInput {
  minStockAlert?: number;
  leadTimeDays?: number;
  supplierName?: string;
}

const ACTIVE_OS_STATUSES: WorkOrderStatus[] = [
  'ABERTA',
  'AGENDADA',
  'EM_DESLOCAMENTO',
  'EM_EXECUCAO',
  'PAUSADA',
];

export class InventoryForecastService {
  // Configurações em memória por item (complementa minStockAlert persistido no StockItem)
  private supplyConfigs = new Map<string, { leadTimeDays: number; supplierName: string }>();
  private purchaseRequests: Array<{
    id: string;
    stockItemId: string;
    sku: string;
    itemName: string;
    supplierName: string;
    requestedQty: number;
    unitCostCents: number;
    estimatedTotalCostCents: number;
    status: 'AGUARDANDO_APROVACAO' | 'APROVADA' | 'REJEITADA';
    requestedBy: string;
    requestedAt: string;
    reviewedBy?: string;
    reviewedAt?: string;
    reviewNote?: string;
  }> = [];

  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Calcula previsões de estoque e reposição sem alterar nenhum saldo existente.
   */
  async computeForecast() {
    const now = new Date();
    const d90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    const d60 = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
    const d30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [stockItems, movements, openOrders, purifiers] = await Promise.all([
      this.prisma.stockItem.findMany({
        where: { isDeleted: false },
        include: {
          balances: {
            include: { stockLocation: true },
          },
          refillModel: true,
        },
      }),
      this.prisma.stockMovement.findMany({
        where: {
          createdAt: { gte: d90 },
          // Transferências internas loja <-> técnico NUNCA entram como consumo
          type: { in: ['SAIDA_OS', 'SAIDA_VENDA'] },
        },
      }),
      this.prisma.workOrder.findMany({
        where: {
          isDeleted: false,
          status: { in: ACTIVE_OS_STATUSES },
        },
        include: {
          materials: true,
        },
      }),
      this.prisma.purifier.findMany({
        where: { isDeleted: false },
        include: {
          purifierModel: {
            include: {
              compatibleRefills: {
                include: { refillModel: true },
              },
            },
          },
        },
      }),
    ]);

    const items = stockItems.map((item) => {
      const cfg = this.supplyConfigs.get(item.id);
      const leadTimeDays = cfg?.leadTimeDays ?? 7;
      const supplierName = cfg?.supplierName ?? 'Fornecedor Homologado';
      const safetyStock = item.minStockAlert;

      // Saldos por localização sem contagem duplicada
      let storeStock = 0;
      let techniciansStock = 0;
      item.balances.forEach((b) => {
        if (b.stockLocation.type === 'VEICULO_TECNICO') {
          techniciansStock += b.quantity;
        } else {
          storeStock += b.quantity;
        }
      });
      const totalPhysicalStock = storeStock + techniciansStock;

      // Reservas para OS abertas
      let reservedForWorkOrders = 0;
      openOrders.forEach((wo) => {
        wo.materials.forEach((m) => {
          if (m.stockItemId === item.id) {
            reservedForWorkOrders += m.quantity;
          }
        });
      });
      const netAvailableStock = Math.max(0, totalPhysicalStock - reservedForWorkOrders);

      // Consumo 30 / 60 / 90 dias
      const itemMoves = movements.filter((m) => m.stockItemId === item.id);
      const consumed90d = itemMoves.reduce((sum, m) => sum + m.quantity, 0);
      const consumed60d = itemMoves
        .filter((m) => m.createdAt >= d60)
        .reduce((sum, m) => sum + m.quantity, 0);
      const consumed30d = itemMoves
        .filter((m) => m.createdAt >= d30)
        .reduce((sum, m) => sum + m.quantity, 0);

      const insufficientHistory = itemMoves.length < 2;

      // Demanda prevista pelas trocas de filtros futuras
      let predictedReplacements30d = 0;
      let predictedReplacements60d = 0;
      let predictedReplacements90d = 0;

      purifiers.forEach((p) => {
        const matchesRefill =
          (item.refillModelId &&
            p.purifierModel.compatibleRefills.some((cr) => cr.refillModelId === item.refillModelId)) ||
          item.name.toLowerCase().includes(p.purifierModel.brand.toLowerCase());

        if (!matchesRefill) return;

        const diffDays = Math.ceil(
          (p.nextReplacementDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffDays <= 30) predictedReplacements30d += 1;
        if (diffDays <= 60) predictedReplacements60d += 1;
        if (diffDays <= 90) predictedReplacements90d += 1;
      });

      const avgMonthlyHist = consumed90d > 0 ? Math.ceil(consumed90d / 3) : 0;
      const estimatedDemandNext30d = Math.max(predictedReplacements30d, avgMonthlyHist);
      const estimatedDemandNext90d = Math.max(predictedReplacements90d, consumed90d);

      const suggestedReorderQty = Math.max(
        0,
        estimatedDemandNext30d + safetyStock - netAvailableStock
      );

      const dailyDemand = estimatedDemandNext30d / 30;
      const daysOfCover =
        dailyDemand > 0 ? Math.round(netAvailableStock / dailyDemand) : null;

      let riskLevel: StockRiskLevel = 'ADEQUADO';
      if (
        netAvailableStock < estimatedDemandNext30d ||
        netAvailableStock <= 0 ||
        (daysOfCover !== null && daysOfCover <= leadTimeDays)
      ) {
        riskLevel = 'CRITICO';
      } else if (
        netAvailableStock <= safetyStock ||
        (daysOfCover !== null && daysOfCover <= leadTimeDays + 15)
      ) {
        riskLevel = 'ALTO';
      } else if (daysOfCover !== null && daysOfCover <= 45) {
        riskLevel = 'MODERADO';
      }

      return {
        stockItemId: item.id,
        sku: item.sku,
        name: item.name,
        category: item.category,
        supplierName,
        leadTimeDays,
        safetyStock,
        storeStock,
        techniciansStock,
        totalPhysicalStock,
        reservedForWorkOrders,
        netAvailableStock,
        consumed30d,
        consumed60d,
        consumed90d,
        predictedReplacements30d,
        predictedReplacements60d,
        predictedReplacements90d,
        estimatedDemandNext30d,
        estimatedDemandNext90d,
        daysOfCover,
        suggestedReorderQty,
        unitCostCents: item.costPriceCents,
        estimatedPurchaseCostCents: suggestedReorderQty * item.costPriceCents,
        riskLevel,
        insufficientHistory,
        disclaimer:
          'Estimativa baseada em histórico de consumo e trocas previstas. Não representa valor confirmado.',
      };
    });

    return {
      generatedAt: now.toISOString(),
      summary: {
        totalItemsAnalyzed: items.length,
        criticalRiskCount: items.filter((i) => i.riskLevel === 'CRITICO').length,
        highRiskCount: items.filter((i) => i.riskLevel === 'ALTO').length,
        insufficientHistoryCount: items.filter((i) => i.insufficientHistory).length,
        totalSuggestedReorderUnits: items.reduce((s, i) => s + i.suggestedReorderQty, 0),
        estimatedTotalPurchaseCostCents: items.reduce(
          (s, i) => s + i.estimatedPurchaseCostCents,
          0
        ),
      },
      items,
    };
  }

  async updateSupplyConfig(stockItemId: string, input: InventoryForecastConfigInput) {
    if (typeof input.minStockAlert === 'number') {
      await this.prisma.stockItem.update({
        where: { id: stockItemId },
        data: { minStockAlert: input.minStockAlert },
      });
    }
    const prev = this.supplyConfigs.get(stockItemId) || {
      leadTimeDays: 7,
      supplierName: 'Fornecedor Homologado',
    };
    this.supplyConfigs.set(stockItemId, {
      leadTimeDays: input.leadTimeDays ?? prev.leadTimeDays,
      supplierName: input.supplierName ?? prev.supplierName,
    });
    return { stockItemId, ...this.supplyConfigs.get(stockItemId), minStockAlert: input.minStockAlert };
  }

  async createPurchaseSuggestion(stockItemId: string, requestedQty?: number, requestedBy = 'Operador') {
    const forecast = await this.computeForecast();
    const item = forecast.items.find((i) => i.stockItemId === stockItemId);
    if (!item) throw new Error('Item de estoque não encontrado.');

    const qty = requestedQty && requestedQty > 0 ? requestedQty : Math.max(1, item.suggestedReorderQty);
    const req = {
      id: `req-${Date.now()}`,
      stockItemId: item.stockItemId,
      sku: item.sku,
      itemName: item.name,
      supplierName: item.supplierName,
      requestedQty: qty,
      unitCostCents: item.unitCostCents,
      estimatedTotalCostCents: qty * item.unitCostCents,
      status: 'AGUARDANDO_APROVACAO' as const,
      requestedBy,
      requestedAt: new Date().toISOString(),
    };
    this.purchaseRequests.unshift(req);
    return req;
  }

  listPurchaseRequests() {
    return this.purchaseRequests;
  }

  reviewPurchaseRequest(
    requestId: string,
    decision: 'APROVADA' | 'REJEITADA',
    reviewedBy: string,
    reviewNote?: string
  ) {
    const req = this.purchaseRequests.find((r) => r.id === requestId);
    if (!req) throw new Error('Solicitação de compra não encontrada.');
    req.status = decision;
    req.reviewedBy = reviewedBy;
    req.reviewedAt = new Date().toISOString();
    req.reviewNote = reviewNote;
    return req;
  }
}
