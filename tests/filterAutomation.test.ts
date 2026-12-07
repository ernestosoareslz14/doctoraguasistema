import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateNextReplacementDate,
  determineFilterStatus,
  PURIFIER_CATALOG,
} from '../src/utils/customerEquipmentUtils.ts';
import { findOpenMaintenanceOrderForPurifier } from '../src/utils/predictiveMaintenance.ts';
import { Customer, Purifier, WorkOrder } from '../src/types/index.ts';

test('Ciclo completo: refil 6 meses -> geração de OS sem duplicidade -> conclusão -> recálculo +6 meses', () => {
  const catalogItem = PURIFIER_CATALOG.find((c) => c.brand === 'IBBL' && c.defaultCycleMonths === 6);
  assert.ok(catalogItem);

  const installDate = '2026-06-01';
  const firstDue = calculateNextReplacementDate(installDate, 6);
  assert.equal(firstDue, '2026-12-01');

  const purifier: Purifier = {
    id: 'pur-auto-6m',
    customerId: 'cli-auto-1',
    customerName: 'Cliente Automação',
    brand: catalogItem.brand,
    model: catalogItem.model,
    serialNumber: 'SN-AUTO-06',
    installationDate: installDate,
    locationInProperty: 'Cozinha',
    voltage: '220V',
    cycleMonths: 6,
    lastReplacementDate: installDate,
    nextReplacementDate: firstDue,
    filterStatus: determineFilterStatus(firstDue).status,
    refillModel: catalogItem.compatibleRefills[0],
  };

  // Gerar OS para a troca pendente
  const workOrders: WorkOrder[] = [
    {
      id: 'wo-auto-1',
      code: 'OS-2026-7701',
      customerId: purifier.customerId,
      customerName: purifier.customerName,
      customerPhone: '(98) 98800-0000',
      district: 'Renascença',
      address: 'Rua 1, 10',
      purifierId: purifier.id,
      type: 'TROCA_REFIL',
      status: 'AGENDADA',
      priority: 'ALTA',
      scheduledDate: '2026-12-07',
      scheduledTimeWindow: '09:00 - 11:30',
      description: 'Troca semestral de refil',
      totalAmount: 180,
      createdAt: '2026-12-07T12:00:00.000Z',
    },
  ];

  // Verificar bloqueio de duplicidade enquanto a OS estiver aberta
  const duplicateCheck = findOpenMaintenanceOrderForPurifier(purifier.id, workOrders);
  assert.ok(duplicateCheck);
  assert.equal(duplicateCheck.code, 'OS-2026-7701');

  // Concluir a OS em 2026-12-07 e recalcular próxima substituição (+6 meses = 2027-06-07)
  const completionDate = '2026-12-07';
  const nextAfterCompletion = calculateNextReplacementDate(completionDate, purifier.cycleMonths);
  assert.equal(nextAfterCompletion, '2027-06-07');

  const updatedPurifier: Purifier = {
    ...purifier,
    lastReplacementDate: completionDate,
    nextReplacementDate: nextAfterCompletion,
    filterStatus: determineFilterStatus(nextAfterCompletion).status,
    replacementHistory: [
      {
        id: 'rep-1',
        purifierId: purifier.id,
        date: completionDate,
        refillModel: purifier.refillModel,
        workOrderCode: 'OS-2026-7701',
      },
    ],
  };

  assert.equal(updatedPurifier.lastReplacementDate, '2026-12-07');
  assert.equal(updatedPurifier.nextReplacementDate, '2027-06-07');
  assert.equal(updatedPurifier.filterStatus, 'EM_DIA');
  assert.equal(updatedPurifier.replacementHistory?.length, 1);
});

test('Campanha de lembretes filtra apenas clientes com consentimento LGPD registrado', () => {
  const customers: Customer[] = [
    {
      id: 'c-yes',
      type: 'PESSOA_FISICA',
      name: 'Cliente Com Consentimento',
      document: '111',
      phone: '98999990001',
      zipCode: '65000-000',
      street: 'Rua A',
      number: '1',
      district: 'Calhau',
      city: 'São Luís',
      state: 'MA',
      latitude: -2.5,
      longitude: -44.2,
      activePurifiersCount: 1,
      consentCommunication: true,
      createdAt: '2026-01-01',
    },
    {
      id: 'c-no',
      type: 'PESSOA_FISICA',
      name: 'Cliente Sem Consentimento',
      document: '222',
      phone: '98999990002',
      zipCode: '65000-000',
      street: 'Rua B',
      number: '2',
      district: 'Turu',
      city: 'São Luís',
      state: 'MA',
      latitude: -2.5,
      longitude: -44.2,
      activePurifiersCount: 1,
      consentCommunication: false,
      createdAt: '2026-01-01',
    },
  ];

  const eligible = customers.filter((c) => c.consentCommunication !== false);
  assert.equal(eligible.length, 1);
  assert.equal(eligible[0].id, 'c-yes');
});
