import { FastifyInstance } from 'fastify';
import {
  MANAGERIAL_TOOLS,
  ManagerialAssistantError,
  ManagerialAssistantService,
} from '../services/managerialAssistant.service.js';

export async function registerManagerialAssistantRoutes(
  app: FastifyInstance,
  service: ManagerialAssistantService
) {
  app.get('/api/ia/assistente-gerencial/ferramentas', async () => ({
    success: true,
    tools: MANAGERIAL_TOOLS,
  }));

  app.post('/api/ia/assistente-gerencial/perguntar', async (request, reply) => {
    try {
      const roleHeader = String(request.headers['x-user-role'] || '').toUpperCase();
      const body = request.body as {
        question: string;
        userId?: string;
        userName?: string;
        userRole?: string;
        unitName?: string;
      };
      const result = await service.ask({
        ...body,
        userRole: body.userRole || roleHeader,
      });
      return reply.send({ success: true, data: result });
    } catch (error) {
      if (error instanceof ManagerialAssistantError) {
        return reply.code(error.statusCode).send({ success: false, code: error.code, message: error.message });
      }
      throw error;
    }
  });

  app.get('/api/ia/assistente-gerencial/consumo', async (request, reply) => {
    try {
      const roleHeader = String(request.headers['x-user-role'] || '').toUpperCase();
      const data = await service.getQuotaUsage(roleHeader);
      return reply.send({ success: true, data });
    } catch (error) {
      if (error instanceof ManagerialAssistantError) {
        return reply.code(error.statusCode).send({ success: false, code: error.code, message: error.message });
      }
      throw error;
    }
  });
}
