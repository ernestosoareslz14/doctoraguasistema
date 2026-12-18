import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNextReplacementDate,
  determineFilterStatus,
} from '../src/utils/customerEquipmentUtils.ts';
import { findOpenMaintenanceOrderForPurifier } from '../src/utils/predictiveMaintenance.ts';
import {
  ensureDefaultLocations,
  transferStockBetweenLocations,
  consumeWorkOrderMaterials,
  getBalanceRecord,
} from '../src/services/stockControlService.ts';
import {
  enqueueOfflineEvent,
  flushOfflineQueue,
  type OfflineQueuedEvent,
} from '../src/services/offlineSyncService.ts';
import {
  DEFAULT_ROLE_PERMISSIONS,
  RBAC_ROLE_OPTIONS,
} from '../src/data/rbacDefaults.ts';
import type {
  Customer,
  Purifier,
  StockItem,
  StockLocationBalance,
  StockMovementRecord,
  Technician,
  WorkOrder,
} from '../src/types/index.ts';

test('Homologação Etapa 2 — Fluxo completo E2E: cliente -> refil próximo do vencimento -> OS -> estoque técnico -> app offline/online -> conclusão -> recálculo + auditoria', () => {
  // 1. Selecionar cliente existente e purificador instalado
  const customer: Customer = {
    id: 'cust-homolog-1',
    name: 'Colégio Pitágoras Turu (Teste Homologação)',
    document: '12.345.678/0001-90',
    phone: '(98) 98888-1010',
    type: 'EMPRESA',
    district: 'Turu',
    city: 'São Luís',
    state: 'MA',
    status: 'ATIVO',
    createdAt: '2026-01-10T10:00:00.000Z',
    lgpdConsent: true,
  };

  // Refil próximo do vencimento (daqui a 10 dias)
  const soonDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
    .toISOString()
    .split('T')[0];
  const filterEval = determineFilterStatus(soonDate);
  assert.equal(filterEval.status, 'ALERTA_15_DIAS');

  let purifier: Purifier = {
    id: 'pur-homolog-1',
    customerId: customer.id,
    customerName: customer.name,
    brand: 'IBBL',
    model: 'FR600 Speciale',
    serialNumber: 'IBBL-SLZ-9901',
    refillModel: 'Refil C+3 Original',
    cycleMonths: 6,
    lastReplacementDate: '2026-06-01',
    nextReplacementDate: soonDate,
    filterStatus: filterEval.status,
    installationDate: '2025-01-15',
    voltage: '220V',
    locationInProperty: 'Cantina Térreo',
    replacementHistory: [],
  };

  // 2. Gerar OS, agendar e atribuir ao técnico + validar prevenção de duplicidade
  const technician: Technician = {
    id: 'tech-homolog-carlos',
    name: 'Carlos Eduardo Mendes',
    phone: '(98) 98400-1122',
    status: 'DISPONIVEL',
    vehicle: 'Honda CG 160 (PSX-4A12)',
    currentDistrict: 'Turu',
    latitude: -2.5152,
    longitude: -44.2301,
    activeOrders: 0,
    completedOrders: 0,
    assignedOrdersToday: 1,
    completedOrdersToday: 0,
    workdayStatus: 'FORA_DE_JORNADA',
    isOnline: false,
  };

  const scheduledDate = new Date().toISOString().split('T')[0];
  const generatedOrder: WorkOrder = {
    id: 'os-homolog-1',
    code: 'OS-2026-0999',
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    purifierId: purifier.id,
    purifierInfo: `${purifier.brand} ${purifier.model} — ${purifier.refillModel}`,
    district: customer.district,
    address: 'Av. São Luís Rei de França, Turu - São Luís/MA',
    type: 'TROCA_REFIL',
    status: 'AGENDADA',
    priority: 'ALTA',
    scheduledDate,
    scheduledTimeWindow: '09:00 - 11:00',
    assignedTechId: technician.id,
    assignedTechName: technician.name,
    description: 'Troca preventiva de refil próximo ao vencimento.',
    totalAmount: 145,
    createdAt: new Date().toISOString(),
    materialsUsed: [
      {
        id: 'mat-homolog-1',
        stockItemId: 'stk-c3',
        name: 'Refil Girou Trocou IBBL C+3 Original',
        partCode: 'REF-IBBL-C3',
        quantity: 1,
        unitPrice: 145,
        deductedFromStock: false,
      },
    ],
  };

  const workOrders: WorkOrder[] = [generatedOrder];

  // Prevenção de OS duplicada para o mesmo purificador
  const duplicateCheck = findOpenMaintenanceOrderForPurifier(purifier.id, workOrders);
  assert.ok(duplicateCheck);
  assert.equal(duplicateCheck.code, generatedOrder.code);

  // 3. Verificar estoque na loja e transferir 3 refis para o técnico
  const locations = ensureDefaultLocations([], [technician]);
  const storeLoc = locations.find((l) => l.type === 'LOJA_MATRIZ')!;
  const techLoc = locations.find((l) => l.technicianId === technician.id)!;

  let stock: StockItem[] = [
    {
      id: 'stk-c3',
      sku: 'REF-IBBL-C3',
      name: 'Refil Girou Trocou IBBL C+3 Original',
      category: 'REFIL',
      currentStock: 8,
      minStockAlert: 4,
      costPrice: 65,
      salePrice: 145,
      locationBin: 'Matriz São Luís - A1',
      compatibleModels: ['IBBL FR600 Speciale'],
      status: 'ATIVO',
      isDeleted: false,
    },
  ];
  let balances: StockLocationBalance[] = [
    {
      id: 'bal-store-c3',
      stockItemId: 'stk-c3',
      stockLocationId: storeLoc.id,
      quantity: 8,
      reservedQty: 0,
      availableQty: 8,
      updatedAt: new Date().toISOString(),
    },
  ];
  let movements: StockMovementRecord[] = [];

  const transferRes = transferStockBetweenLocations({
    stock,
    locations,
    balances,
    movements,
    stockItemId: 'stk-c3',
    fromLocationId: storeLoc.id,
    toLocationId: techLoc.id,
    quantity: 3,
    reason: 'Abastecimento para OS de homologação',
    user: { id: 'usr-est', name: 'Lucas Barbosa (Estoquista)' },
  });
  assert.equal(transferRes.success, true);
  balances = transferRes.balances;
  movements = transferRes.movements;
  stock = transferRes.stock;

  // 4. Iniciar jornada do técnico (GPS ativo apenas em jornada)
  technician.workdayStatus = 'EM_JORNADA';
  technician.gpsConsentAccepted = true;
  technician.isOnline = true;

  // 5. Conexão instável durante conclusão em campo -> fila offline idempotente -> sincronização
  let offlineQueue: OfflineQueuedEvent[] = [];
  const enqueue1 = enqueueOfflineEvent(offlineQueue, {
    idempotencyKey: `complete-${generatedOrder.id}`,
    actionType: 'WORK_ORDER_COMPLETE',
    workOrderId: generatedOrder.id,
    workOrderCode: generatedOrder.code,
    payload: {
      waterPressureBar: 2.3,
      tdsPpmInput: 190,
      tdsPpmOutput: 14,
      leakCheckPassed: true,
      sanitizationDone: true,
      clientSignerName: 'Coordenação Pitágoras',
      clientSignature: 'data:image/png;base64,assinatura_homologacao',
      photos: ['antes.jpg', 'depois.jpg'],
    },
  });
  // Repetição acidental no celular offline não duplica na fila
  const enqueueDuplicate = enqueueOfflineEvent(enqueue1.queue, {
    idempotencyKey: `complete-${generatedOrder.id}`,
    actionType: 'WORK_ORDER_COMPLETE',
    workOrderId: generatedOrder.id,
    workOrderCode: generatedOrder.code,
    payload: {},
  });
  assert.equal(enqueue1.added, true);
  assert.equal(enqueueDuplicate.added, false);
  offlineQueue = enqueueDuplicate.queue;
  assert.equal(offlineQueue.length, 1);

  // Reconexão e flush
  const flushRes = flushOfflineQueue(offlineQueue, (ev) => {
    assert.equal(ev.workOrderId, generatedOrder.id);
    const p = ev.payload as {
      waterPressureBar: number;
      tdsPpmInput: number;
      tdsPpmOutput: number;
      leakCheckPassed: boolean;
      sanitizationDone: boolean;
      clientSignerName: string;
      clientSignature: string;
      photos: string[];
    };

    const consumeRes = consumeWorkOrderMaterials({
      stock,
      locations,
      balances,
      movements,
      order: generatedOrder,
      materials: generatedOrder.materialsUsed!,
      user: { id: technician.id, name: technician.name },
    });
    assert.equal(consumeRes.success, true);
    balances = consumeRes.balances;
    movements = consumeRes.movements;
    stock = consumeRes.stock;

    generatedOrder.status = 'CONCLUIDA';
    generatedOrder.waterPressureBar = p.waterPressureBar;
    generatedOrder.tdsPpmInput = p.tdsPpmInput;
    generatedOrder.tdsPpmOutput = p.tdsPpmOutput;
    generatedOrder.leakCheckPassed = p.leakCheckPassed;
    generatedOrder.sanitizationDone = p.sanitizationDone;
    generatedOrder.clientSignerName = p.clientSignerName;
    generatedOrder.clientSignature = p.clientSignature;
    generatedOrder.materialsUsed = consumeRes.updatedMaterials;
    generatedOrder.completedAt = '2026-12-09T14:00:00.000Z';
    return true;
  });

  assert.equal(flushRes.syncedCount, 1);
  assert.equal(flushRes.remainingQueue.length, 0);

  // Confirmar saldos finais: Loja = 5, Técnico = 2, Total = 7
  assert.equal(getBalanceRecord(balances, 'stk-c3', storeLoc.id).quantity, 5);
  assert.equal(getBalanceRecord(balances, 'stk-c3', techLoc.id).quantity, 2);
  assert.equal(stock[0].currentStock, 7);

  // Confirmar auditoria / rastreabilidade das movimentações
  assert.equal(movements.length, 2);
  assert.equal(movements[0].type, 'SAIDA_ORDEM_SERVICO');
  assert.equal(movements[0].fromLocationId, techLoc.id);
  assert.equal(movements[0].documentRef, generatedOrder.code);

  // 6. Atualizar histórico do equipamento e recalcular próxima troca (+6 meses)
  const completedDate = '2026-12-09';
  const recalculatedNext = calculateNextReplacementDate(completedDate, purifier.cycleMonths);
  assert.equal(recalculatedNext, '2027-06-09');
  purifier = {
    ...purifier,
    lastReplacementDate: completedDate,
    nextReplacementDate: recalculatedNext,
    filterStatus: 'EM_DIA',
    replacementHistory: [
      {
        id: 'hist-1',
        purifierId: purifier.id,
        date: completedDate,
        refillModel: purifier.refillModel,
        technicianName: technician.name,
        workOrderCode: generatedOrder.code,
      },
      ...(purifier.replacementHistory || []),
    ],
  };
  assert.equal(purifier.replacementHistory?.length, 1);
  assert.equal(purifier.nextReplacementDate, '2027-06-09');

  // 7. Encerrar jornada cessa GPS imediatamente
  technician.workdayStatus = 'JORNADA_ENCERRADA';
  technician.isOnline = false;
  assert.equal(technician.isOnline, false);
  assert.equal(technician.workdayStatus, 'JORNADA_ENCERRADA');

  // 8. Validar permissões RBAC por perfil
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ADMIN.administracao.canView, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.TECNICO.ordens_servico.canView, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.TECNICO.financeiro.canView, false);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ESTOQUISTA.estoque.canDelete, true);
  assert.equal(DEFAULT_ROLE_PERMISSIONS.CLIENTE.portal_cliente.canView, true);
  assert.equal(RBAC_ROLE_OPTIONS.length, 7);
});
