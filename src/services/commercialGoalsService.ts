/**
 * Serviço de Metas Comerciais e Desempenho do Vendedor — Doctor Água 360
 *
 * Regras obrigatórias:
 * - Utiliza fuso horário America/Fortaleza para fechamento diário e mensal.
 * - Desconsidera vendas canceladas ou estornadas.
 * - Impede contagem duplicada por ID/código de venda.
 * - Isola vendas por vendedor autenticado (exceto visão gerencial/admin).
 */

import { Role, SaleRecord } from '../types';

export interface CommercialGoal {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  periodMonth: string; // YYYY-MM em America/Fortaleza
  dailyTarget: number;
  monthlyTarget: number;
  effectiveFrom: string; // YYYY-MM-DD
  status: 'ATIVA' | 'HISTORICO';
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
}

export interface DailySalesPoint {
  date: string;
  label: string;
  vendido: number;
  metaDiaria: number;
}

export interface SellerPerformanceMetrics {
  todayKey: string;
  currentMonthKey: string;
  dailyTarget: number;
  soldToday: number;
  dailyCompletionPercent: number;
  dailyRemaining: number;
  monthlyTarget: number;
  soldThisMonth: number;
  monthlyCompletionPercent: number;
  monthlyRemaining: number;
  completedSalesCount: number;
  averageTicket: number;
  previousMonthSold: number;
  growthPercent: number | null;
  dailySeries: DailySalesPoint[];
}

export function getFortalezaDateKey(dateInput: Date | string = new Date()): string {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput.trim())) {
    return dateInput.trim();
  }
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Fortaleza',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getFortalezaMonthKey(dateInput: Date | string = new Date()): string {
  return getFortalezaDateKey(dateInput).slice(0, 7);
}

