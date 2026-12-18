import {
  Customer,
  FilterReplacementItem,
  FinancialTransaction,
  Purifier,
  Role,
  SaleRecord,
  StockItem,
  StockLocation,
  StockLocationBalance,
  Technician,
  WorkOrder,
} from '../types';
import { calculateInventoryForecast } from './inventoryForecastService';

export type ManagerialToolName =
  | 'consultar_trocas_refil_previstas'
  | 'ranking_tecnicos_os'
  | 'comparativo_faturamento_mensal'
  | 'clientes_sem_manutencao'
  | 'previsao_compra_refis'
  | 'resumo_operacional_gerencial';

export interface ManagerialToolInfo {
  name: ManagerialToolName;
  title: string;
  description: string;
  parameters: string[];
}

export const MANAGERIAL_TOOL_CATALOG: ManagerialToolInfo[] = [
  {
    name: 'consultar_trocas_refil_previstas',
    title: 'Trocas de Refil Previstas',
    description: 'Consulta trocas de refis com vencimento em um período (dias) e bairro específico.',
    parameters: ['periodDays', 'district', 'unitName'],
  },
  {
    name: 'ranking_tecnicos_os',
    title: 'Ranking de OS por Técnico',
    description: 'Apura ordens de serviço concluídas por técnico em determinado mês/ano.',
    parameters: ['month', 'year', 'unitName'],
  },
  {
    name: 'comparativo_faturamento_mensal',
    title: 'Comparativo de Faturamento Mensal',
    description: 'Compara faturamento e recebimentos do mês atual com o mês anterior.',
    parameters: ['referenceMonth', 'referenceYear', 'unitName'],
  },
  {
    name: 'clientes_sem_manutencao',
    title: 'Clientes sem Manutenção',
    description: 'Identifica clientes/equipamentos sem manutenção há mais de X meses.',
    parameters: ['monthsWithoutMaintenance', 'district', 'unitName'],
  },
  {
    name: 'previsao_compra_refis',
    title: 'Previsão de Compra de Refis',
    description: 'Calcula necessidade estimada de reposição de refis para os próximos X dias.',
    parameters: ['horizonDays', 'unitName'],
  },
  {
    name: 'resumo_operacional_gerencial',
    title: 'Resumo Operacional (Dia / Semana)',
    description: 'Consolida OS, trocas vencidas, vendas, recebimentos, estoque crítico e alertas.',
    parameters: ['scope', 'unitName'],
  },
];

export interface ManagerialQueryResponse {
  id: string;
  question: string;
  answer: string;
  toolName: ManagerialToolName | null;
  unsupported: boolean;
  appliedFilters: Record<string, string | number>;
  columns: string[];
  usedRows: Record<string, string | number>[];
  provider: 'GEMINI' | 'LOCAL_ROUTER';
  tokensUsed: number;
  createdAt: string;
  userName: string;
  userRole: Role;
  unitName: string;
}

export const AI_ASSISTANT_STORAGE_KEY = 'da360_managerial_ai_logs';
export const DEFAULT_AI_MONTHLY_QUOTA = 500_000;

export function canAccessManagerialAssistant(role?: Role | null): boolean {
  return role === 'ADMIN' || role === 'GERENTE';
}

