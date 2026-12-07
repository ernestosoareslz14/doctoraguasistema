/**
 * Serviço de Estoque Preditivo e Reposição Inteligente — Doctor Água
 *
 * Regras obrigatórias:
 * - Não altera saldos existentes durante o cálculo das previsões (operação read-only).
 * - Evita contagem duplicada de materiais transferidos entre loja e técnicos.
 * - Identifica previsões com histórico insuficiente.
 * - Não apresenta estimativas como valores confirmados.
 * - Não gera/aprova compras automaticamente sem aprovação administrativa.
 */

import { SaleRecord, StockItem, WorkOrder } from '../types';
import { PredictiveRecommendation } from '../utils/predictiveMaintenance';

export type StockRiskLevel = 'CRITICO' | 'ALTO' | 'MODERADO' | 'ADEQUADO';

export type PurchaseApprovalStatus =
  | 'AGUARDANDO_APROVACAO'
  | 'APROVADA'
  | 'REJEITADA';

export interface StockSupplyConfig {
  minStockAlert: number;
  leadTimeDays: number;
  supplierName: string;
  previousForecast30d?: number;
}

export interface StockLocationBreakdown {
  storeQty: number;
  techniciansQty: number;
}

export interface InventoryForecastItem {
  stockItemId: string;
  sku: string;
  name: string;
  category: StockItem['category'];
  supplierName: string;
  leadTimeDays: number;
  safetyStock: number;
  storeStock: number;
  techniciansStock: number;
  totalPhysicalStock: number;
  reservedForWorkOrders: number;
  netAvailableStock: number;
  consumed30d: number;
  consumed60d: number;
  consumed90d: number;
  previousForecast30d: number;
  forecastVariance30d: number;
  forecastAccuracyPercent: number | null;
  predictedReplacements30d: number;
  predictedReplacements60d: number;
  predictedReplacements90d: number;
  estimatedDemandNext30d: number;
  estimatedDemandNext90d: number;
  daysOfCover: number | null;
  suggestedReorderQty: number;
  unitCost: number;
  estimatedPurchaseCost: number;
  riskLevel: StockRiskLevel;
  insufficientHistory: boolean;
  disclaimer: string;
}

export interface InventoryForecastSummary {
  totalItemsAnalyzed: number;
  criticalRiskCount: number;
  highRiskCount: number;
  insufficientHistoryCount: number;
  totalReservedUnits: number;
  totalSuggestedReorderUnits: number;
  estimatedTotalPurchaseCost: number;
  disclaimer: string;
}

