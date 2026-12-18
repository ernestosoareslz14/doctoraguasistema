import { PrismaClient, WorkOrderStatus } from '@prisma/client';

export type ManagerialToolName =
  | 'consultar_trocas_refil_previstas'
  | 'ranking_tecnicos_os'
  | 'comparativo_faturamento_mensal'
  | 'clientes_sem_manutencao'
  | 'previsao_compra_refis'
  | 'resumo_operacional_gerencial';

export interface ManagerialToolDescriptor {
  name: ManagerialToolName;
  description: string;
  parameters: string[];
}

export const MANAGERIAL_TOOLS: ManagerialToolDescriptor[] = [
  {
    name: 'consultar_trocas_refil_previstas',
    description: 'Consulta trocas de refil previstas/vencendo por período (em dias) e bairro.',
    parameters: ['periodDays', 'district', 'unitName'],
  },
  {
    name: 'ranking_tecnicos_os',
    description: 'Ranking de ordens de serviço concluídas por técnico em um mês/ano ou período.',
    parameters: ['month', 'year', 'technicianName', 'unitName'],
  },
  {
    name: 'comparativo_faturamento_mensal',
    description: 'Comparativo de faturamento e recebimentos do mês atual versus mês anterior.',
    parameters: ['referenceMonth', 'referenceYear', 'unitName'],
  },
  {
    name: 'clientes_sem_manutencao',
    description: 'Lista clientes com equipamentos sem manutenção/troca há mais de X meses.',
    parameters: ['monthsWithoutMaintenance', 'district', 'unitName'],
  },
  {
    name: 'previsao_compra_refis',
    description: 'Calcula necessidade estimada de compra de refis para os próximos X dias.',
    parameters: ['horizonDays', 'unitName'],
  },
  {
    name: 'resumo_operacional_gerencial',
    description: 'Gera resumo automático do dia ou da semana (OS, trocas vencidas, vendas, recebimentos e estoque crítico).',
    parameters: ['scope', 'unitName'],
  },
];

export const AUTHORIZED_MANAGERIAL_ROLES = new Set(['ADMIN', 'GERENTE']);

export class ManagerialAssistantError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class ManagerialAssistantService {
  constructor(private readonly prisma: PrismaClient) {}

  private assertAuthorized(role?: string) {
    const normalized = String(role || '').toUpperCase();
    if (!AUTHORIZED_MANAGERIAL_ROLES.has(normalized)) {
      throw new ManagerialAssistantError(
        403,
        'FORBIDDEN',
        'Acesso restrito aos perfis Administrador e Gerente.'
      );
    }
  }

