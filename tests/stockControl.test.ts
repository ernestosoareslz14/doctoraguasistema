import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ensureDefaultLocations,
  registerStockEntry,
  transferStockBetweenLocations,
  reserveStockForWorkOrder,
  consumeWorkOrderMaterials,
  adjustStockInventory,
  getBalanceRecord,
  getStockAlerts,
} from '../src/services/stockControlService.ts';
import type {
  StockItem,
  StockLocation,
  StockLocationBalance,
  StockMovementRecord,
  Technician,
  WorkOrder,
} from '../src/types/index.ts';

const adminUser = { id: 'usr-admin', name: 'Ernesto Silva' };
const estoquistaUser = { id: 'usr-est', name: 'Lucas Barbosa (Estoquista)' };

const technicians: Technician[] = [
  {
    id: 'tech-carlos',
    name: 'Carlos Eduardo Mendes',
    phone: '(98) 98400-1122',
    status: 'DISPONIVEL',
    vehicle: 'Honda CG 160 (PSX-4A12)',
    currentDistrict: 'Turu',
    activeOrders: 1,
    completedOrders: 0,
    assignedOrdersToday: 1,
    completedOrdersToday: 0,
  },
];

const baseStock: StockItem[] = [
  {
    id: 'stk-refil-ibbl',
    sku: 'REF-IBBL-C3',
    name: 'Refil Girou Trocou IBBL C+3 Original',
    category: 'REFIL',
    currentStock: 10,
    minStockAlert: 5,
    costPrice: 65,
    salePrice: 145,
    locationBin: 'Prateleira A1 - Matriz São Luís',
    compatibleModels: ['IBBL FR600', 'IBBL Immaginare', 'IBBL Due'],
    status: 'ATIVO',
    isDeleted: false,
  },
];

test('Validação oficial: transfere 3 refis da loja para técnico, consome 1 na OS e confirma saldos e histórico', () => {
  const locations: StockLocation[] = ensureDefaultLocations([], technicians);
  const storeLoc = locations.find((l) => l.type === 'LOJA_MATRIZ')!;
  const techLoc = locations.find((l) => l.technicianId === 'tech-carlos')!;

  let stock = [...baseStock];
  let balances: StockLocationBalance[] = [
    {
      id: 'bal-1',
      stockItemId: 'stk-refil-ibbl',
      stockLocationId: storeLoc.id,
      quantity: 10,
      reservedQty: 0,
      availableQty: 10,
      updatedAt: new Date().toISOString(),
    },
  ];
  let movements: StockMovementRecord[] = [];

  // 1. Transferir 3 refis da loja para o técnico Carlos
  const transferRes = transferStockBetweenLocations({
    stock,
    locations,
    balances,
    movements,
    stockItemId: 'stk-refil-ibbl',
    fromLocationId: storeLoc.id,
    toLocationId: techLoc.id,
    quantity: 3,
    reason: 'Abastecimento diário rota Turu/Calhau',
    user: estoquistaUser,
  });

  assert.equal(transferRes.success, true);
  balances = transferRes.balances;
  movements = transferRes.movements;
  stock = transferRes.stock;

  assert.equal(getBalanceRecord(balances, 'stk-refil-ibbl', storeLoc.id).quantity, 7);
  assert.equal(getBalanceRecord(balances, 'stk-refil-ibbl', techLoc.id).quantity, 3);
  assert.equal(stock[0].currentStock, 10);

  // 2. Executar/concluir OS utilizando 1 refil do técnico Carlos
  const order: Pick<WorkOrder, 'id' | 'code' | 'status' | 'assignedTechId'> = {
    id: 'os-2026-900',
    code: 'OS-2026-0900',
    status: 'EM_ATENDIMENTO',
    assignedTechId: 'tech-carlos',
  };

  const consumeRes = consumeWorkOrderMaterials({
    stock,
    locations,
    balances,
    movements,
    order,
    materials: [
      {
        id: 'wom-1',
        stockItemId: 'stk-refil-ibbl',
        name: 'Refil Girou Trocou IBBL C+3 Original',
        partCode: 'REF-IBBL-C3',
        quantity: 1,
        unitPrice: 145,
        deductedFromStock: false,
      },
    ],
    user: { id: 'usr-tech', name: 'Carlos Eduardo Mendes' },
  });

  assert.equal(consumeRes.success, true);
  balances = consumeRes.balances;
  movements = consumeRes.movements;
  stock = consumeRes.stock;

  // Saldos esperados: Loja = 7, Técnico = 2, Total = 9
  assert.equal(getBalanceRecord(balances, 'stk-refil-ibbl', storeLoc.id).quantity, 7);
  assert.equal(getBalanceRecord(balances, 'stk-refil-ibbl', techLoc.id).quantity, 2);
  assert.equal(stock[0].currentStock, 9);

  // Histórico esperado: 2 movimentações rastreáveis
  assert.equal(movements.length, 2);
  assert.equal(movements[0].type, 'SAIDA_ORDEM_SERVICO');
  assert.equal(movements[0].fromLocationId, techLoc.id);
  assert.equal(movements[0].documentRef, 'OS-2026-0900');
  assert.equal(movements[1].type, 'TRANSFERENCIA_ENVIO');
  assert.equal(movements[1].fromLocationId, storeLoc.id);
  assert.equal(movements[1].toLocationId, techLoc.id);
  assert.equal(movements[1].quantity, 3);
});