export interface PurchaseSuggestionRequest {
  id: string;
  stockItemId: string;
  sku: string;
  itemName: string;
  supplierName: string;
  requestedQty: number;
  unitCost: number;
  estimatedTotalCost: number;
  reason: string;
  status: PurchaseApprovalStatus;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

const ACTIVE_OS_STATUSES = new Set([
  'ABERTA',
  'AGENDADA',
  'EM_DESLOCAMENTO',
  'EM_EXECUCAO',
  'EM_ATENDIMENTO',
  'PAUSADA',
]);

function matchesStockItemToRefill(item: StockItem, refillModel: string, purifierModel: string): boolean {
  const itemName = item.name.toLowerCase();
  const refLower = (refillModel || '').toLowerCase();
  const purLower = (purifierModel || '').toLowerCase();

  if (refLower && (itemName.includes(refLower) || refLower.includes(itemName))) {
    return true;
  }

  // Match por tokens principais (ex: "C+3", "Soft Everest", "Euro-C+")
  const keyTokens = ['c+3', 'c+5', 'cz+7', 'avanti', 'soft everest', 'euro-c', 'fibra oca', 'consul', 'lorenzetti'];
  for (const token of keyTokens) {
    if (itemName.includes(token) && refLower.includes(token)) {
      return true;
    }
  }

  return item.compatibleModels.some(
    (m) =>
      purLower.includes(m.toLowerCase()) ||
      refLower.includes(m.toLowerCase())
  );
}

export function calculateInventoryForecast(params: {
  stock: StockItem[];
  workOrders: WorkOrder[];
  sales: SaleRecord[];
  predictiveRecommendations: PredictiveRecommendation[];
  supplyConfigs?: Record<string, Partial<StockSupplyConfig>>;
  locationBreakdown?: Record<string, StockLocationBreakdown>;
  referenceDate?: Date;
}): {
  items: InventoryForecastItem[];
  summary: InventoryForecastSummary;
} {
  const {
    stock,
    workOrders,
    sales,
    predictiveRecommendations,
    supplyConfigs = {},
    locationBreakdown = {},
    referenceDate = new Date(),
  } = params;

  const activeStock = stock.filter((s) => !s.isDeleted);
  const nowMs = referenceDate.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  const items: InventoryForecastItem[] = activeStock.map((item) => {
    const cfg = supplyConfigs[item.id] || {};
    const safetyStock =
      typeof cfg.minStockAlert === 'number' ? cfg.minStockAlert : item.minStockAlert || 5;
    const leadTimeDays = typeof cfg.leadTimeDays === 'number' ? cfg.leadTimeDays : 7;
    const supplierName = cfg.supplierName || 'Fornecedor Homologado Doctor Água';

    // 1. Saldos físicos sem duplicidade (Loja + Técnicos = total físico real)
    const breakdown = locationBreakdown[item.id];
    const storeStock = breakdown ? breakdown.storeQty : item.currentStock;
    const techniciansStock = breakdown ? breakdown.techniciansQty : 0;
    const totalPhysicalStock = storeStock + techniciansStock;

    // 2. Materiais reservados em Ordens de Serviço abertas/agendadas
    let reservedForWorkOrders = 0;
    workOrders.forEach((wo) => {
      if (!ACTIVE_OS_STATUSES.has(wo.status)) return;
      const mats = wo.materials || [];
      mats.forEach((m) => {
        if (m.stockItemId === item.id || m.partCode === item.sku) {
          reservedForWorkOrders += m.quantity || 0;
        }
      });
    });

    const netAvailableStock = Math.max(0, totalPhysicalStock - reservedForWorkOrders);

    // 3. Consumo real nos últimos 30, 60 e 90 dias (OS concluídas + vendas; transferências NÃO contam)
    let consumed30d = 0;
    let consumed60d = 0;
    let consumed90d = 0;
    let consumptionEventsCount = 0;

    workOrders.forEach((wo) => {
      if (wo.status !== 'CONCLUIDA') return;
      const dt = new Date(wo.completedAt || wo.scheduledDate || wo.createdAt).getTime();
      if (Number.isNaN(dt)) return;
      const ageDays = (nowMs - dt) / dayMs;
      if (ageDays < 0 || ageDays > 90) return;

      const used = wo.materialsUsed || wo.materials || [];
      used.forEach((m) => {
        if (m.stockItemId === item.id || m.partCode === item.sku) {
          const qty = m.quantity || 0;
          consumptionEventsCount += 1;
          consumed90d += qty;
          if (ageDays <= 60) consumed60d += qty;
          if (ageDays <= 30) consumed30d += qty;
        }
      });
    });

    sales.forEach((sale) => {
      if (sale.status === 'CANCELADO') return;
      const dt = new Date(sale.createdAt).getTime();
      if (Number.isNaN(dt)) return;
      const ageDays = (nowMs - dt) / dayMs;
      if (ageDays < 0 || ageDays > 90) return;

      (sale.items || []).forEach((si) => {
        if (si.stockItemId === item.id || si.sku === item.sku) {
          const qty = si.quantity || 0;
          consumptionEventsCount += 1;
          consumed90d += qty;
          if (ageDays <= 60) consumed60d += qty;
          if (ageDays <= 30) consumed30d += qty;
        }
      });
    });

    // Identifica histórico insuficiente quando há menos de 2 registros de consumo em 90 dias
    const insufficientHistory = consumptionEventsCount < 2;

    // 4. Demanda prevista pelas trocas futuras de filtros (vencidos + 30/60/90 dias)
    let predictedReplacements30d = 0;
    let predictedReplacements60d = 0;
    let predictedReplacements90d = 0;

    predictiveRecommendations.forEach((rec) => {
      if (!matchesStockItemToRefill(item, rec.refillModel, rec.purifierModel)) {
        return;
      }
      if (rec.daysRemaining <= 30) predictedReplacements30d += 1;
      if (rec.daysRemaining <= 60) predictedReplacements60d += 1;
      if (rec.daysRemaining <= 90) predictedReplacements90d += 1;
    });

    // 5. Demanda estimada e cálculo de reposição
    const avgMonthlyHistorical = consumed90d > 0 ? Math.ceil(consumed90d / 3) : 0;
    const estimatedDemandNext30d = Math.max(predictedReplacements30d, avgMonthlyHistorical);
    const estimatedDemandNext90d = Math.max(predictedReplacements90d, consumed90d);

    const targetStockForCycle = estimatedDemandNext30d + safetyStock;
    const suggestedReorderQty = Math.max(0, targetStockForCycle - netAvailableStock);

    const dailyDemand = estimatedDemandNext30d / 30;
    const daysOfCover =
      dailyDemand > 0 ? Math.round(netAvailableStock / dailyDemand) : null;

    // Comparativo previsto anterior vs realizado (30d)
    const previousForecast30d =
      typeof cfg.previousForecast30d === 'number'
        ? cfg.previousForecast30d
        : Math.max(predictedReplacements30d, consumed30d);
    const forecastVariance30d = consumed30d - previousForecast30d;
    const forecastAccuracyPercent =
      previousForecast30d > 0
        ? Math.max(
            0,
            Math.round(
              (1 - Math.abs(consumed30d - previousForecast30d) / previousForecast30d) * 100
            )
          )
        : null;

    // Classificação de risco de esgotamento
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

    const estimatedPurchaseCost = Number((suggestedReorderQty * item.costPrice).toFixed(2));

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
      previousForecast30d,
      forecastVariance30d,
      forecastAccuracyPercent,
      predictedReplacements30d,
      predictedReplacements60d,
      predictedReplacements90d,
      estimatedDemandNext30d,
      estimatedDemandNext90d,
      daysOfCover,
      suggestedReorderQty,
      unitCost: item.costPrice,
      estimatedPurchaseCost,
      riskLevel,
      insufficientHistory,
      disclaimer:
        'Estimativa baseada em consumo histórico e trocas previstas. Não representa compra ou consumo confirmado.',
    };
  });

  const riskOrder: Record<StockRiskLevel, number> = {
    CRITICO: 0,
    ALTO: 1,
    MODERADO: 2,
    ADEQUADO: 3,
  };
  items.sort((a, b) => riskOrder[a.riskLevel] - riskOrder[b.riskLevel] || b.suggestedReorderQty - a.suggestedReorderQty);

  const summary: InventoryForecastSummary = {
    totalItemsAnalyzed: items.length,
    criticalRiskCount: items.filter((i) => i.riskLevel === 'CRITICO').length,
    highRiskCount: items.filter((i) => i.riskLevel === 'ALTO').length,
    insufficientHistoryCount: items.filter((i) => i.insufficientHistory).length,
    totalReservedUnits: items.reduce((sum, i) => sum + i.reservedForWorkOrders, 0),
    totalSuggestedReorderUnits: items.reduce((sum, i) => sum + i.suggestedReorderQty, 0),
    estimatedTotalPurchaseCost: Number(
      items.reduce((sum, i) => sum + i.estimatedPurchaseCost, 0).toFixed(2)
    ),
    disclaimer:
      'As previsões de estoque e custos são estimativas de apoio à decisão e exigem aprovação administrativa antes da compra.',
  };

  return { items, summary };
}
