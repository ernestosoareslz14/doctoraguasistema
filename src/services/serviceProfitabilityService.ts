import {
  FinancialTransaction,
  FuelLog,
  Role,
  StockItem,
  Technician,
  WorkOrder,
} from '../types';

export interface ProfitabilityParameters {
  laborHourlyRate: number; // R$/hora da equipe técnica
  defaultServiceDurationMinutes: number; // Duração padrão quando não houver startedAt/completedAt
  fuelCostPerKm: number; // R$/km estimado de deslocamento
  defaultDistanceKm: number; // Km médio ida+volta por atendimento em São Luís
  updatedBy?: string;
  updatedAt?: string;
}

export const DEFAULT_PROFITABILITY_PARAMETERS: ProfitabilityParameters = {
  laborHourlyRate: 45.0,
  defaultServiceDurationMinutes: 60,
  fuelCostPerKm: 0.85,
  defaultDistanceKm: 12,
};

export interface ProfitabilityFilterOptions {
  startDate?: string; // YYYY-MM-DD
  endDate?: string;   // YYYY-MM-DD
  technicianId?: string;
  district?: string;
  serviceType?: string;
  onlyNegativeMargin?: boolean;
}

export interface WorkOrderProfitabilityItem {
  workOrderId: string;
  workOrderCode: string;
  customerName: string;
  technicianId?: string;
  technicianName: string;
  district: string;
  region: string;
  serviceType: string;
  completedDate: string;

  // Receita: Faturamento != Recebimento
  billedRevenue: number;       // Faturado (realizado em lançamento ou OS)
  receivedRevenue: number;     // Efetivamente recebido (status === PAGO)
  pendingRevenue: number;      // A receber
  revenueSource: 'FINANCEIRO' | 'OS_SEM_LANCAMENTO';

  // Custos
  materialsCost: number;       // Realizado (materiais baixados com custo conhecido)
  laborCost: number;           // Estimado por parâmetros / duração
  travelCost: number;          // Rateio de combustível ou estimado por km
  totalOperationalCost: number;

  // Margens separadas
  realizedCashMargin: number;        // receivedRevenue - materialsCost
  estimatedContributionMargin: number; // billedRevenue - totalOperationalCost
  estimatedMarginPercent: number;
  isNegativeMargin: boolean;

  // Confiabilidade e rastreabilidade de fontes
  hasUnknownCosts: boolean;
  unknownCostReasons: string[];
  marginClassification:
    | 'ESTIMADA_CUSTOS_DESCONHECIDOS'
    | 'ESTIMADA_PARAMETROS'
    | 'CONSOLIDADA';
  laborBasis: 'DURACAO_REAL' | 'PARAMETRO_PADRAO';
  travelBasis: 'RATEIO_COMBUSTIVEL' | 'ESTIMADO_KM';
  materialsCount: number;
}

export interface ProfitabilityBreakdownRow {
  key: string;
  label: string;
  ordersCount: number;
  negativeOrdersCount: number;
  billedRevenue: number;
  receivedRevenue: number;
  materialsCost: number;
  laborCost: number;
  travelCost: number;
  totalOperationalCost: number;
  estimatedMargin: number;
  estimatedMarginPercent: number;
}

export interface ProfitabilityReportResult {
  items: WorkOrderProfitabilityItem[];
  summary: {
    totalOrders: number;
    negativeMarginOrdersCount: number;
    unknownCostOrdersCount: number;
    billedRevenue: number;
    receivedRevenue: number;
    pendingRevenue: number;
    materialsCost: number;
    laborCost: number;
    travelCost: number;
    totalOperationalCost: number;
    realizedCashMargin: number;
    estimatedContributionMargin: number;
    estimatedMarginPercent: number;
  };
  byTechnician: ProfitabilityBreakdownRow[];
  byDistrict: ProfitabilityBreakdownRow[];
  byServiceType: ProfitabilityBreakdownRow[];
  parametersUsed: ProfitabilityParameters;
}

const AUTHORIZED_PROFITABILITY_ROLES: Role[] = ['ADMIN', 'GERENTE', 'FINANCEIRO'];

export function canAccessProfitability(role?: Role | null): boolean {
  if (!role) return false;
  return AUTHORIZED_PROFITABILITY_ROLES.includes(role);
}

