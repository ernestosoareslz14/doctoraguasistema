import { PrismaClient } from '@prisma/client';

export interface BackendCommercialGoal {
  id: string;
  sellerId: string;
  sellerName: string;
  periodMonth: string; // YYYY-MM
  dailyTargetCents: number;
  monthlyTargetCents: number;
  effectiveFrom: string;
  status: 'ATIVA' | 'HISTORICO';
  createdBy: string;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
}

export function toFortalezaDateKey(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export class CommercialGoalsService {
  private goals: BackendCommercialGoal[] = [];

  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Lista metas autorizadas: vendedor vê apenas as suas; admin/gerente vê todas ou filtra por vendedor.
   */
  listGoals(params: { userId: string; role: string; sellerId?: string }) {
    const { userId, role, sellerId } = params;
    const isAdminOrManager = role === 'ADMIN' || role === 'GERENTE' || role === 'GESTOR';

    if (!isAdminOrManager) {
      return this.goals.filter((g) => g.sellerId === userId);
    }

    if (sellerId && sellerId !== 'ALL') {
      return this.goals.filter((g) => g.sellerId === sellerId);
    }
    return this.goals;
  }

  /**
   * Cria nova meta comercial (somente ADMIN ou GERENTE autorizado).
   */
  createGoal(input: {
    sellerId: string;
    sellerName: string;
    periodMonth: string;
    dailyTargetCents: number;
    monthlyTargetCents: number;
    effectiveFrom?: string;
    createdBy: string;
    notes?: string;
  }): BackendCommercialGoal {
    // Arquiva metas ativas anteriores do mesmo vendedor e mês
    this.goals = this.goals.map((g) =>
      g.sellerId === input.sellerId &&
      g.periodMonth === input.periodMonth &&
      g.status === 'ATIVA'
        ? { ...g, status: 'HISTORICO', updatedAt: new Date().toISOString() }
        : g
    );

    const goal: BackendCommercialGoal = {
      id: `goal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sellerId: input.sellerId,
      sellerName: input.sellerName,
      periodMonth: input.periodMonth,
      dailyTargetCents: Math.max(0, Math.round(input.dailyTargetCents)),
      monthlyTargetCents: Math.max(0, Math.round(input.monthlyTargetCents)),
      effectiveFrom: input.effectiveFrom || toFortalezaDateKey(),
      status: 'ATIVA',
      createdBy: input.createdBy,
      createdAt: new Date().toISOString(),
      notes: input.notes,
    };

    this.goals.unshift(goal);
    return goal;
  }

  /**
   * Atualiza uma meta existente mantendo validação.
   */
  updateGoal(
    id: string,
    patch: {
      dailyTargetCents?: number;
      monthlyTargetCents?: number;
      effectiveFrom?: string;
      status?: 'ATIVA' | 'HISTORICO';
      notes?: string;
    }
  ): BackendCommercialGoal {
    const idx = this.goals.findIndex((g) => g.id === id);
    if (idx === -1) {
      throw new Error('Meta comercial não encontrada.');
    }

    const updated: BackendCommercialGoal = {
      ...this.goals[idx],
      ...(typeof patch.dailyTargetCents === 'number'
        ? { dailyTargetCents: Math.max(0, Math.round(patch.dailyTargetCents)) }
        : {}),
      ...(typeof patch.monthlyTargetCents === 'number'
        ? { monthlyTargetCents: Math.max(0, Math.round(patch.monthlyTargetCents)) }
        : {}),
      ...(patch.effectiveFrom ? { effectiveFrom: patch.effectiveFrom } : {}),
      ...(patch.status ? { status: patch.status } : {}),
      ...(typeof patch.notes === 'string' ? { notes: patch.notes } : {}),
      updatedAt: new Date().toISOString(),
    };

    this.goals[idx] = updated;
    return updated;
  }

  /**
   * Consulta vendas reais no PostgreSQL (sem canceladas e isoladas por vendedor).
   */
  async listSellerSales(params: { userId: string; role: string; sellerId?: string }) {
    const isAdminOrManager = params.role === 'ADMIN' || params.role === 'GERENTE' || params.role === 'GESTOR';
    const targetSellerId = isAdminOrManager ? params.sellerId : params.userId;

    const sales = await this.prisma.sale.findMany({
      where: {
        status: { not: 'CANCELADO' },
        ...(targetSellerId && targetSellerId !== 'ALL' ? { sellerId: targetSellerId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    return sales;
  }

  /**
   * Calcula desempenho em America/Fortaleza com base nas vendas válidas e metas ativas.
   */
  async getSellerPerformance(params: { userId: string; role: string; sellerId?: string }) {
    const todayKey = toFortalezaDateKey();
    const currentMonthKey = todayKey.slice(0, 7);

    const sales = await this.listSellerSales(params);
    const goals = this.listGoals(params).filter(
      (g) => g.status === 'ATIVA' && g.periodMonth === currentMonthKey
    );

    const dailyTargetCents = goals.reduce((s, g) => s + g.dailyTargetCents, 0);
    const monthlyTargetCents = goals.reduce((s, g) => s + g.monthlyTargetCents, 0);

    let soldTodayCents = 0;
    let soldMonthCents = 0;
    let completedSalesCount = 0;

    // Deduplicação por ID
    const seen = new Set<string>();
    for (const sale of sales) {
      if (seen.has(sale.id)) continue;
      seen.add(sale.id);

      const saleKey = toFortalezaDateKey(sale.createdAt);
      if (saleKey === todayKey) {
        soldTodayCents += sale.totalCents;
      }
      if (saleKey.slice(0, 7) === currentMonthKey) {
        soldMonthCents += sale.totalCents;
        completedSalesCount += 1;
      }
    }

    return {
      timezone: 'America/Fortaleza',
      todayKey,
      currentMonthKey,
      dailyTargetCents,
      soldTodayCents,
      dailyCompletionPercent:
        dailyTargetCents > 0 ? Math.round((soldTodayCents / dailyTargetCents) * 100) : 0,
      dailyRemainingCents: Math.max(0, dailyTargetCents - soldTodayCents),
      monthlyTargetCents,
      soldMonthCents,
      monthlyCompletionPercent:
        monthlyTargetCents > 0 ? Math.round((soldMonthCents / monthlyTargetCents) * 100) : 0,
      monthlyRemainingCents: Math.max(0, monthlyTargetCents - soldMonthCents),
      completedSalesCount,
      averageTicketCents:
        completedSalesCount > 0 ? Math.round(soldMonthCents / completedSalesCount) : 0,
    };
  }
}
