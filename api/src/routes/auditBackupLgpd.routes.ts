import { FastifyInstance } from 'fastify';
import {
  AdminSecurityError,
  AuditBackupLgpdService,
} from '../services/auditBackupLgpd.service.js';

export async function registerAuditBackupLgpdRoutes(
  app: FastifyInstance,
  service: AuditBackupLgpdService
) {
  // Somente leitura em auditoria (sem PUT/PATCH/DELETE)
  app.get('/api/admin/auditoria', async (request, reply) => {
    try {
      const role = String(request.headers['x-user-role'] || '');
      const q = request.query as {
        userId?: string;
        entity?: string;
        action?: string;
        startDate?: string;
        endDate?: string;
      };
      const logs = await service.listAuditLogs(role, q);
      return reply.send({ success: true, data: logs });
    } catch (err) {
      if (err instanceof AdminSecurityError) {
        return reply.code(err.statusCode).send({ success: false, code: err.code, message: err.message });
      }
      throw err;
    }
  });

  app.get('/api/admin/backups', async (request, reply) => {
    try {
      const role = String(request.headers['x-user-role'] || '');
      const data = await service.listBackups(role);
      return reply.send({ success: true, data });
    } catch (err) {
      if (err instanceof AdminSecurityError) {
        return reply.code(err.statusCode).send({ success: false, code: err.code, message: err.message });
      }
      throw err;
    }
  });

  app.post('/api/admin/backups/registrar', async (request, reply) => {
    const body = request.body as {
      status: 'SUCESSO' | 'FALHA';
      destinationType?: string;
      destinationPath: string;
      fileName: string;
      fileSizeBytes?: number;
      retentionRule?: string;
      errorMessage?: string;
      triggeredBy?: string;
    };
    const log = await service.registerBackupRun(body);
    return reply.code(201).send({ success: true, data: log });
  });

  app.get('/api/admin/lgpd/clientes/:id/exportar', async (request, reply) => {
    try {
      const role = String(request.headers['x-user-role'] || '');
      const { id } = request.params as { id: string };
      const data = await service.exportCustomerData(role, id);
      return reply.send({ success: true, data });
    } catch (err) {
      if (err instanceof AdminSecurityError) {
        return reply.code(err.statusCode).send({ success: false, code: err.code, message: err.message });
      }
      throw err;
    }
  });

  app.post('/api/admin/lgpd/clientes/:id/anonimizar', async (request, reply) => {
    try {
      const role = String(request.headers['x-user-role'] || '');
      const { id } = request.params as { id: string };
      const body = (request.body || {}) as { userId?: string; actorName?: string };
      const data = await service.anonymizeCustomer(role, id, {
        userId: body.userId,
        actorName: body.actorName || 'Administrador',
        ipAddress: request.ip,
      });
      return reply.send({ success: true, data });
    } catch (err) {
      if (err instanceof AdminSecurityError) {
        return reply.code(err.statusCode).send({ success: false, code: err.code, message: err.message });
      }
      throw err;
    }
  });
}