  async selectToolAndParamsWithAI(question: string): Promise<{
    toolName: ManagerialToolName | null;
    params: Record<string, unknown>;
    provider: string;
    tokensUsed: number;
  }> {
    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.AI_MODEL || 'gemini-2.0-flash';

    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && typeof fetch === 'function') {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const body = {
          contents: [{ role: 'user', parts: [{ text: question }] }],
          systemInstruction: {
            parts: [
              {
                text: 'Você é o roteador seguro do Assistente Gerencial da Doctor Água. Escolha APENAS uma ferramenta declarada e extraia os parâmetros. Nunca invente dados e nunca gere SQL. Se nenhuma ferramenta atender à pergunta, não chame nenhuma função.',
              },
            ],
          },
          tools: [
            {
              functionDeclarations: MANAGERIAL_TOOLS.map((t) => ({
                name: t.name,
                description: t.description,
                parameters: {
                  type: 'OBJECT',
                  properties: Object.fromEntries(
                    t.parameters.map((p) => [p, { type: 'STRING' }])
                  ),
                },
              })),
            },
          ],
        };

        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (resp.ok) {
          const json = (await resp.json()) as {
            candidates?: { content?: { parts?: { functionCall?: { name: string; args?: Record<string, unknown> } }[] } }[];
            usageMetadata?: { totalTokenCount?: number };
          };
          const call = json.candidates?.[0]?.content?.parts?.find((p) => p.functionCall)?.functionCall;
          const tokens = json.usageMetadata?.totalTokenCount || Math.max(80, question.length * 2);
          if (call && MANAGERIAL_TOOLS.some((t) => t.name === call.name)) {
            return {
              toolName: call.name as ManagerialToolName,
              params: call.args || {},
              provider: 'GEMINI',
              tokensUsed: tokens,
            };
          }
          return { toolName: null, params: {}, provider: 'GEMINI', tokensUsed: tokens };
        }
      } catch {
        // Fallback seguro para roteador determinístico parametrizado
      }
    }

    const q = question.toLowerCase();
    const estTokens = Math.max(60, Math.ceil(question.length * 1.8));

    if (q.includes('resumo do dia') || q.includes('resumo diário')) {
      return { toolName: 'resumo_operacional_gerencial', params: { scope: 'DIA' }, provider: 'LOCAL_ROUTER', tokensUsed: estTokens };
    }
    if (q.includes('resumo da semana') || q.includes('resumo semanal')) {
      return { toolName: 'resumo_operacional_gerencial', params: { scope: 'SEMANA' }, provider: 'LOCAL_ROUTER', tokensUsed: estTokens };
    }
    if ((q.includes('troca') || q.includes('refi')) && (q.includes('venc') || q.includes('semana') || q.includes('próxima') || q.includes('proxima'))) {
      const periodDays = q.includes('30') || q.includes('mês') || q.includes('mes') ? 30 : 7;
      const districtMatch = q.match(/\b(cohama|calhau|turu|renascença|renascenca|ponta d'areia|olho d'água|centro)\b/i);
      return {
        toolName: 'consultar_trocas_refil_previstas',
        params: { periodDays, district: districtMatch ? districtMatch[1] : undefined },
        provider: 'LOCAL_ROUTER',
        tokensUsed: estTokens,
      };
    }
    if ((q.includes('técnico') || q.includes('tecnico')) && (q.includes('os') || q.includes('conclu') || q.includes('atendimento'))) {
      const monthNames: Record<string, number> = {
        janeiro: 1, fevereiro: 2, março: 3, marco: 3, abril: 4, maio: 5, junho: 6,
        julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
      };
      let month: number | undefined;
      for (const [mName, mNum] of Object.entries(monthNames)) {
        if (q.includes(mName)) month = mNum;
      }
      return {
        toolName: 'ranking_tecnicos_os',
        params: { month, year: new Date().getFullYear() },
        provider: 'LOCAL_ROUTER',
        tokensUsed: estTokens,
      };
    }
    if (q.includes('fatur') || q.includes('receb') || q.includes('comparado ao mês') || q.includes('comparado ao mes')) {
      return {
        toolName: 'comparativo_faturamento_mensal',
        params: {},
        provider: 'LOCAL_ROUTER',
        tokensUsed: estTokens,
      };
    }
    if (q.includes('sem manutenção') || q.includes('sem manutencao') || q.includes('meses sem')) {
      const mMatch = q.match(/(\d+)\s*mes/);
      return {
        toolName: 'clientes_sem_manutencao',
        params: { monthsWithoutMaintenance: mMatch ? Number(mMatch[1]) : 8 },
        provider: 'LOCAL_ROUTER',
        tokensUsed: estTokens,
      };
    }
    if (q.includes('comprar') || q.includes('reposição') || q.includes('reposicao') || q.includes('precisar')) {
      const dMatch = q.match(/(\d+)\s*dia/);
      return {
        toolName: 'previsao_compra_refis',
        params: { horizonDays: dMatch ? Number(dMatch[1]) : 30 },
        provider: 'LOCAL_ROUTER',
        tokensUsed: estTokens,
      };
    }

    return { toolName: null, params: {}, provider: 'LOCAL_ROUTER', tokensUsed: estTokens };
  }

  async ask(input: {
    question: string;
    userId?: string;
    userName?: string;
    userRole?: string;
    unitName?: string;
  }) {
    this.assertAuthorized(input.userRole);
    const started = Date.now();
    const unitName = input.unitName || 'Matriz São Luís';

    const selection = await this.selectToolAndParamsWithAI(input.question);
    let answer = '';
    let usedRows: Record<string, unknown>[] = [];
    let appliedFilters: Record<string, unknown> = { unitName, ...selection.params };

    if (!selection.toolName) {
      answer =
        'Não foi possível responder a esta pergunta com as ferramentas gerenciais parametrizadas disponíveis. Tente perguntar sobre trocas de refis previstas, ranking de OS por técnico, comparativo de faturamento mensal, clientes sem manutenção ou previsão de compra de refis.';
    } else if (selection.toolName === 'consultar_trocas_refil_previstas') {
      const days = Number(selection.params.periodDays || 7);
      const district = selection.params.district ? String(selection.params.district) : undefined;
      const limitDate = new Date(Date.now() + days * 86400000);
      const items = await this.prisma.filterReplacement.findMany({
        where: {
          scheduledDate: { lte: limitDate },
          purifier: {
            isDeleted: false,
            ...(district
              ? { address: { district: { contains: district, mode: 'insensitive' } } }
              : {}),
          },
        },
        include: {
          purifier: {
            include: {
              customer: { select: { name: true } },
              address: { select: { district: true } },
            },
          },
          refillModel: { select: { name: true } },
        },
        take: 100,
      });

      usedRows = items.map((it) => ({
        cliente: it.purifier.customer.name,
        bairro: it.purifier.address?.district || 'Não informado',
        refil: it.refillModel?.name || 'Refil Padrão',
        vencimento: it.scheduledDate.toISOString().slice(0, 10),
        status: it.status,
      }));
      appliedFilters = { periodDays: days, district: district || 'Todos', unitName };
      answer = `Foram encontradas ${usedRows.length} troca(s) de refil previstas nos próximos ${days} dias${district ? ` no bairro ${district}` : ''}.`;
    } else if (selection.toolName === 'ranking_tecnicos_os') {
      const now = new Date();
      const month = Number(selection.params.month || now.getMonth() + 1);
      const year = Number(selection.params.year || now.getFullYear());
      const start = new Date(Date.UTC(year, month - 1, 1));
      const end = new Date(Date.UTC(year, month, 1));

      const orders = await this.prisma.workOrder.findMany({
        where: {
          isDeleted: false,
          status: WorkOrderStatus.CONCLUIDA,
          completedAt: { gte: start, lt: end },
        },
        include: { assignedTech: { select: { id: true, name: true } } },
      });

      const counts = new Map<string, { tecnico: string; concluidas: number }>();
      for (const o of orders) {
        const name = o.assignedTech?.name || 'Não atribuído';
        const curr = counts.get(name) || { tecnico: name, concluidas: 0 };
        curr.concluidas += 1;
        counts.set(name, curr);
      }
      usedRows = Array.from(counts.values()).sort((a, b) => b.concluidas - a.concluidas);
      appliedFilters = { month, year, unitName };
      answer =
        usedRows.length > 0
          ? `Líder em OS concluídas no período (${String(month).padStart(2, '0')}/${year}): ${usedRows[0].tecnico} com ${usedRows[0].concluidas} OS concluída(s).`
          : `Nenhuma OS concluída registrada no período ${String(month).padStart(2, '0')}/${year}.`;
    } else if (selection.toolName === 'comparativo_faturamento_mensal') {
      const now = new Date();
      const currStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
      const prevStart = new Date(Date.UTC(now.getFullYear(), now.getMonth() - 1, 1));

      const txs = await this.prisma.financialTransaction.findMany({
        where: {
          isDeleted: false,
          type: 'RECEITA',
          status: { not: 'CANCELADO' },
          dueDate: { gte: prevStart },
        },
      });

      let currBilled = 0;
      let prevBilled = 0;
      for (const tx of txs) {
        if (tx.dueDate >= currStart) currBilled += tx.amountCents / 100;
        else prevBilled += tx.amountCents / 100;
      }

      usedRows = [
        { periodo: 'Mês Atual', faturadoReais: Number(currBilled.toFixed(2)) },
        { periodo: 'Mês Anterior', faturadoReais: Number(prevBilled.toFixed(2)) },
      ];
      appliedFilters = { periodoAtual: currStart.toISOString().slice(0, 7), unitName };
      answer = `Faturamento do mês atual: R$ ${currBilled.toFixed(2)} vs. mês anterior: R$ ${prevBilled.toFixed(2)}.`;
    } else if (selection.toolName === 'clientes_sem_manutencao') {
      const months = Number(selection.params.monthsWithoutMaintenance || 8);
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - months);

      const purifiers = await this.prisma.purifier.findMany({
        where: {
          isDeleted: false,
          OR: [{ lastRefillDate: { lt: cutoff } }, { lastRefillDate: null }],
        },
        include: {
          customer: { select: { name: true, phone: true } },
          address: { select: { district: true } },
        },
        take: 100,
      });

      usedRows = purifiers.map((p) => ({
        cliente: p.customer.name,
        telefone: p.customer.phone,
        bairro: p.address?.district || 'Não informado',
        ultimaTroca: p.lastRefillDate ? p.lastRefillDate.toISOString().slice(0, 10) : 'Sem registro',
      }));
      appliedFilters = { monthsWithoutMaintenance: months, unitName };
      answer = `Identificados ${usedRows.length} equipamento(s)/cliente(s) há mais de ${months} meses sem registro de manutenção.`;
    } else if (selection.toolName === 'previsao_compra_refis') {
      const horizonDays = Number(selection.params.horizonDays || 30);
      const limitDate = new Date(Date.now() + horizonDays * 86400000);
      const [dueReplacements, stockItems] = await Promise.all([
        this.prisma.filterReplacement.findMany({
          where: { scheduledDate: { lte: limitDate } },
          include: { refillModel: { select: { id: true, name: true } } },
        }),
        this.prisma.stockItem.findMany({
          where: { isDeleted: false, category: 'REFIL' },
          include: { balances: true },
        }),
      ]);

      usedRows = stockItems.map((item) => {
        const available = item.balances.reduce((acc, b) => acc + b.availableQty, 0);
        const demand = dueReplacements.filter((r) => r.refillModelId === item.refillModelId).length;
        const suggestedBuy = Math.max(0, demand + item.minStockAlert - available);
        return {
          sku: item.sku,
          produto: item.name,
          estoqueDisponivel: available,
          demandaPrevista: demand,
          compraSugerida: suggestedBuy,
        };
      });
      appliedFilters = { horizonDays, unitName };
      answer = `Previsão calculada para os próximos ${horizonDays} dias sobre ${usedRows.length} modelo(s) de refil em catálogo.`;
    } else if (selection.toolName === 'resumo_operacional_gerencial') {
      const scope = String(selection.params.scope || 'DIA').toUpperCase();
      const days = scope === 'SEMANA' ? 7 : 1;
      const since = new Date(Date.now() - days * 86400000);

      const [openOrders, overdueFilters, salesCount] = await Promise.all([
        this.prisma.workOrder.count({ where: { isDeleted: false, status: { notIn: ['CONCLUIDA', 'CANCELADA'] } } }),
        this.prisma.filterReplacement.count({ where: { scheduledDate: { lt: new Date() } } }),
        this.prisma.sale.count({ where: { isDeleted: false, status: { not: 'CANCELADA' }, createdAt: { gte: since } } }),
      ]);

      usedRows = [
        { indicador: 'OS em Aberto', valor: openOrders },
        { indicador: 'Trocas de Refil Vencidas', valor: overdueFilters },
        { indicador: `Vendas (${scope})`, valor: salesCount },
      ];
      appliedFilters = { scope, unitName };
      answer = `Resumo ${scope === 'SEMANA' ? 'da semana' : 'do dia'}: ${openOrders} OS em aberto, ${overdueFilters} troca(s) vencida(s) e ${salesCount} venda(s) no período.`;
    }

    const executionTimeMs = Date.now() - started;

    await this.prisma.aIAssistantQuery.create({
      data: {
        userId: input.userId,
        userName: input.userName,
        userRole: input.userRole,
        unitName,
        promptQuery: input.question,
        responseText: answer,
        toolName: selection.toolName,
        toolParamsJson: JSON.stringify(appliedFilters),
        provider: selection.provider,
        tokensUsed: selection.tokensUsed,
        contextModule: 'ASSISTENTE_GERENCIAL',
        executionTimeMs,
      },
    });

    return {
      answer,
      toolName: selection.toolName,
      unsupported: !selection.toolName,
      appliedFilters,
      usedRows,
      provider: selection.provider,
      tokensUsed: selection.tokensUsed,
      executionTimeMs,
    };
  }

  async getQuotaUsage(role?: string) {
    this.assertAuthorized(role);
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const queries = await this.prisma.aIAssistantQuery.findMany({
      where: { createdAt: { gte: monthStart } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const tokensUsedMonth = queries.reduce((acc, q) => acc + (q.tokensUsed || 0), 0);
    const monthlyQuota = Number(process.env.AI_MONTHLY_TOKEN_QUOTA || 500000);
    return {
      monthlyQuota,
      tokensUsedMonth,
      remainingTokens: Math.max(0, monthlyQuota - tokensUsedMonth),
      queriesCountMonth: queries.length,
      recentQueries: queries,
    };
  }
}