function classifyRegionSaoLuis(district: string): string {
  const d = (district || '').toLowerCase();
  if (d.includes('calhau') || d.includes('renascen') || d.includes('ponta') || d.includes('olho d')) {
    return 'Zona Litorânea / Nobre';
  }
  if (d.includes('turu') || d.includes('cohama') || d.includes('cohajap') || d.includes('vinhais')) {
    return 'Zona Centro-Norte';
  }
  if (d.includes('centro') || d.includes('são francisco') || d.includes('anil')) {
    return 'Centro Histórico / Eixo Central';
  }
  return 'Demais Regiões (Ilha SLZ)';
}

function aggregateBreakdown(
  items: WorkOrderProfitabilityItem[],
  keyExtractor: (item: WorkOrderProfitabilityItem) => string
): ProfitabilityBreakdownRow[] {
  const map = new Map<string, ProfitabilityBreakdownRow>();

  for (const item of items) {
    const key = keyExtractor(item) || 'Não informado';
    const curr = map.get(key) || {
      key,
      label: key,
      ordersCount: 0,
      negativeOrdersCount: 0,
      billedRevenue: 0,
      receivedRevenue: 0,
      materialsCost: 0,
      laborCost: 0,
      travelCost: 0,
      totalOperationalCost: 0,
      estimatedMargin: 0,
      estimatedMarginPercent: 0,
    };

    curr.ordersCount += 1;
    if (item.isNegativeMargin) curr.negativeOrdersCount += 1;
    curr.billedRevenue = Number((curr.billedRevenue + item.billedRevenue).toFixed(2));
    curr.receivedRevenue = Number((curr.receivedRevenue + item.receivedRevenue).toFixed(2));
    curr.materialsCost = Number((curr.materialsCost + item.materialsCost).toFixed(2));
    curr.laborCost = Number((curr.laborCost + item.laborCost).toFixed(2));
    curr.travelCost = Number((curr.travelCost + item.travelCost).toFixed(2));
    curr.totalOperationalCost = Number((curr.totalOperationalCost + item.totalOperationalCost).toFixed(2));
    curr.estimatedMargin = Number((curr.estimatedMargin + item.estimatedContributionMargin).toFixed(2));
    curr.estimatedMarginPercent =
      curr.billedRevenue > 0
        ? Number(((curr.estimatedMargin / curr.billedRevenue) * 100).toFixed(1))
        : curr.estimatedMargin < 0
        ? -100
        : 0;

    map.set(key, curr);
  }

  return Array.from(map.values()).sort((a, b) => b.estimatedMargin - a.estimatedMargin);
}

