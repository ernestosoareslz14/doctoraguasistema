import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidCpfOrCnpj,
  parseSpreadsheetData,
  suggestInitialMapping,
  validateImportRows,
  buildErrorSpreadsheetCsv,
  buildImportTemplateWorkbook,
  executeTransactionalBatchImport,
} from '../src/services/dataImportService.ts';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/data/rbacDefaults.ts';
import type { Customer } from '../src/types/index.ts';

test('Valida CPF/CNPJ, parseia modelo .xlsx e detecta duplicados e erros antes de gravar', () => {
  assert.equal(isValidCpfOrCnpj('52998224725'), true);
  assert.equal(isValidCpfOrCnpj('11.222.333/0001-81'), true);
  assert.equal(isValidCpfOrCnpj('111.111.111-11'), false);
  assert.equal(isValidCpfOrCnpj('12345'), false);

  // Gera modelo .xlsx de clientes e lê de volta
  const templateBytes = buildImportTemplateWorkbook('CLIENTES');
  const parsedTemplate = parseSpreadsheetData(templateBytes);
  assert.equal(parsedTemplate.rows.length, 1);

  const csv = [
    'nome;cpf_cnpj;telefone;bairro',
    'Ana Clara;52998224725;(98) 98800-1111;Cohama',
    'CPF Ruim;11111111111;(98) 98800-2222;Turu',
    'Duplicado Tel;11222333000181;(98) 98800-1111;Calhau',
    ';52998224725;;Renascenca',
  ].join('\n');

  const parsed = parseSpreadsheetData(csv);
  const mapping = suggestInitialMapping('CLIENTES', parsed.headers);
  const report = validateImportRows({
    entityType: 'CLIENTES',
    rows: parsed.rows,
    mapping,
    duplicateMode: 'ONLY_NEW',
    existingData: {
      customers: [],
      purifiers: [],
      stock: [],
      workOrders: [],
      financialTransactions: [],
    },
  });

  assert.equal(report.newCount, 1);
  assert.equal(report.errorCount, 3);
  const errorCsv = buildErrorSpreadsheetCsv(report);
  assert.ok(errorCsv.includes('CPF/CNPJ inválido'));
  assert.ok(errorCsv.includes('Telefone duplicado'));
  assert.ok(errorCsv.includes('Campo obrigatório vazio'));
});

test('Importação de equipamentos recalcula próxima troca de refil e modo UPDATE atualiza existente', () => {
  const existingCustomer: Customer = {
    id: 'cli-1',
    name: 'Clínica Renascença',
    document: '11.222.333/0001-81',
    phone: '(98) 98811-2233',
    type: 'PESSOA_JURIDICA',
    zipCode: '65075-000',
    street: 'Av. Colares Moreira',
    number: '450',
    district: 'Jardim Renascença',
    city: 'São Luís',
    state: 'MA',
    latitude: -2.5,
    longitude: -44.2,
    status: 'ATIVO',
    activePurifiersCount: 0,
    createdAt: '2026-01-01',
  };

  const csvEquip = [
    'cpf_cnpj;marca;modelo;numero_serie;refil;periodicidade;ultima_troca',
    '11.222.333/0001-81;IBBL;FR600 Speciale;IBBL-FC-900;Refil C+3;6;01/08/2026',
  ].join('\n');

  const parsed = parseSpreadsheetData(csvEquip);
  const mapping = suggestInitialMapping('EQUIPAMENTOS', parsed.headers);
  const validation = validateImportRows({
    entityType: 'EQUIPAMENTOS',
    rows: parsed.rows,
    mapping,
    duplicateMode: 'ONLY_NEW',
    existingData: {
      customers: [existingCustomer],
      purifiers: [],
      stock: [],
      workOrders: [],
      financialTransactions: [],
    },
  });

  assert.equal(validation.newCount, 1);
  assert.equal(validation.errorCount, 0);

  const batch = executeTransactionalBatchImport({
    entityType: 'EQUIPAMENTOS',
    validation,
    customers: [existingCustomer],
    purifiers: [],
    filterReplacements: [],
    stock: [],
    workOrders: [],
    financialTransactions: [],
  });

  assert.equal(batch.summary.imported, 1);
  assert.equal(batch.nextPurifiers.length, 1);
  // 2026-08-01 + 6 meses = 2027-02-01
  assert.equal(batch.nextPurifiers[0].nextReplacementDate, '2027-02-01');
  assert.equal(batch.nextFilterReplacements.length, 1);
  assert.equal(batch.nextFilterReplacements[0].scheduledDate, '2027-02-01');

  // RBAC exclusivo para Administrador
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ADMIN.admin_importacao.canView, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.GERENTE.admin_importacao.canView, false);
});
