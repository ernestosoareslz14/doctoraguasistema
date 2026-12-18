import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessManagerialAssistant,
  executeManagerialAssistantQuery,
  buildManagerialAssistantExcelCsv,
  MANAGERIAL_TOOL_CATALOG,
} from '../src/services/managerialAssistantService.ts';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/data/rbacDefaults.ts';
import type { ManagerialDataSnapshot } from '../src/services/managerialAssistantService.ts';

const refDate = new Date('2026-12-09T14:00:00.000Z');

const snapshot: ManagerialDataSnapshot = {
  customers: [
    {
      id: 'cli-1',
      name: 'Condomínio Cohama',
      document: '12.345.678/0001-90',
      phone: '(98) 98888-0001',
      type: 'PESSOA_JURIDICA',
      district: 'Cohama',
      city: 'São Luís',
      state: 'MA',
      status: 'ATIVO',
      createdAt: '2026-01-01',
      lgpdConsent: true,
    },
  ],
  purifiers: [
    {
      id: 'pur-1',
      customerId: 'cli-1',
      customerName: 'Condomínio Cohama',
      brand: 'IBBL',
      model: 'FR600',
      serialNumber: 'SN-1',
      installationDate: '2025-01-01',
      locationInProperty: 'Recepção',
      voltage: '220V',
      cycleMonths: 6,
      lastReplacementDate: '2026-01-10', // > 8 meses antes de 2026-12-09
      nextReplacementDate: '2026-12-12',
      filterStatus: 'ALERTA_7_DIAS',
      refillModel: 'Refil C+3',
    },
  ],
  filterReplacements: [
    {
      id: 'fr-1',
      purifierId: 'pur-1',
      customerId: 'cli-1',
      customerName: 'Condomínio Cohama',
      district: 'Cohama',
      purifierModel: 'IBBL FR600',
      refillModel: 'Refil C+3',
      scheduledDate: '2026-12-12', // dentro dos próximos 7 dias
      status: 'ALERTA_7_DIAS',
      daysRemaining: 3,
      whatsappNotified: false,
    },
  ],
  workOrders: [
    {
      id: 'os-nov-1',
      code: 'OS-2026-0500',
      customerId: 'cli-1',
      customerName: 'Condomínio Cohama',
      customerPhone: '(98) 98888-0001',
      district: 'Cohama',
      address: 'Av. Cohama',
      type: 'TROCA_REFIL',
      status: 'CONCLUIDA',
      priority: 'ALTA',
      scheduledDate: '2026-11-15',
      scheduledTimeWindow: '09:00',
      completedAt: '2026-11-15T10:30:00.000Z',
      assignedTechId: 'tech-1',
      assignedTechName: 'Carlos Eduardo Mendes',
      description: 'Troca refil',
      totalAmount: 150,
      createdAt: '2026-11-14T10:00:00.000Z',
    },
  ],
  technicians: [],
  stock: [
    {
      id: 'stk-c3',
      sku: 'REF-IBBL-C3',
      name: 'Refil IBBL C+3',
      category: 'REFIL',
      currentStock: 2,
      minStockAlert: 5,
      costPrice: 65,
      salePrice: 145,
      locationBin: 'A1',
      compatibleModels: ['IBBL FR600'],
      status: 'ATIVO',
      isDeleted: false,
    },
  ],
  stockLocations: [],
  stockBalances: [],
  financialTransactions: [
    {
      id: 'tx-nov',
      description: 'Faturamento Novembro',
      type: 'RECEITA',
      amount: 1200,
      dueDate: '2026-11-20',
      status: 'PAGO',
      category: 'SERVICO_REFIL',
      paymentMethod: 'PIX',
      createdAt: '2026-11-20T10:00:00.000Z',
    },
    {
      id: 'tx-dez',
      description: 'Faturamento Dezembro',
      type: 'RECEITA',
      amount: 1850,
      dueDate: '2026-12-05',
      paymentDate: '2026-12-05',
      status: 'PAGO',
      category: 'SERVICO_REFIL',
      paymentMethod: 'PIX',
      createdAt: '2026-12-05T10:00:00.000Z',
    },
  ],
  sales: [],
};