export function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(Date.UTC(y, m - 2, 1));
  const yy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${yy}-${mm}`;
}

export function canManageCommercialGoals(role?: Role, hasAdminEdit = false): boolean {
  if (role === 'ADMIN') return true;
  if (role === 'GERENTE' && hasAdminEdit) return true;
  return false;
}

export function canAccessCommercialModule(role?: Role): boolean {
  return (
    role === 'ADMIN' ||
    role === 'GERENTE' ||
    role === 'ATENDENTE_VENDEDOR' ||
    role === 'ATENDENTE' ||
    role === 'GESTOR' ||
    role === 'FINANCEIRO'
  );
}

/**
 * Deduplica vendas por ID/código e remove vendas canceladas/estornadas.
 */
export function getValidDeduplicatedSales(sales: SaleRecord[]): SaleRecord[] {
  const seen = new Set<string>();
  const valid: SaleRecord[] = [];
  for (const sale of sales) {
    if (sale.status === 'CANCELADO') continue;
    const key = sale.id || sale.code;
    if (seen.has(key)) continue;
    seen.add(key);
    valid.push(sale);
  }
  return valid;
}

/**
 * Filtra vendas visíveis para o usuário autenticado.
 * Vendedores veem exclusivamente suas próprias vendas atribuídas.
 */
export function filterSalesForSeller(
  sales: SaleRecord[],
  options: {
    userId?: string;
    userName?: string;
    role?: Role;
    selectedSellerId?: string;
  }
): SaleRecord[] {
  const valid = getValidDeduplicatedSales(sales);
  const { userId, userName, role, selectedSellerId } = options;

  const isManagerial = role === 'ADMIN' || role === 'GERENTE' || role === 'GESTOR';
  if (isManagerial) {
    if (!selectedSellerId || selectedSellerId === 'ALL') return valid;
    return valid.filter((s) => s.sellerId === selectedSellerId);
  }

  // Vendedor/Atendente: apenas vendas atribuídas a ele
  return valid.filter(
    (s) =>
      (userId && s.sellerId === userId) ||
      (userName && s.sellerName === userName)
  );
}

export function computeSellerPerformance(params: {
  sales: SaleRecord[];
  goals: CommercialGoal[];
  sellerId?: string;
  sellerName?: string;
  role?: Role;
  referenceDate?: Date;
}): SellerPerformanceMetrics {
  const {
    sales,
    goals,
    sellerId,
    sellerName,
    role,
    referenceDate = new Date(),
  } = params;

  const todayKey = getFortalezaDateKey(referenceDate);
  const currentMonthKey = todayKey.slice(0, 7);
  const previousMonthKey = getPreviousMonthKey(currentMonthKey);

  const scopedSales = filterSalesForSeller(sales, {
    userId: sellerId,
    userName: sellerName,
    role,
    selectedSellerId: sellerId || 'ALL',
  });

  // Meta ativa para o vendedor/período (ou soma das metas ativas na visão consolidada)
  const isManagerialAll =
    (role === 'ADMIN' || role === 'GERENTE' || role === 'GESTOR') &&
    (!sellerId || sellerId === 'ALL');

  const activeGoals = goals.filter(
    (g) => g.status === 'ATIVA' && g.periodMonth === currentMonthKey
  );

  const matchingGoals = isManagerialAll
    ? activeGoals
    : activeGoals.filter(
        (g) =>
          (sellerId && g.sellerId === sellerId) ||
          (sellerName && g.sellerName === sellerName)
      );

  const fallbackGoals =
    matchingGoals.length > 0
      ? matchingGoals
      : goals.filter(
          (g) =>
            g.status === 'ATIVA' &&
            (isManagerialAll ||
              (sellerId && g.sellerId === sellerId) ||
              (sellerName && g.sellerName === sellerName))
        );

  const dailyTarget = fallbackGoals.reduce((sum, g) => sum + (g.dailyTarget || 0), 0);
  const monthlyTarget = fallbackGoals.reduce((sum, g) => sum + (g.monthlyTarget || 0), 0);

  let soldToday = 0;
  let soldThisMonth = 0;
  let previousMonthSold = 0;
  let completedSalesCount = 0;

  for (const sale of scopedSales) {
    const saleDateKey = getFortalezaDateKey(sale.date || sale.createdAt);
    const saleMonthKey = saleDateKey.slice(0, 7);

    if (saleDateKey === todayKey) {
      soldToday += sale.totalAmount || 0;
    }
    if (saleMonthKey === currentMonthKey) {
      soldThisMonth += sale.totalAmount || 0;
      completedSalesCount += 1;
    } else if (saleMonthKey === previousMonthKey) {
      previousMonthSold += sale.totalAmount || 0;
    }
  }

  const dailyCompletionPercent =
    dailyTarget > 0 ? Math.min(999, Math.round((soldToday / dailyTarget) * 100)) : 0;
  const monthlyCompletionPercent =
    monthlyTarget > 0
      ? Math.min(999, Math.round((soldThisMonth / monthlyTarget) * 100))
      : 0;

  const dailyRemaining = Math.max(0, Number((dailyTarget - soldToday).toFixed(2)));
  const monthlyRemaining = Math.max(0, Number((monthlyTarget - soldThisMonth).toFixed(2)));
  const averageTicket =
    completedSalesCount > 0
      ? Number((soldThisMonth / completedSalesCount).toFixed(2))
      : 0;

  const growthPercent =
    previousMonthSold > 0
      ? Math.round(((soldThisMonth - previousMonthSold) / previousMonthSold) * 100)
      : null;

  // Série dos últimos 7 dias em America/Fortaleza
  const dailySeries: DailySalesPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(referenceDate.getTime() - i * 86400000);
    const key = getFortalezaDateKey(d);
    const daySold = scopedSales
      .filter((s) => getFortalezaDateKey(s.date || s.createdAt) === key)
      .reduce((sum, s) => sum + (s.totalAmount || 0), 0);
    dailySeries.push({
      date: key,
      label: `${key.slice(8, 10)}/${key.slice(5, 7)}`,
      vendido: Number(daySold.toFixed(2)),
      metaDiaria: dailyTarget,
    });
  }

  return {
    todayKey,
    currentMonthKey,
    dailyTarget,
    soldToday: Number(soldToday.toFixed(2)),
    dailyCompletionPercent,
    dailyRemaining,
    monthlyTarget,
    soldThisMonth: Number(soldThisMonth.toFixed(2)),
    monthlyCompletionPercent,
    monthlyRemaining,
    completedSalesCount,
    averageTicket,
    previousMonthSold: Number(previousMonthSold.toFixed(2)),
    growthPercent,
    dailySeries,
  };
}
