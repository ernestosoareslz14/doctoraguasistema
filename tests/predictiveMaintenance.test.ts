import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCustomerDelayPattern,
  buildPredictiveRecommendations,
  findOpenMaintenanceOrderForPurifier,
  getManufacturerRecommendedCycle,
  summarizePredictiveRecommendations,
} from '../src/utils/predictiveMaintenance.ts';
import { calculateNextReplacementDate } from '../src/utils/customerEquipmentUtils.ts';
import { Customer, Purifier, WorkOrder } from '../src/types/index.ts';

function addDaysISO(base: Date, days: number): string {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

const today = new Date();

const mockCustomers: Customer[] = [
  {
    id: 'cli-1',
    name: 'Carlos Henrique',
    type: 'PESSOA_FISICA',
    document: '123.456.789-00',
    phone: '(98) 98888-1111',
    email: 'carlos@exemplo.com',
    district: 'Renascença',
    street: 'Av. Colares Moreira',
    number: '100',
    zipCode: '65075-441',
    city: 'São Luís',
    state: 'MA',
    status: 'ATIVO',
    createdAt: '2025-01-01',
  },
  {
    id: 'cli-2',
    name: 'Empresa Atlântico',
    type: 'PESSOA_JURIDICA',
    document: '12.345.678/0001-90',
    phone: '(98) 98888-2222',
    email: 'contato@atlantico.com',
    district: 'Calhau',
    street: 'Av. Litorânea',
    number: '500',
    zipCode: '65071-380',
    city: 'São Luís',
    state: 'MA',
    status: 'ATIVO',
    createdAt: '2025-01-01',
  },
];

const mockPurifiers: Purifier[] = [
  {
    id: 'pur-vencido-critico',
    customerId: 'cli-1',
    customerName: 'Carlos Henrique',
    addressDistrict: 'Renascença',
    brand: 'IBBL',
    model: 'FR600 Exclusive',
    serialNumber: 'SN-IBBL-01',
    installationDate: '2025-01-01',
    locationInProperty: 'Cozinha',
    voltage: '220V',
    cycleMonths: 6,
    lastReplacementDate: '2026-01-01',
    nextReplacementDate: addDaysISO(today, -25),
    filterStatus: 'VENCIDO',
    refillModel: 'Refil Girou Trocou C+3 IBBL (Original)',
    replacementHistory: [
      { id: 'h-1', date: '2025-01-01', refillModel: 'C+3' },
      { id: 'h-2', date: '2025-10-01', refillModel: 'C+3' }, // 273 dias depois (atraso > ciclo 6m)
    ],
  },
  {
    id: 'pur-alerta-5d',
    customerId: 'cli-2',
    customerName: 'Empresa Atlântico',
    addressDistrict: 'Calhau',
    brand: 'Everest Soft',
    model: 'Soft Star Refrigerado',
    serialNumber: 'SN-EVER-02',
    installationDate: '2026-03-01',
    locationInProperty: 'Recepção',
    voltage: '220V',
    cycleMonths: 9,
    lastReplacementDate: '2026-03-01',
    nextReplacementDate: addDaysISO(today, 5),
    filterStatus: 'ALERTA_7_DIAS',
    refillModel: 'Refil Original 2 em 1 Soft Everest',
  },
  {
    id: 'pur-em-dia',
    customerId: 'cli-2',
    customerName: 'Empresa Atlântico',
    addressDistrict: 'Calhau',
    brand: 'Europa',
    model: 'Da Vinci HF',
    serialNumber: 'SN-EUR-03',
    installationDate: '2026-10-01',
    locationInProperty: 'Copa',
    voltage: '220V',
    cycleMonths: 12,
    lastReplacementDate: '2026-10-01',
    nextReplacementDate: addDaysISO(today, 90),
    filterStatus: 'EM_DIA',
    refillModel: 'Módulo Filtrante Euro-C+ Europa',
  },
];

const mockOrders: WorkOrder[] = [
  {
    id: 'wo-open-1',
    code: 'OS-2026-9001',
    customerId: 'cli-2',
    customerName: 'Empresa Atlântico',
    customerPhone: '(98) 98888-2222',
    district: 'Calhau',
    address: 'Av. Litorânea, 500',
    purifierId: 'pur-alerta-5d',
    type: 'TROCA_REFIL',
    status: 'AGENDADA',
    priority: 'ALTA',
    scheduledDate: addDaysISO(today, 1),
    scheduledTimeWindow: '09:00 - 11:30',
    description: 'Troca preventiva agendada',
    totalAmount: 180,
    createdAt: new Date().toISOString(),
  },
];

test('Respeita periodicidade recomendada dos fabricantes (IBBL 6m, Everest 9m, Europa 12m)', () => {
  assert.equal(getManufacturerRecommendedCycle('IBBL', 'FR600 Exclusive'), 6);
  assert.equal(getManufacturerRecommendedCycle('Everest Soft', 'Soft Star Refrigerado'), 9);
  assert.equal(getManufacturerRecommendedCycle('Europa', 'Da Vinci HF'), 12);
});

test('Identifica cliente que frequentemente atrasa manutenções', () => {
  const delay = analyzeCustomerDelayPattern('cli-1', mockPurifiers, mockOrders, today);
  assert.equal(delay.isFrequentDelayer, true);
  assert.ok(delay.lateOccurrences >= 2);
});

test('Calcula prioridades, previne duplicidade de OS e inclui disclaimer técnico', () => {
  const recs = buildPredictiveRecommendations({
    purifiers: mockPurifiers,
    customers: mockCustomers,
    workOrders: mockOrders,
    referenceDate: today,
  });

  const critical = recs.find((r) => r.purifierId === 'pur-vencido-critico')!;
  const alert5 = recs.find((r) => r.purifierId === 'pur-alerta-5d')!;
  const onTime = recs.find((r) => r.purifierId === 'pur-em-dia')!;

  assert.equal(critical.priority, 'CRITICA');
  assert.equal(critical.isFrequentDelayer, true);
  assert.equal(critical.hasOpenWorkOrder, false);
  assert.match(critical.disclaimer, /Não representa medição física/i);

  assert.equal(alert5.priority, 'ALTA');
  assert.equal(alert5.hasOpenWorkOrder, true);
  assert.equal(alert5.openWorkOrderCode, 'OS-2026-9001');
  assert.ok(findOpenMaintenanceOrderForPurifier('pur-alerta-5d', mockOrders));

  assert.equal(onTime.priority, 'BAIXA');

  const summary = summarizePredictiveRecommendations(recs);
  assert.equal(summary.totalAnalyzed, 3);
  assert.equal(summary.criticalCount, 1);
  assert.equal(summary.withOpenWorkOrderCount, 1);
});

test('Recalcula previsão após manutenção concluída preservando histórico', () => {
  const completionDate = today.toISOString().split('T')[0];
  const cycle = getManufacturerRecommendedCycle('IBBL', 'FR600 Exclusive');
  const nextDate = calculateNextReplacementDate(completionDate, cycle);

  const updatedPurifier: Purifier = {
    ...mockPurifiers[0],
    lastReplacementDate: completionDate,
    nextReplacementDate: nextDate,
    filterStatus: 'EM_DIA',
    replacementHistory: [
      ...(mockPurifiers[0].replacementHistory || []),
      { id: 'h-3', date: completionDate, refillModel: 'C+3' },
    ],
  };

  assert.equal(updatedPurifier.replacementHistory?.length, 3);
  const recsAfter = buildPredictiveRecommendations({
    purifiers: [updatedPurifier],
    customers: mockCustomers,
    workOrders: [],
    referenceDate: today,
  });

  assert.equal(recsAfter[0].priority, 'BAIXA');
  assert.equal(recsAfter[0].status, 'EM_DIA');
  assert.ok(recsAfter[0].daysRemaining > 150);
});