test('RBAC restringe Assistente Gerencial exclusivamente a ADMIN e GERENTE', () => {
  assert.equal(canAccessManagerialAssistant('ADMIN'), true);
  assert.equal(canAccessManagerialAssistant('GERENTE'), true);
  assert.equal(canAccessManagerialAssistant('ATENDENTE_VENDEDOR'), false);
  assert.equal(canAccessManagerialAssistant('FINANCEIRO'), false);
  assert.equal(canAccessManagerialAssistant('ESTOQUISTA'), false);
  assert.equal(canAccessManagerialAssistant('TECNICO'), false);
  assert.equal(canAccessManagerialAssistant('CLIENTE'), false);

  assert.equal(DEFAULT_ROLE_PERMISSIONS.ADMIN.assistente_gerencial.canView, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.GERENTE.assistente_gerencial.canView, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ATENDENTE_VENDEDOR.assistente_gerencial.canView, false);
});

test('Executa as 6 ferramentas parametrizadas com dados reais, tokens e exportação Excel', () => {
  assert.equal(MANAGERIAL_TOOL_CATALOG.length, 6);
  const admin = { id: 'u1', name: 'Ernesto Silva', role: 'ADMIN' as const };

  const r1 = executeManagerialAssistantQuery({
    question: 'Quantas trocas de refil vencem na próxima semana no Cohama?',
    user: admin,
    data: snapshot,
    referenceDate: refDate,
  });
  assert.equal(r1.toolName, 'consultar_trocas_refil_previstas');
  assert.equal(r1.usedRows.length, 1);
  assert.ok(r1.tokensUsed > 0);

  const r2 = executeManagerialAssistantQuery({
    question: 'Qual técnico concluiu mais OS em novembro?',
    user: admin,
    data: snapshot,
    referenceDate: refDate,
  });
  assert.equal(r2.toolName, 'ranking_tecnicos_os');
  assert.equal(r2.usedRows[0]['Técnico'], 'Carlos Eduardo Mendes');

  const r3 = executeManagerialAssistantQuery({
    question: 'Quanto faturamos este mês comparado ao mês passado?',
    user: admin,
    data: snapshot,
    referenceDate: refDate,
  });
  assert.equal(r3.toolName, 'comparativo_faturamento_mensal');
  assert.equal(r3.usedRows[0]['Faturamento (R$)'], 1850);
  assert.equal(r3.usedRows[1]['Faturamento (R$)'], 1200);

  const r4 = executeManagerialAssistantQuery({
    question: 'Quais clientes estão há mais de 8 meses sem manutenção?',
    user: admin,
    data: snapshot,
    referenceDate: refDate,
  });
  assert.equal(r4.toolName, 'clientes_sem_manutencao');
  assert.equal(r4.usedRows.length, 1);

  const r5 = executeManagerialAssistantQuery({
    question: 'Quais refis vou precisar comprar para os próximos 30 dias?',
    user: admin,
    data: snapshot,
    referenceDate: refDate,
  });
  assert.equal(r5.toolName, 'previsao_compra_refis');
  assert.equal(r5.usedRows.length, 1);

  const r6 = executeManagerialAssistantQuery({
    question: 'Resumo da semana',
    user: admin,
    data: snapshot,
    referenceDate: refDate,
  });
  assert.equal(r6.toolName, 'resumo_operacional_gerencial');

  const csv = buildManagerialAssistantExcelCsv(r1);
  assert.ok(csv.includes('Condomínio Cohama'));
});

test('Responde claramente sem inventar números quando pergunta não é suportada pelas ferramentas', () => {
  const admin = { id: 'u1', name: 'Ernesto Silva', role: 'ADMIN' as const };
  const unsupported = executeManagerialAssistantQuery({
    question: 'Qual a cotação do dólar e a previsão do tempo em Tóquio?',
    user: admin,
    data: snapshot,
    referenceDate: refDate,
  });
  assert.equal(unsupported.unsupported, true);
  assert.equal(unsupported.toolName, null);
  assert.equal(unsupported.usedRows.length, 0);
  assert.ok(unsupported.answer.includes('Não consigo responder'));
});