test('Impede baixa duplicada de materiais na mesma Ordem de Serviço', () => {
  const locations = ensureDefaultLocations([], technicians);
  const techLoc = locations.find((l) => l.technicianId === 'tech-carlos')!;
  const balances: StockLocationBalance[] = [
    {
      id: 'bal-tech',
      stockItemId: 'stk-refil-ibbl',
      stockLocationId: techLoc.id,
      quantity: 3,
      reservedQty: 0,
      availableQty: 3,
      updatedAt: new Date().toISOString(),
    },
  ];
  const order = {
    id: 'os-dup',
    code: 'OS-2026-0901',
    status: 'EM_ATENDIMENTO' as const,
    assignedTechId: 'tech-carlos',
  };

  const first = consumeWorkOrderMaterials({
    stock: baseStock,
    locations,
    balances,
    movements: [],
    order,
    materials: [
      {
        id: 'wom-dup-1',
        stockItemId: 'stk-refil-ibbl',
        name: 'Refil Girou Trocou IBBL C+3 Original',
        quantity: 1,
        deductedFromStock: false,
      },
    ],
    user: adminUser,
  });
  assert.equal(first.success, true);

  // Segunda tentativa usando materiais já marcados ou com histórico existente
  const second = consumeWorkOrderMaterials({
    stock: first.stock,
    locations,
    balances: first.balances,
    movements: first.movements,
    order,
    materials: first.updatedMaterials!,
    user: adminUser,
  });
  assert.equal(second.success, false);
  assert.equal(second.errorCode, 'DUPLICATE_DEDUCTION');
  assert.equal(getBalanceRecord(second.balances, 'stk-refil-ibbl', techLoc.id).quantity, 2);
});

test('Bloqueia estoque negativo sem regra administrativa explícita e valida disponibilidade antes de transferir/reservar', () => {
  const locations = ensureDefaultLocations([], technicians);
  const storeLoc = locations.find((l) => l.type === 'LOJA_MATRIZ')!;
  const techLoc = locations.find((l) => l.technicianId === 'tech-carlos')!;
  const balances: StockLocationBalance[] = [
    {
      id: 'bal-store',
      stockItemId: 'stk-refil-ibbl',
      stockLocationId: storeLoc.id,
      quantity: 2,
      reservedQty: 0,
      availableQty: 2,
      updatedAt: new Date().toISOString(),
    },
  ];

  const blocked = transferStockBetweenLocations({
    stock: baseStock,
    locations,
    balances,
    movements: [],
    stockItemId: 'stk-refil-ibbl',
    fromLocationId: storeLoc.id,
    toLocationId: techLoc.id,
    quantity: 5,
    user: estoquistaUser,
  });
  assert.equal(blocked.success, false);
  assert.equal(blocked.errorCode, 'INSUFFICIENT_STOCK');

  // Com regra administrativa explícita permitindo estoque negativo
  const allowed = transferStockBetweenLocations({
    stock: baseStock,
    locations,
    balances,
    movements: [],
    stockItemId: 'stk-refil-ibbl',
    fromLocationId: storeLoc.id,
    toLocationId: techLoc.id,
    quantity: 5,
    user: adminUser,
    policy: { allowNegativeStock: true, updatedBy: adminUser.name },
  });
  assert.equal(allowed.success, true);
  assert.equal(getBalanceRecord(allowed.balances, 'stk-refil-ibbl', storeLoc.id).quantity, -3);
});

