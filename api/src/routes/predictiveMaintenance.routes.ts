import { FastifyInstance } from 'fastify';
import { PredictiveMaintenanceService, PredictivePriority } from '../services/predictiveMaintenance.service.js';

export async function registerPredictiveMaintenanceRoutes(
  app: FastifyInstance,
  service: PredictiveMaintenanceService
) {
  // Lista recomendações com filtros por cliente, equipamento, bairro, prioridade e período
  app.get<{
    Querystring: {
      customerId?: string;
      purifierId?: string;
      district?: string;
      priority?: PredictivePriority;
      periodDays?: string;
    };
  }>('/api/predictive-maintenance', async (request) => {
    const { customerId, purifierId, district, priority, periodDays } = request.query;
    const items = await service.listRecommendations({
      customerId,
      purifierId,
      district,
      priority,
      periodDays: periodDays ? Number(periodDays) : undefined,
    });
    return { total: items.length, items };
  });

  // Resumo agregado para o Dashboard Executivo
  app.get('/api/predictive-maintenance/summary', async () => {
    const items = await service.listRecommendations();
    return {
      totalAnalyzed: items.length,
      critical: items.filter((i) => i.priority === 'CRITICA').length,
      high: items.filter((i) => i.priority === 'ALTA').length,
      medium: items.filter((i) => i.priority === 'MEDIA').length,
      low: items.filter((i) => i.priority === 'BAIXA').length,
      frequentDelayers: items.filter((i) => i.isFrequentDelayer).length,
      openWorkOrders: items.filter((i) => i.hasOpenWorkOrder).length,
    };
  });

  // Recalcula ciclos e status preditivos com base nos fabricantes
  app.post('/api/predictive-maintenance/recalculate', async () => {
    const result = await service.recalculateAll();
    return result;
  });

  // Gera Ordem de Serviço preventiva com prevenção de duplicidade
  app.post<{
    Params: { purifierId: string };
    Body: { createdByUserId?: string };
  }>('/api/predictive-maintenance/:purifierId/work-order', async (request, reply) => {
    const { purifierId } = request.params;
    const result = await service.createWorkOrderIfNotExists(
      purifierId,
      request.body?.createdByUserId
    );
    if (!result.created) {
      return reply.code(409).send(result);
    }
    return reply.code(201).send(result);
  });
}
