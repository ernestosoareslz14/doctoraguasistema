import { FastifyInstance } from 'fastify';
import { StockControlError, StockControlService } from '../services/stockControl.service.js';

export async function registerStockControlRoutes(
  app: FastifyInstance,
  service: StockControlService
) {
  app.get('/api/estoque/visao-geral', async (_request, reply) => {
    const data = await service.getOverview();
    return reply.send({ success: true, data });
  });

  app.post('/api/estoque/entradas', async (request, reply) => {
    try {
      const body = request.body as {
        stockItemId: string;
        toLocationId: string;
        quantity: number;
        reason?: string;
        documentRef?: string;
        performedByUserId?: string;
      };
      const result = await service.registerEntry(body);
      return reply.code(201).send({ success: true, data: result });
    } catch (error) {
      if (error instanceof StockControlError) {
        return reply.code(error.statusCode).send({ success: false, code: error.code, message: error.message });
      }
      throw error;
    }
  });

  app.post('/api/estoque/transferencias', async (request, reply) => {
    try {
      const body = request.body as {
        stockItemId: string;
        fromLocationId: string;
        toLocationId: string;
        quantity: number;
        reason?: string;
        documentRef?: string;
        performedByUserId?: string;
        allowNegativeStock?: boolean;
      };
      const result = await service.transferStock(body);
      return reply.code(201).send({ success: true, data: result });
    } catch (error) {
      if (error instanceof StockControlError) {
        return reply.code(error.statusCode).send({ success: false, code: error.code, message: error.message });
      }
      throw error;
    }
  });

  app.post('/api/estoque/ajustes', async (request, reply) => {
    try {
      const body = request.body as {
        stockItemId: string;
        stockLocationId: string;
        newQuantity: number;
        reason: string;
        performedByUserId?: string;
        allowNegativeStock?: boolean;
      };
      const result = await service.adjustInventory(body);
      return reply.code(201).send({ success: true, data: result });
    } catch (error) {
      if (error instanceof StockControlError) {
        return reply.code(error.statusCode).send({ success: false, code: error.code, message: error.message });
      }
      throw error;
    }
  });

  app.post('/api/estoque/os/:workOrderId/consumir', async (request, reply) => {
    try {
      const { workOrderId } = request.params as { workOrderId: string };
      const body = (request.body || {}) as {
        performedByUserId?: string;
        allowNegativeStock?: boolean;
      };
      const result = await service.consumeWorkOrderMaterials({
        workOrderId,
        performedByUserId: body.performedByUserId,
        allowNegativeStock: body.allowNegativeStock,
      });
      return reply.send({ success: true, data: result });
    } catch (error) {
      if (error instanceof StockControlError) {
        return reply.code(error.statusCode).send({ success: false, code: error.code, message: error.message });
      }
      throw error;
    }
  });
}
