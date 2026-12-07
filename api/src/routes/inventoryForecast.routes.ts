import { FastifyInstance } from 'fastify';
import { InventoryForecastService, StockRiskLevel } from '../services/inventoryForecastService.js';

export async function registerInventoryForecastRoutes(
  app: FastifyInstance,
  service: InventoryForecastService
) {
  // Endpoint principal: /api/inteligencia/estoque
  app.get<{
    Querystring: { risk?: StockRiskLevel; category?: string };
  }>('/api/inteligencia/estoque', async (request) => {
    const forecast = await service.computeForecast();
    const { risk, category } = request.query;

    const filteredItems = forecast.items.filter((item) => {
      if (risk && item.riskLevel !== risk) return false;
      if (category && item.category !== category) return false;
      return true;
    });

    return {
      ...forecast,
      total: filteredItems.length,
      items: filteredItems,
    };
  });

  // Configura estoque mínimo e prazo médio de reposição por fornecedor
  app.patch<{
    Params: { stockItemId: string };
    Body: { minStockAlert?: number; leadTimeDays?: number; supplierName?: string };
  }>('/api/inteligencia/estoque/:stockItemId/config', async (request) => {
    const updated = await service.updateSupplyConfig(
      request.params.stockItemId,
      request.body || {}
    );
    return updated;
  });

  // Lista solicitações de compra (aguardando aprovação / aprovadas / rejeitadas)
  app.get('/api/inteligencia/estoque/solicitacoes-compra', async () => {
    const requests = service.listPurchaseRequests();
    return { total: requests.length, requests };
  });

  // Gera sugestão de compra para aprovação administrativa (NUNCA aprova automaticamente)
  app.post<{
    Body: { stockItemId: string; requestedQty?: number; requestedBy?: string };
  }>('/api/inteligencia/estoque/solicitacoes-compra', async (request, reply) => {
    const { stockItemId, requestedQty, requestedBy } = request.body;
    const created = await service.createPurchaseSuggestion(
      stockItemId,
      requestedQty,
      requestedBy
    );
    return reply.code(201).send(created);
  });

  // Aprovação ou rejeição administrativa da solicitação de compra
  app.patch<{
    Params: { requestId: string };
    Body: { decision: 'APROVADA' | 'REJEITADA'; reviewedBy: string; reviewNote?: string };
  }>('/api/inteligencia/estoque/solicitacoes-compra/:requestId/revisar', async (request) => {
    const { decision, reviewedBy, reviewNote } = request.body;
    return service.reviewPurchaseRequest(
      request.params.requestId,
      decision,
      reviewedBy,
      reviewNote
    );
  });
}