export function calculateServiceProfitability(params: {
  workOrders: WorkOrder[];
  financialTransactions: FinancialTransaction[];
  stock: StockItem[];
  technicians: Technician[];
  fuelLogs?: FuelLog[];
  parameters?: Partial<ProfitabilityParameters>;
  filters?: ProfitabilityFilterOptions;
}): ProfitabilityReportResult {
  const {
    workOrders,
    financialTransactions,
    stock,
    technicians,
    fuelLogs = [],
    parameters: paramOverrides,
    filters = {},
  } = params;

  const parametersUsed: ProfitabilityParameters = {
    ...DEFAULT_PROFITABILITY_PARAMETERS,
    ...paramOverrides,
  };

  const stockMap = new Map(stock.map((s) => [s.id, s]));
  const techMap = new Map(technicians.map((t) => [t.id, t]));

  // Filtra apenas OS concluídas
  const completedOrders = workOrders.filter((o) => {
    if (o.status !== 'CONCLUIDA') return false;
    const refDate = (o.completedAt || o.scheduledDate || o.createdAt || '').slice(0, 10);
    if (filters.startDate && refDate < filters.startDate) return false;
    if (filters.endDate && refDate > filters.endDate) return false;
    if (filters.technicianId && filters.technicianId !== 'TODOS' && o.assignedTechId !== filters.technicianId) {
      return false;
    }
    if (filters.district && filters.district !== 'TODOS' && o.district !== filters.district) {
      return false;
    }
    if (filters.serviceType && filters.serviceType !== 'TODOS' && o.type !== filters.serviceType) {
      return false;
    }
    return true;
  });

  // Agrupa abastecimentos de combustível no período por técnico para rateio
  const completedCountByTech = new Map<string, number>();
  for (const o of completedOrders) {
    if (o.assignedTechId) {
      completedCountByTech.set(o.assignedTechId, (completedCountByTech.get(o.assignedTechId) || 0) + 1);
    }
  }

  const fuelTotalByTech = new Map<string, number>();
  for (const log of fuelLogs) {
    const logDate = (log.date || '').slice(0, 10);
    if (filters.startDate && logDate < filters.startDate) continue;
    if (filters.endDate && logDate > filters.endDate) continue;
    if (log.technicianId) {
      fuelTotalByTech.set(log.technicianId, (fuelTotalByTech.get(log.technicianId) || 0) + (log.totalCost || 0));
    }
  }

  const items: WorkOrderProfitabilityItem[] = [];

  for (const order of completedOrders) {
    const completedDate = (order.completedAt || order.scheduledDate || order.createdAt || '').slice(0, 10);
    const unknownCostReasons: string[] = [];

    // 1. Receitas vinculadas no módulo Financeiro (sem alterar os lançamentos originais)
    const linkedRevenues = financialTransactions.filter(
      (tx) =>
        tx.workOrderId === order.id &&
        tx.type === 'RECEITA' &&
        tx.status !== 'CANCELADO'
    );

    const hasFinancialRecord = linkedRevenues.length > 0;
    const billedRevenue = hasFinancialRecord
      ? Number(linkedRevenues.reduce((acc, tx) => acc + (tx.amount || 0), 0).toFixed(2))
      : Number((order.totalAmount || 0).toFixed(2));

    const receivedRevenue = hasFinancialRecord
      ? Number(
          linkedRevenues
            .filter((tx) => tx.status === 'PAGO')
            .reduce((acc, tx) => acc + (tx.amount || 0), 0)
            .toFixed(2)
        )
      : 0;

    const pendingRevenue = Number(Math.max(0, billedRevenue - receivedRevenue).toFixed(2));

    // 2. Custos de materiais/filtros/refis utilizados
    const mats = order.materialsUsed || order.materials || [];
    let materialsCost = 0;

    for (const mat of mats) {
      const stockItem = stockMap.get(mat.stockItemId);
      if (!stockItem || !stockItem.costPrice || stockItem.costPrice <= 0) {
        unknownCostReasons.push(`Custo de aquisição desconhecido para '${mat.name}'`);
      } else {
        materialsCost += stockItem.costPrice * mat.quantity;
      }
    }
    materialsCost = Number(materialsCost.toFixed(2));

    // Se for troca de refil/instalação e não houver nenhum material registrado na OS
    if (
      mats.length === 0 &&
      (order.type === 'TROCA_REFIL' || order.type === 'INSTALACAO_PURIFICADOR' || order.type === 'INSTALACAO_NOVA')
    ) {
      unknownCostReasons.push('OS de troca/instalação sem material vinculado para apuração de custo');
    }

    // 3. Custo de Mão de Obra
    let durationMin = parametersUsed.defaultServiceDurationMinutes;
    let laborBasis: 'DURACAO_REAL' | 'PARAMETRO_PADRAO' = 'PARAMETRO_PADRAO';

    if (order.startedAt && order.completedAt) {
      const diffMin = Math.round(
        (new Date(order.completedAt).getTime() - new Date(order.startedAt).getTime()) / 60000
      );
      if (Number.isFinite(diffMin) && diffMin >= 10 && diffMin <= 480) {
        durationMin = diffMin;
        laborBasis = 'DURACAO_REAL';
      }
    }
    const laborCost = Number(((durationMin / 60) * parametersUsed.laborHourlyRate).toFixed(2));

    // 4. Rateio de Deslocamento e Combustível
    let travelCost = Number((parametersUsed.fuelCostPerKm * parametersUsed.defaultDistanceKm).toFixed(2));
    let travelBasis: 'RATEIO_COMBUSTIVEL' | 'ESTIMADO_KM' = 'ESTIMADO_KM';

    if (order.assignedTechId) {
      const techFuelTotal = fuelTotalByTech.get(order.assignedTechId) || 0;
      const techOrderCount = completedCountByTech.get(order.assignedTechId) || 0;
      if (techFuelTotal > 0 && techOrderCount > 0) {
        travelCost = Number((techFuelTotal / techOrderCount).toFixed(2));
        travelBasis = 'RATEIO_COMBUSTIVEL';
      }
    }

    const totalOperationalCost = Number((materialsCost + laborCost + travelCost).toFixed(2));
    const realizedCashMargin = Number((receivedRevenue - materialsCost).toFixed(2));
    const estimatedContributionMargin = Number((billedRevenue - totalOperationalCost).toFixed(2));
    const estimatedMarginPercent =
      billedRevenue > 0
        ? Number(((estimatedContributionMargin / billedRevenue) * 100).toFixed(1))
        : estimatedContributionMargin < 0
        ? -100
        : 0;

    const hasUnknownCosts = unknownCostReasons.length > 0;
    const marginClassification = hasUnknownCosts
      ? 'ESTIMADA_CUSTOS_DESCONHECIDOS'
      : laborBasis === 'DURACAO_REAL' && travelBasis === 'RATEIO_COMBUSTIVEL' && hasFinancialRecord
      ? 'CONSOLIDADA'
      : 'ESTIMADA_PARAMETROS';

    const tech = order.assignedTechId ? techMap.get(order.assignedTechId) : undefined;
    const item: WorkOrderProfitabilityItem = {
      workOrderId: order.id,
      workOrderCode: order.code,
      customerName: order.customerName,
      technicianId: order.assignedTechId,
      technicianName: order.assignedTechName || tech?.name || 'Não atribuído',
      district: order.district || 'São Luís',
      region: classifyRegionSaoLuis(order.district),
      serviceType: order.type,
      completedDate,
      billedRevenue,
      receivedRevenue,
      pendingRevenue,
      revenueSource: hasFinancialRecord ? 'FINANCEIRO' : 'OS_SEM_LANCAMENTO',
      materialsCost,
      laborCost,
      travelCost,
      totalOperationalCost,
      realizedCashMargin,
      estimatedContributionMargin,
      estimatedMarginPercent,
      isNegativeMargin: estimatedContributionMargin < 0,
      hasUnknownCosts,
      unknownCostReasons,
      marginClassification,
      laborBasis,
      travelBasis,
      materialsCount: mats.reduce((acc, m) => acc + m.quantity, 0),
    };

    if (!filters.onlyNegativeMargin || item.isNegativeMargin) {
      items.push(item);
    }
  }

  const billedRevenue = Number(items.reduce((a, i) => a + i.billedRevenue, 0).toFixed(2));
  const receivedRevenue = Number(items.reduce((a, i) => a + i.receivedRevenue, 0).toFixed(2));
  const pendingRevenue = Number(items.reduce((a, i) => a + i.pendingRevenue, 0).toFixed(2));
  const materialsCost = Number(items.reduce((a, i) => a + i.materialsCost, 0).toFixed(2));
  const laborCost = Number(items.reduce((a, i) => a + i.laborCost, 0).toFixed(2));
  const travelCost = Number(items.reduce((a, i) => a + i.travelCost, 0).toFixed(2));
  const totalOperationalCost = Number((materialsCost + laborCost + travelCost).toFixed(2));
  const realizedCashMargin = Number((receivedRevenue - materialsCost).toFixed(2));
  const estimatedContributionMargin = Number((billedRevenue - totalOperationalCost).toFixed(2));

  return {
    items,
    summary: {
      totalOrders: items.length,
      negativeMarginOrdersCount: items.filter((i) => i.isNegativeMargin).length,
      unknownCostOrdersCount: items.filter((i) => i.hasUnknownCosts).length,
      billedRevenue,
      receivedRevenue,
      pendingRevenue,
      materialsCost,
      laborCost,
      travelCost,
      totalOperationalCost,
      realizedCashMargin,
      estimatedContributionMargin,
      estimatedMarginPercent:
        billedRevenue > 0
          ? Number(((estimatedContributionMargin / billedRevenue) * 100).toFixed(1))
          : 0,
    },
    byTechnician: aggregateBreakdown(items, (i) => i.technicianName),
    byDistrict: aggregateBreakdown(items, (i) => `${i.district} (${i.region})`),
    byServiceType: aggregateBreakdown(items, (i) => i.serviceType),
    parametersUsed,
  };
}