test('Reserva material para OS, reduz disponível e libera reserva na conclusão + gera alerta de estoque mínimo', () => {
  const locations = ensureDefaultLocations([], technicians);
  const storeLoc = locations.find((l) => l.type === 'LOJA_MATRIZ')!;

  const entry = registerStockEntry({
    stock: baseStock,
    locations,
    balances: [],
    movements: [],
    stockItemId: 'stk-refil-ibbl',
    toLocationId: storeLoc.id,
    quantity: 6,
    reason: 'NF-e 4410 IBBL',
    documentRef: 'NF-4410',
    user: estoquistaUser,
  });
  assert.equal(entry.success, true);

  const reserved = reserveStockForWorkOrder({
    stock: entry.stock,
    locations,
    balances: entry.balances,
    movements: entry.movements,
    stockItemId: 'stk-refil-ibbl',
    stockLocationId: storeLoc.id,
    quantity: 2,
    workOrderCode: 'OS-2026-0910',
    user: estoquistaUser,
  });
  assert.equal(reserved.success, true);
  const balAfterReserve = getBalanceRecord(reserved.balances, 'stk-refil-ibbl', storeLoc.id);
  assert.equal(balAfterReserve.quantity, 6);
  assert.equal(balAfterReserve.reservedQty, 2);
  assert.equal(balAfterReserve.availableQty, 4);

  const consumed = consumeWorkOrderMaterials({
    stock: reserved.stock,
    locations,
    balances: reserved.balances,
    movements: reserved.movements,
    order: { id: 'os-910', code: 'OS-2026-0910', status: 'EM_ATENDIMENTO' },
    materials: [
      {
        id: 'wom-res-1',
        stockItemId: 'stk-refil-ibbl',
        name: 'Refil Girou Trocou IBBL C+3 Original',
        quantity: 2,
        stockLocationId: storeLoc.id,
        reservedFromStock: true,
        deductedFromStock: false,
      },
    ],
    user: adminUser,
  });
  assert.equal(consumed.success, true);
  const balAfterConsume = getBalanceRecord(consumed.balances, 'stk-refil-ibbl', storeLoc.id);
  assert.equal(balAfterConsume.quantity, 4);
  assert.equal(balAfterConsume.reservedQty, 0);
  assert.equal(balAfterConsume.availableQty, 4);

  // Como minStockAlert é 5 e saldo atual é 4, deve gerar alerta de estoque mínimo
  const alerts = getStockAlerts(consumed.stock, consumed.balances, locations);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].severity, 'ALERTA');
});

test('Inventário exige justificativa obrigatória e registra responsável', () => {
  const locations = ensureDefaultLocations([], technicians);
  const storeLoc = locations.find((l) => l.type === 'LOJA_MATRIZ')!;
  const balances: StockLocationBalance[] = [
    {
      id: 'bal-inv',
      stockItemId: 'stk-refil-ibbl',
      stockLocationId: storeLoc.id,
      quantity: 10,
      reservedQty: 0,
      availableQty: 10,
      updatedAt: new Date().toISOString(),
    },
  ];

  const missingReason = adjustStockInventory({
    stock: baseStock,
    locations,
    balances,
    movements: [],
    stockItemId: 'stk-refil-ibbl',
    stockLocationId: storeLoc.id,
    newQuantity: 8,
    reason: ' ',
    user: estoquistaUser,
  });
  assert.equal(missingReason.success, false);
  assert.equal(missingReason.errorCode, 'JUSTIFICATION_REQUIRED');

  const valid = adjustStockInventory({
    stock: baseStock,
    locations,
    balances,
    movements: [],
    stockItemId: 'stk-refil-ibbl',
    stockLocationId: storeLoc.id,
    newQuantity: 8,
    reason: 'Contagem física mensal — 2 unidades com lacre violado',
    user: estoquistaUser,
  });
  assert.equal(valid.success, true);
  assert.equal(getBalanceRecord(valid.balances, 'stk-refil-ibbl', storeLoc.id).quantity, 8);
  assert.equal(valid.movements[0].type, 'AJUSTE_INVENTARIO');
  assert.equal(valid.movements[0].performedByUserName, estoquistaUser.name);
});
