import { PrismaClient } from '@prisma/client';

export class AdminSecurityError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function formatFortalezaIso(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
  return `${parts} (America/Fortaleza)`;
}

export function computeJsonDiff(oldObj: Record<string, unknown> | null, newObj: Record<string, unknown> | null) {
  const keys = new Set([...Object.keys(oldObj || {}), ...Object.keys(newObj || {})]);
  const diff: Record<string, { old: unknown; new: unknown }> = {};
  for (const k of keys) {
    const o = oldObj?.[k] ?? null;
    const n = newObj?.[k] ?? null;
    if (JSON.stringify(o) !== JSON.stringify(n)) {
      diff[k] = { old: o, new: n };
    }
  }
  return diff;
}

export const AUDITED_ENTITIES = new Set([
  'Customer',
  'Purifier',
  'WorkOrder',
  'StockItem',
  'Sale',
  'FinancialTransaction',
  'User',
  'RolePermission',
]);

export class AuditBackupLgpdService {
  constructor(private readonly prisma: PrismaClient) {}

  assertAdminOnly(role?: string) {
    if (String(role || '').toUpperCase() !== 'ADMIN') {
      throw new AdminSecurityError(
        403,
        'ADMIN_ONLY',
        'Acesso negado: esta funcionalidade é exclusiva do perfil Administrador.'
      );
    }
  }

  async recordAuditEntry(input: {
    userId?: string;
    actorName: string;
    actorRole: string;
    action: string;
    entity: string;
    entityId: string;
    oldValues?: Record<string, unknown> | null;
    newValues?: Record<string, unknown> | null;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const diff = computeJsonDiff(input.oldValues || null, input.newValues || null);
    return this.prisma.auditLog.create({
      data: {
        userId: input.userId,
        actorName: input.actorName,
        actorRole: input.actorRole,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        oldValuesJson: input.oldValues ? JSON.stringify(input.oldValues) : null,
        newValuesJson: input.newValues ? JSON.stringify(input.newValues) : null,
        diffJson: JSON.stringify(diff),
        timestampFortaleza: formatFortalezaIso(),
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
    });
  }

  async listAuditLogs(
    role: string | undefined,
    filters: {
      userId?: string;
      entity?: string;
      action?: string;
      startDate?: string;
      endDate?: string;
    }
  ) {
    this.assertAdminOnly(role);
    const where: Record<string, unknown> = {};
    if (filters.userId) where.userId = filters.userId;
    if (filters.entity && filters.entity !== 'TODAS') where.entity = filters.entity;
    if (filters.action && filters.action !== 'TODAS') where.action = filters.action;
    if (filters.startDate || filters.endDate) {
      where.createdAt = {
        ...(filters.startDate ? { gte: new Date(`${filters.startDate}T00:00:00-03:00`) } : {}),
        ...(filters.endDate ? { lte: new Date(`${filters.endDate}T23:59:59-03:00`) } : {}),
      };
    }

    return this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 250,
    });
  }

  async listBackups(role?: string) {
    this.assertAdminOnly(role);
    const logs = await this.prisma.backupLog.findMany({
      orderBy: { startedAt: 'desc' },
      take: 60,
    });
    const lastSuccess = logs.find((b) => b.status === 'SUCESSO') || null;
    const hoursSinceLastSuccess = lastSuccess
      ? Number(((Date.now() - lastSuccess.startedAt.getTime()) / 3600000).toFixed(1))
      : null;
    const overdue24h = !lastSuccess || (hoursSinceLastSuccess !== null && hoursSinceLastSuccess > 24);
    return { logs, lastSuccess, hoursSinceLastSuccess, overdue24h };
  }

  async registerBackupRun(input: {
    status: 'SUCESSO' | 'FALHA';
    destinationType?: string;
    destinationPath: string;
    fileName: string;
    fileSizeBytes?: number;
    retentionRule?: string;
    errorMessage?: string;
    triggeredBy?: string;
  }) {
    return this.prisma.backupLog.create({
      data: {
        status: input.status,
        destinationType: input.destinationType || 'LOCAL',
        destinationPath: input.destinationPath,
        fileName: input.fileName,
        fileSizeBytes: input.fileSizeBytes || 0,
        retentionRule: input.retentionRule || '7 diários + 4 semanais',
        errorMessage: input.errorMessage,
        triggeredBy: input.triggeredBy || 'CRON_DIARIO',
        finishedAt: new Date(),
      },
    });
  }

  async exportCustomerData(role: string | undefined, customerId: string) {
    this.assertAdminOnly(role);
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        addresses: true,
        contacts: true,
        purifiers: { include: { filterReplacements: true } },
        workOrders: true,
        sales: { include: { items: true } },
        transactions: true,
      },
    });
    if (!customer) throw new AdminSecurityError(404, 'NOT_FOUND', 'Cliente não encontrado.');
    return {
      exportedAt: formatFortalezaIso(),
      customer,
    };
  }

  async anonymizeCustomer(
    role: string | undefined,
    customerId: string,
    actor: { userId?: string; actorName: string; ipAddress?: string }
  ) {
    this.assertAdminOnly(role);
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customer.findUnique({ where: { id: customerId } });
      if (!existing) throw new AdminSecurityError(404, 'NOT_FOUND', 'Cliente não encontrado.');

      const token = existing.id.slice(-8).toUpperCase();
      const updated = await tx.customer.update({
        where: { id: customerId },
        data: {
          name: `TITULAR ANONIMIZADO #${token}`,
          tradeName: null,
          document: `ANON-${token}`,
          email: `anon-${token.toLowerCase()}@anonimizado.lgpd`,
          phone: '(00) 00000-0000',
          phoneSecondary: null,
          consentWhatsapp: false,
          consentEmail: false,
          consentSms: false,
          isAnonymized: true,
          anonymizedAt: new Date(),
        },
      });

      // Registros financeiros obrigatórios em financial_transactions são preservados intactos!
      await tx.auditLog.create({
        data: {
          userId: actor.userId,
          actorName: actor.actorName,
          actorRole: 'ADMIN',
          action: 'LGPD_ANONYMIZE',
          entity: 'Customer',
          entityId: existing.id,
          oldValuesJson: JSON.stringify({ name: existing.name, document: existing.document }),
          newValuesJson: JSON.stringify({ name: updated.name, document: updated.document, isAnonymized: true }),
          diffJson: JSON.stringify({
            name: { old: existing.name, new: updated.name },
            document: { old: existing.document, new: updated.document },
            isAnonymized: { old: existing.isAnonymized, new: true },
          }),
          timestampFortaleza: formatFortalezaIso(),
          ipAddress: actor.ipAddress,
        },
      });

      return updated;
    });
  }
}
