import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateInventoryForecast } from '../src/services/inventoryForecastService.ts';
import { StockItem, WorkOrder } from '../src/types/index.ts';
import { PredictiveRecommendation } from '../src/utils/predictiveMaintenance.ts';

const today = new Date();

function build50PredictedReplacements(): PredictiveRecommendation[] {
  return Array.from({ length: 50 }, (_, idx) => ({
    purifierId: `pur-${idx + 1}`,
    customerId: `cli-${idx + 1}`,
    customerName: `Cliente ${idx + 1}`,
    customerPhone: '(98) 98888-0000',
    customerDistrict: 'Renascença',
    purifierBrand: 'IBBL',
    purifierModel: 'FR600 Exclusive',
    serialNumber: `SN-${idx + 1}`,
    refillModel: 'Refil Girou Trocou C+3 IBBL (Original)',
    recommendedCycleMonths: 6,
    lastReplacementDate: '2026-06-01',
    nextReplacementDate: today.toISOString().split('T')[0],
    daysRemaining: idx < 20 ? -5 : 12,
    status: idx < 20 ? 'VENCIDO' : 'ALERTA_15_DIAS',
    priority: idx < 20 ? 'ALTA' : 'MEDIA',
    priorityScore: idx < 20 ? 80 : 55,
    isFrequentDelayer: false,
    lateOccurrences: 0,
    totalCompletedReplacements: 1,
    hasOpenWorkOrder: false,
    suggestedContactChannel: 'WHATSAPP',
    suggestedContactWindow: 'Agendar nesta semana',
    suggestedActionSummary: 'Troca prevista',
    disclaimer: 'Estimativa baseada no ciclo recomendado pelo fabricante.',
    review: { status: 'PENDENTE_REVISAO' },
  }));
}

test('Simula 50 trocas previstas de refil com estoque inferior à demanda e calcula reposição sem alterar saldos', () => {
  const stock: StockItem[] = [
    {
      id: 'stk-c3',
      sku: 'REF-IBBL-C3',
      name: 'Refil Girou Trocou C+3 IBBL (Original)',
      category: 'REFIL',
      currentStock: 15, // 12 loja + 3 técnicos = 15 físico total
      minStockAlert: 10,
      costPrice: 65,
      salePrice: 180,
      locationBin: 'Prateleira A1',
      compatibleModels: ['FR600 Exclusive'],
      status: 'ATIVO',
      isDeleted: false,
    },
  ];

  // 5 unidades reservadas em uma OS aberta
  const workOrders: WorkOrder[] = [
    {
      id: 'wo-res-1',
      code: 'OS-2026-8801',
      customerId: 'cli-1',
      customerName: 'Cliente 1',
      customerPhone: '(98) 98888-0000',
      district: 'Renascença',
      address: 'Rua A, 10',
      type: 'TROCA_REFIL',
      status: 'AGENDADA',
      priority: 'ALTA',
      scheduledDate: today.toISOString().split('T')[0],
      scheduledTimeWindow: '09:00 - 11:30',
      description: 'Troca com reserva de material',
      totalAmount: 180,
      materials: [
        {
          id: 'mat-1',
          stockItemId: 'stk-c3',
          name: 'Refil Girou Trocou C+3 IBBL (Original)',
          partCode: 'REF-IBBL-C3',
          quantity: 5,
          unitPrice: 180,
        },
      ],
      createdAt: today.toISOString(),
    },
  ];

  const predictiveRecommendations = build50PredictedReplacements();

  const { items, summary } = calculateInventoryForecast({
    stock,
    workOrders,
    sales: [],
    predictiveRecommendations,
    locationBreakdown: {
      'stk-c3': { storeQty: 12, techniciansQty: 3 },
    },
    supplyConfigs: {
      'stk-c3': { minStockAlert: 10, leadTimeDays: 7, supplierName: 'Distribuidora IBBL' },
    },
    referenceDate: today,
  });

  const item = items[0];

  // Saldos preservados e sem duplicidade loja + técnicos
  assert.equal(stock[0].currentStock, 15);
  assert.equal(item.storeStock, 12);
  assert.equal(item.techniciansStock, 3);
  assert.equal(item.totalPhysicalStock, 15);
  assert.equal(item.reservedForWorkOrders, 5);
  assert.equal(item.netAvailableStock, 10);

  // Demanda das 50 trocas previstas
  assert.equal(item.predictedReplacements30d, 50);
  assert.equal(item.estimatedDemandNext30d, 50);

  // Necessidade = demanda (50) + segurança (10) - líquido disponível (10) = 50 un
  assert.equal(item.suggestedReorderQty, 50);
  assert.equal(item.estimatedPurchaseCost, 50 * 65);
  assert.equal(item.riskLevel, 'CRITICO');

  // Sem vendas/OS concluídas no histórico -> histórico insuficiente sinalizado
  assert.equal(item.insufficientHistory, true);

  // Disclaimer obrigatório presente
  assert.match(item.disclaimer, /Não representa compra ou consumo confirmado/i);
  assert.equal(summary.criticalRiskCount, 1);
  assert.equal(summary.totalSuggestedReorderUnits, 50);
});