export function selectManagerialToolAndParams(question: string): {
  toolName: ManagerialToolName | null;
  params: Record<string, string | number | undefined>;
} {
  const q = question.toLowerCase().trim();

  if (q.includes('resumo do dia') || q.includes('resumo diário') || q.includes('resumo diario')) {
    return { toolName: 'resumo_operacional_gerencial', params: { scope: 'DIA' } };
  }
  if (q.includes('resumo da semana') || q.includes('resumo semanal')) {
    return { toolName: 'resumo_operacional_gerencial', params: { scope: 'SEMANA' } };
  }

  if (
    (q.includes('troca') || q.includes('refi') || q.includes('filtro')) &&
    (q.includes('venc') || q.includes('semana') || q.includes('próxima') || q.includes('proxima') || q.includes('dias')) &&
    !q.includes('comprar')
  ) {
    const periodDays = q.includes('30') || q.includes('mês') || q.includes('mes') ? 30 : 7;
    const districtMatch = q.match(
      /\b(cohama|calhau|turu|renascença|renascenca|ponta d'areia|olho d'água|olho d'agua|centro|vinhais|cohajap|são francisco|sao francisco)\b/i
    );
    return {
      toolName: 'consultar_trocas_refil_previstas',
      params: {
        periodDays,
        district: districtMatch ? districtMatch[1] : undefined,
      },
    };
  }

  if (
    (q.includes('técnico') || q.includes('tecnico')) &&
    (q.includes('os') || q.includes('conclu') || q.includes('atendimento') || q.includes('mais'))
  ) {
    const monthMap: Record<string, number> = {
      janeiro: 1, fevereiro: 2, março: 3, marco: 3, abril: 4, maio: 5, junho: 6,
      julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
    };
    let month: number | undefined;
    for (const [mName, mNum] of Object.entries(monthMap)) {
      if (q.includes(mName)) {
        month = mNum;
        break;
      }
    }
    return {
      toolName: 'ranking_tecnicos_os',
      params: { month, year: new Date().getFullYear() },
    };
  }

  if (
    q.includes('fatur') ||
    q.includes('receb') ||
    q.includes('mês passado') ||
    q.includes('mes passado')
  ) {
    return { toolName: 'comparativo_faturamento_mensal', params: {} };
  }

  if (q.includes('sem manutenção') || q.includes('sem manutencao') || q.includes('meses sem')) {
    const match = q.match(/(\d+)\s*mes/);
    return {
      toolName: 'clientes_sem_manutencao',
      params: { monthsWithoutMaintenance: match ? Number(match[1]) : 8 },
    };
  }

  if (
    q.includes('comprar') ||
    q.includes('reposição') ||
    q.includes('reposicao') ||
    q.includes('precisar')
  ) {
    const dMatch = q.match(/(\d+)\s*dia/);
    return {
      toolName: 'previsao_compra_refis',
      params: { horizonDays: dMatch ? Number(dMatch[1]) : 30 },
    };
  }

  return { toolName: null, params: {} };
}

export interface ManagerialDataSnapshot {
  customers: Customer[];
  purifiers: Purifier[];
  filterReplacements: FilterReplacementItem[];
  workOrders: WorkOrder[];
  technicians: Technician[];
  stock: StockItem[];
  stockLocations: StockLocation[];
  stockBalances: StockLocationBalance[];
  financialTransactions: FinancialTransaction[];
  sales: SaleRecord[];
}

export function executeManagerialAssistantQuery(params: {
  question: string;
  user: { id: string; name: string; role: Role };
  unitName?: string;
  data: ManagerialDataSnapshot;
  referenceDate?: Date;
}): ManagerialQueryResponse {
  const { question, user, unitName = 'Matriz São Luís', data, referenceDate = new Date() } = params;

  if (!canAccessManagerialAssistant(user.role)) {
    throw new Error('Acesso negado: o Assistente Gerencial é exclusivo para Administrador e Gerente.');
  }

  const selection = selectManagerialToolAndParams(question);
  const estTokens = Math.max(75, Math.ceil(question.length * 2.2));
  let answer = '';
  let columns: string[] = [];
  let usedRows: Record<string, string | number>[] = [];
  let appliedFilters: Record<string, string | number> = { unidade: unitName };

  if (!selection.toolName) {
    answer =
      'Não consigo responder a esta pergunta com as ferramentas gerenciais disponíveis. Para sua segurança, não gero consultas livres nem invento números. Pergunte sobre: trocas de refis previstas, ranking de OS por técnico, comparativo de faturamento mensal, clientes sem manutenção, previsão de compra de refis ou resumo do dia/semana.';
  } else if (selection.toolName === 'consultar_trocas_refil_previstas') {
    const days = Number(selection.params.periodDays || 7);
    const district = selection.params.district ? String(selection.params.district) : undefined;
    const todayIso = referenceDate.toISOString().slice(0, 10);
    const limitIso = new Date(referenceDate.getTime() + days * 86400000).toISOString().slice(0, 10);

    const matched = data.filterReplacements.filter((fr) => {
      const matchDistrict =
        !district || (fr.district || '').toLowerCase().includes(district.toLowerCase());
      const due = (fr.scheduledDate || '').slice(0, 10);
      const matchDate = due >= todayIso && due <= limitIso;
      return matchDistrict && matchDate;
    });

    columns = ['Cliente', 'Bairro', 'Purificador / Refil', 'Vencimento', 'Status'];
    usedRows = matched.map((fr) => ({
      Cliente: fr.customerName,
      Bairro: fr.district || 'Não informado',
      'Purificador / Refil': `${fr.purifierModel} (${fr.refillModel})`,
      Vencimento: fr.scheduledDate,
      Status: fr.status,
    }));
    appliedFilters = {
      unidade: unitName,
      periodo: `${todayIso} até ${limitIso} (${days} dias)`,
      bairro: district || 'Todos',
    };
    answer = `Existem ${usedRows.length} troca(s) de refil com vencimento nos próximos ${days} dias${district ? ` no bairro ${district}` : ''}.`;
  } else if (selection.toolName === 'ranking_tecnicos_os') {
    const month = Number(selection.params.month || referenceDate.getMonth() + 1);
    const year = Number(selection.params.year || referenceDate.getFullYear());
    const monthPrefix = `${year}-${String(month).padStart(2, '0')}`;

    const completed = data.workOrders.filter((w) => {
      if (w.status !== 'CONCLUIDA') return false;
      const refDate = (w.completedAt || w.scheduledDate || w.createdAt || '').slice(0, 7);
      return refDate === monthPrefix;
    });

    const counts = new Map<string, number>();
    for (const o of completed) {
      const name = o.assignedTechName || 'Não atribuído';
      counts.set(name, (counts.get(name) || 0) + 1);
    }

    columns = ['Técnico', 'OS Concluídas', 'Competência'];
    usedRows = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tecnico, total]) => ({
        Técnico: tecnico,
        'OS Concluídas': total,
        Competência: monthPrefix,
      }));
    appliedFilters = { unidade: unitName, competencia: monthPrefix };
    answer =
      usedRows.length > 0
        ? `Em ${monthPrefix}, ${usedRows[0]['Técnico']} concluiu mais atendimentos (${usedRows[0]['OS Concluídas']} OS).`
        : `Não há ordens de serviço concluídas registradas na competência ${monthPrefix}.`;
  } else if (selection.toolName === 'comparativo_faturamento_mensal') {
    const currYear = referenceDate.getFullYear();
    const currMonth = referenceDate.getMonth() + 1;
    const prevDate = new Date(Date.UTC(currYear, currMonth - 2, 1));
    const currPrefix = `${currYear}-${String(currMonth).padStart(2, '0')}`;
    const prevPrefix = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, '0')}`;

    const sumMonth = (prefix: string) => {
      const fin = data.financialTransactions
        .filter((tx) => tx.type === 'RECEITA' && tx.status !== 'CANCELADO' && (tx.dueDate || '').startsWith(prefix))
        .reduce((a, tx) => a + (tx.amount || 0), 0);
      return Number(fin.toFixed(2));
    };

    const currTotal = sumMonth(currPrefix);
    const prevTotal = sumMonth(prevPrefix);
    const diff = Number((currTotal - prevTotal).toFixed(2));

    columns = ['Competência', 'Faturamento (R$)'];
    usedRows = [
      { Competência: `${currPrefix} (Mês Atual)`, 'Faturamento (R$)': currTotal },
      { Competência: `${prevPrefix} (Mês Anterior)`, 'Faturamento (R$)': prevTotal },
    ];
    appliedFilters = { unidade: unitName, mesAtual: currPrefix, mesAnterior: prevPrefix };
    answer = `Faturamento em ${currPrefix}: R$ ${currTotal.toFixed(2)} versus R$ ${prevTotal.toFixed(2)} em ${prevPrefix} (variação de ${diff >= 0 ? '+' : ''}R$ ${diff.toFixed(2)}).`;
  } else if (selection.toolName === 'clientes_sem_manutencao') {
    const months = Number(selection.params.monthsWithoutMaintenance || 8);
    const cutoff = new Date(referenceDate);
    cutoff.setMonth(cutoff.getMonth() - months);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const overduePurifiers = data.purifiers.filter((p) => {
      const last = (p.lastReplacementDate || p.installationDate || '').slice(0, 10);
      return !last || last < cutoffIso;
    });

    columns = ['Cliente', 'Equipamento', 'Última Troca', 'Bairro'];
    usedRows = overduePurifiers.map((p) => ({
      Cliente: p.customerName,
      Equipamento: `${p.brand} ${p.model}`,
      'Última Troca': p.lastReplacementDate || 'Sem registro',
      Bairro: p.addressDistrict || 'Não informado',
    }));
    appliedFilters = { unidade: unitName, corteMeses: months, dataLimite: cutoffIso };
    answer = `Foram identificados ${usedRows.length} equipamento(s)/cliente(s) há mais de ${months} meses sem manutenção registrada (antes de ${cutoffIso}).`;
  } else if (selection.toolName === 'previsao_compra_refis') {
    const horizonDays = Number(selection.params.horizonDays || 30);
    const forecast = calculateInventoryForecast({
      stock: data.stock.filter((s) => !s.isDeleted && s.category === 'REFIL'),
      workOrders: data.workOrders,
      sales: data.sales,
      predictiveRecommendations: data.filterReplacements.map((fr) => ({
        purifierId: fr.purifierId,
        customerId: fr.customerId,
        customerName: fr.customerName,
        district: fr.district,
        brand: '',
        model: fr.purifierModel,
        refillModel: fr.refillModel,
        cycleMonths: 6,
        estimatedNextDate: fr.scheduledDate,
        daysUntilDue: fr.daysRemaining,
        priority: fr.status === 'VENCIDO' ? 'CRITICA' : 'ALTA',
        priorityScore: 80,
        status: fr.status,
        hasOpenOrder: false,
        suggestedAction: 'Agendar troca',
        disclaimer: 'Previsão',
      })),
      referenceDate,
    });

    columns = ['SKU', 'Refil', 'Disponível', 'Demanda Prevista', 'Sugestão Compra', 'Custo Est. (R$)'];
    usedRows = forecast.items.map((item) => ({
      SKU: item.sku,
      Refil: item.name,
      Disponível: item.netAvailableStock,
      'Demanda Prevista': item.estimatedDemandNext30d,
      'Sugestão Compra': item.suggestedReorderQty,
      'Custo Est. (R$)': item.estimatedPurchaseCost,
    }));
    appliedFilters = { unidade: unitName, horizonteDias: horizonDays };
    const totalToBuy = forecast.items.reduce((a, i) => a + i.suggestedReorderQty, 0);
    const totalEstimatedCost = forecast.items.reduce((a, i) => a + i.estimatedPurchaseCost, 0);
    answer = `Para os próximos ${horizonDays} dias, a previsão estima necessidade de compra de ${totalToBuy} unidade(s) de refil (investimento estimado de R$ ${totalEstimatedCost.toFixed(2)}).`;
  } else if (selection.toolName === 'resumo_operacional_gerencial') {
    const scope = String(selection.params.scope || 'DIA').toUpperCase();
    const days = scope === 'SEMANA' ? 7 : 1;
    const sinceIso = new Date(referenceDate.getTime() - days * 86400000).toISOString().slice(0, 10);

    const openOs = data.workOrders.filter((w) => w.status !== 'CONCLUIDA' && w.status !== 'CANCELADA').length;
    const overdueRefills = data.filterReplacements.filter((f) => f.status === 'VENCIDO').length;
    const validSales = data.sales.filter((s) => s.status !== 'CANCELADO' && (s.createdAt || '').slice(0, 10) >= sinceIso);
    const receivedCash = data.financialTransactions
      .filter((tx) => tx.type === 'RECEITA' && tx.status === 'PAGO' && (tx.paymentDate || tx.dueDate || '').slice(0, 10) >= sinceIso)
      .reduce((a, tx) => a + (tx.amount || 0), 0);
    const lowStock = data.stock.filter((s) => !s.isDeleted && s.currentStock <= s.minStockAlert).length;

    columns = ['Indicador Operacional', 'Valor Atual'];
    usedRows = [
      { 'Indicador Operacional': 'OS em Aberto', 'Valor Atual': openOs },
      { 'Indicador Operacional': 'Trocas de Refil Vencidas', 'Valor Atual': overdueRefills },
      { 'Indicador Operacional': `Vendas Válidas (${scope})`, 'Valor Atual': validSales.length },
      { 'Indicador Operacional': `Recebimentos em Caixa (${scope})`, 'Valor Atual': `R$ ${receivedCash.toFixed(2)}` },
      { 'Indicador Operacional': 'Itens em Estoque Crítico', 'Valor Atual': lowStock },
    ];
    appliedFilters = { unidade: unitName, escopo: scope, desde: sinceIso };
    answer = `Resumo ${scope === 'SEMANA' ? 'da semana' : 'do dia'} (${unitName}): ${openOs} OS abertas, ${overdueRefills} troca(s) vencida(s), ${validSales.length} venda(s), R$ ${receivedCash.toFixed(2)} recebidos e ${lowStock} item(ns) com alerta de estoque mínimo.`;
  }

  return {
    id: `aiq-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    question,
    answer,
    toolName: selection.toolName,
    unsupported: !selection.toolName,
    appliedFilters,
    columns,
    usedRows,
    provider: 'LOCAL_ROUTER',
    tokensUsed: estTokens + usedRows.length * 12,
    createdAt: new Date().toISOString(),
    userName: user.name,
    userRole: user.role,
    unitName,
  };
}

export function buildManagerialAssistantExcelCsv(res: ManagerialQueryResponse): string {
  if (res.usedRows.length === 0) {
    return `\uFEFF"Pergunta";"${res.question}"\n"Resposta";"${res.answer}"`;
  }
  const cols = res.columns.length > 0 ? res.columns : Object.keys(res.usedRows[0]);
  const rows = res.usedRows.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(';'));
  return '\uFEFF' + [cols.map((c) => `"${c}"`).join(';'), ...rows].join('\n');
}

export function downloadManagerialAssistantExcel(res: ManagerialQueryResponse) {
  const csv = buildManagerialAssistantExcelCsv(res);
  const blob = new Blob([csv], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `assistente-gerencial-${res.toolName || 'consulta'}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
