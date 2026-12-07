import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { CommercialGoalsService } from '../services/commercialGoals.service.js';

interface AuthContext {
  userId: string;
  role: string;
  canManageGoals: boolean;
}

function extractAuthContext(request: FastifyRequest): AuthContext {
  const userId = String(request.headers['x-user-id'] || '');
  const role = String(request.headers['x-user-role'] || '').toUpperCase();
  const canManageGoalsHeader = String(request.headers['x-can-manage-goals'] || '').toLowerCase() === 'true';

  return {
    userId,
    role,
    canManageGoals: role === 'ADMIN' || (role === 'GERENTE' && canManageGoalsHeader),
  };
}

function ensureCommercialAccess(auth: AuthContext, reply: FastifyReply): boolean {
  const allowed = ['ADMIN', 'GERENTE', 'GESTOR', 'ATENDENTE_VENDEDOR', 'ATENDENTE', 'FINANCEIRO'];
  if (!auth.userId || !allowed.includes(auth.role)) {
    reply.code(403).send({
      error: 'Acesso negado ao painel comercial.',
      code: 'FORBIDDEN_COMMERCIAL_ACCESS',
    });
    return false;
  }
  return true;
}

function ensureAdminGoalsPermission(auth: AuthContext, reply: FastifyReply): boolean {
  if (!auth.canManageGoals) {
    reply.code(403).send({
      error: 'Apenas Administrador ou Gerente expressamente autorizado pode gerenciar metas comerciais.',
      code: 'FORBIDDEN_GOAL_MANAGEMENT',
    });
    return false;
  }
  return true;
}

export async function registerCommercialGoalsRoutes(
  app: FastifyInstance,
  service: CommercialGoalsService
) {
  app.get<{ Querystring: { sellerId?: string } }>(
    '/api/comercial/minhas-metas',
    async (request, reply) => {
      const auth = extractAuthContext(request);
      if (!ensureCommercialAccess(auth, reply)) return;

      // Vendedor não pode consultar metas de outro vendedor
      if (
        (auth.role === 'ATENDENTE_VENDEDOR' || auth.role === 'ATENDENTE') &&
        request.query.sellerId &&
        request.query.sellerId !== auth.userId
      ) {
        return reply.code(403).send({
          error: 'Restrito: vendedor só pode consultar suas próprias metas.',
        });
      }

      const goals = service.listGoals({
        userId: auth.userId,
        role: auth.role,
        sellerId: request.query.sellerId,
      });
      return { total: goals.length, goals };
    }
  );

  app.get<{ Querystring: { sellerId?: string } }>(
    '/api/comercial/meu-desempenho',
    async (request, reply) => {
      const auth = extractAuthContext(request);
      if (!ensureCommercialAccess(auth, reply)) return;

      if (
        (auth.role === 'ATENDENTE_VENDEDOR' || auth.role === 'ATENDENTE') &&
        request.query.sellerId &&
        request.query.sellerId !== auth.userId
      ) {
        return reply.code(403).send({
          error: 'Restrito: vendedor só pode consultar seu próprio desempenho.',
        });
      }

      return service.getSellerPerformance({
        userId: auth.userId,
        role: auth.role,
        sellerId: request.query.sellerId,
      });
    }
  );

  app.get<{ Querystring: { sellerId?: string } }>(
    '/api/comercial/minhas-vendas',
    async (request, reply) => {
      const auth = extractAuthContext(request);
      if (!ensureCommercialAccess(auth, reply)) return;

      if (
        (auth.role === 'ATENDENTE_VENDEDOR' || auth.role === 'ATENDENTE') &&
        request.query.sellerId &&
        request.query.sellerId !== auth.userId
      ) {
        return reply.code(403).send({
          error: 'Restrito: vendedor só pode visualizar suas próprias vendas.',
        });
      }

      const sales = await service.listSellerSales({
        userId: auth.userId,
        role: auth.role,
        sellerId: request.query.sellerId,
      });
      return { total: sales.length, sales };
    }
  );

  app.post<{
    Body: {
      sellerId: string;
      sellerName: string;
      periodMonth: string;
      dailyTargetCents: number;
      monthlyTargetCents: number;
      effectiveFrom?: string;
      notes?: string;
    };
  }>('/api/admin/metas-comerciais', async (request, reply) => {
    const auth = extractAuthContext(request);
    if (!ensureAdminGoalsPermission(auth, reply)) return;

    const created = service.createGoal({
      ...request.body,
      createdBy: auth.userId,
    });
    return reply.code(201).send(created);
  });

  app.patch<{
    Params: { id: string };
    Body: {
      dailyTargetCents?: number;
      monthlyTargetCents?: number;
      effectiveFrom?: string;
      status?: 'ATIVA' | 'HISTORICO';
      notes?: string;
    };
  }>('/api/admin/metas-comerciais/:id', async (request, reply) => {
    const auth = extractAuthContext(request);
    if (!ensureAdminGoalsPermission(auth, reply)) return;

    const updated = service.updateGoal(request.params.id, request.body || {});
    return updated;
  });
}
