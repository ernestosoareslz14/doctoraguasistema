import { FastifyInstance } from 'fastify';
import {
  BackendProfitabilityQuery,
  ServiceProfitabilityService,
} from '../services/serviceProfitabilityService.js';

const AUTHORIZED_ROLES = new Set(['ADMIN', 'GERENTE', 'FINANCEIRO']);

export async function registerServiceProfitabilityRoutes(
  app: FastifyInstance,
  service: ServiceProfitabilityService
) {
  app.get('/api/financeiro/rentabilidade', async (request, reply) => {
    const roleHeader = String(request.headers['x-user-role'] || '').toUpperCase();
    if (roleHeader && !AUTHORIZED_ROLES.has(roleHeader)) {
      return reply.code(403).send({
        success: false,
        error: 'FORBIDDEN',
        message: 'Acesso restrito a perfis financeiros autorizados (ADMIN, GERENTE ou FINANCEIRO).',
      });
    }

    const query = request.query as BackendProfitabilityQuery;
    const data = await service.calculateProfitability(query);
    return reply.send({ success: true, data });
  });
}
