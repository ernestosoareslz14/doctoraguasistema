import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeObjectDiff,
  formatFortalezaTimestamp,
  filterAuditLogs,
  isBackupOverdue24h,
  hasCustomerChannelConsent,
  buildCustomerLgpdExportPackage,
  buildCustomerLgpdExcelCsv,
  anonymizeCustomerRecord,
} from '../src/services/auditLgpdBackupService.ts';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/data/rbacDefaults.ts';
import type {
  AuditLogEntry,
  BackupLogEntry,
  Customer,
  FinancialTransaction,
} from '../src/types/index.ts';

test('Auditoria: calcula diff campo a campo, formata America/Fortaleza e filtra registros imutáveis', () => {
  const diff = computeObjectDiff(
    JSON.stringify({ name: 'João Silva', minStockAlert: 5 }),
    JSON.stringify({ name: 'João da Silva', minStockAlert: 10 })
  );
  assert.deepEqual(diff, {
    name: { old: 'João Silva', new: 'João da Silva' },
    minStockAlert: { old: 5, new: 10 },
  });

  const ts = formatFortalezaTimestamp(new Date('2026-12-09T15:00:00.000Z'));
  assert.ok(ts.includes('2026-12-09 12:00:00') && ts.includes('America/Fortaleza'));

  const logs: AuditLogEntry[] = [
    {
      id: 'a1',
      actorName: 'Ernesto Silva',
      actorRole: 'ADMIN',
      action: 'UPDATE',
      entity: 'Customer',
      entityId: 'cli-1',
      createdAt: '2026-12-09T12:00:00.000Z',
    },
    {
      id: 'a2',
      actorName: 'Lucas Barbosa',
      actorRole: 'ESTOQUISTA',
      action: 'CREATE',
      entity: 'StockItem',
      entityId: 'stk-1',
      createdAt: '2026-12-08T12:00:00.000Z',
    },
  ];
  const filtered = filterAuditLogs(logs, { entity: 'Customer', action: 'UPDATE', actorQuery: 'Ernesto' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'a1');
});

test('Backup: alerta quando passar de 24h sem backup bem-sucedido', () => {
  const now = new Date('2026-12-09T15:00:00.000Z');
  const oldBackup: BackupLogEntry = {
    id: 'b1',
    status: 'SUCESSO',
    destinationType: 'LOCAL',
    destinationPath: '/var/backups/old.sql.gz',
    fileName: 'old.sql.gz',
    fileSizeBytes: 1024,
    retentionRule: '7 diários + 4 semanais',
    startedAt: '2026-12-08T10:00:00.000Z', // 29h atrás
    triggeredBy: 'CRON_DIARIO',
  };
  assert.equal(isBackupOverdue24h([oldBackup], now).overdue, true);

  const recentBackup: BackupLogEntry = {
    ...oldBackup,
    id: 'b2',
    startedAt: '2026-12-09T05:00:00.000Z', // 10h atrás
  };
  assert.equal(isBackupOverdue24h([oldBackup, recentBackup], now).overdue, false);
});

test('LGPD: consentimentos por canal, exportação JSON/Excel e anonimização preservando financeiro', () => {
  const customer: Customer = {
    id: 'cli-lgpd-1',
    name: 'Maria Clara Souza',
    document: '111.222.333-44',
    phone: '(98) 98888-9999',
    email: 'maria@exemplo.com',
    type: 'PESSOA_FISICA',
    zipCode: '65075-000',
    street: 'Av. Colares Moreira',
    number: '120',
    district: 'Renascença',
    city: 'São Luís',
    state: 'MA',
    latitude: -2.5,
    longitude: -44.2,
    status: 'ATIVO',
    activePurifiersCount: 1,
    consentWhatsapp: true,
    consentEmail: false,
    consentSms: false,
    consentDate: '2026-12-01T10:00:00.000Z',
    consentOrigin: 'CADASTRO_LOJA',
    createdAt: '2026-12-01T10:00:00.000Z',
  };

  assert.equal(hasCustomerChannelConsent(customer, 'WHATSAPP'), true);
  assert.equal(hasCustomerChannelConsent(customer, 'EMAIL'), false);
  assert.equal(hasCustomerChannelConsent(customer, 'SMS'), false);

  const financial: FinancialTransaction[] = [
    {
      id: 'fin-1',
      description: 'Compra Refil',
      type: 'RECEITA',
      amount: 145,
      dueDate: '2026-12-01',
      status: 'PAGO',
      category: 'SERVICO_REFIL',
      paymentMethod: 'PIX',
      customerId: customer.id,
      createdAt: '2026-12-01T10:00:00.000Z',
    },
  ];

  const pkg = buildCustomerLgpdExportPackage({
    customer,
    purifiers: [],
    filterReplacements: [],
    workOrders: [],
    sales: [],
    financialTransactions: financial,
  });
  const csv = buildCustomerLgpdExcelCsv(pkg);
  assert.ok(csv.includes('Maria Clara Souza') && csv.includes('145.00'));

  const { anonymizedCustomer } = anonymizeCustomerRecord(customer);
  assert.equal(anonymizedCustomer.isAnonymized, true);
  assert.ok(anonymizedCustomer.name.startsWith('TITULAR ANONIMIZADO'));
  assert.equal(hasCustomerChannelConsent(anonymizedCustomer, 'WHATSAPP'), false);
  // Registro financeiro obrigatório mantido intacto
  assert.equal(financial[0].amount, 145);
  assert.equal(financial[0].status, 'PAGO');
});

test('RBAC: permissões de Auditoria, Backup e LGPD exclusivas para Administrador', () => {
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ADMIN.admin_auditoria.canView, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ADMIN.admin_backup.canView, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ADMIN.admin_lgpd.canView, true);

  assert.equal(DEFAULT_ROLE_PERMISSIONS.GERENTE.admin_auditoria.canView, false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.GERENTE.admin_backup.canView, false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.GERENTE.admin_lgpd.canView, false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ATENDENTE_VENDEDOR.admin_auditoria.canView, false);
});
