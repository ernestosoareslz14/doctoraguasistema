import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateServiceProfitability,
  canAccessProfitability,
} from '../src/services/serviceProfitabilityService.ts';
import {
  buildProfitabilityExcelCsv,
  buildProfitabilityPdfDoc,
} from '../src/utils/profitabilityExport.ts';
import type {
  FinancialTransaction,
  FuelLog,
  StockItem,
  Technician,
  WorkOrder,
} from '../src/types/index.ts';

const technicians: Technician[] = [
  {
    id: 'tech-1',
    name: 'Carlos Eduardo Mendes',
    phone: '(98) 98400-1122',
    status: 'DISPONIVEL',
    vehicle: 'Honda CG 160',
    currentDistrict: 'Turu',
    activeOrders: 0,
    completedOrders: 1,
    assignedOrdersToday: 1,
    completedOrdersToday: 1,
    workdayStatus: 'EM_JORNADA',
    isOnline: true,
  },
];

const stock: StockItem[] = [
  {
    id: 'stk-refil',
    sku: 'REF-IBBL-C3',
    name: 'Refil IBBL C+3',
    category: 'REFIL',
    currentStock: 10,
    minStockAlert: 5,
    costPrice: 65,
    salePrice: 145,
    locationBin: 'A1',
    compatibleModels: ['FR600'],
    status: 'ATIVO',
    isDeleted: false,
  },
  {
    id: 'stk-sem-custo',
    sku: 'PEC-VALV-0',
    name: 'Válvula Sem Custo Cadastrado',
    category: 'PECA_REPOSICAO',
    currentStock: 3,
    minStockAlert: 1,
    costPrice: 0,
    salePrice: 30,
    locationBin: 'B2',
    compatibleModels: ['Universal'],
    status: 'ATIVO',
    isDeleted: false,
  },
];

test('Calcula rentabilidade da OS separando faturamento vs recebimento, material realizado, mão de obra e rateio de combustível', () => {
  const workOrders: WorkOrder[] = [
    {
      id: 'os-100',
      code: 'OS-2026-0100',
      customerId: 'cli-1',
      customerName: 'Colégio Pitágoras Turu',
      customerPhone: '(98) 98800-0001',
      district: 'Turu',
      address: 'Av. Turu, 100',
      type: 'TROCA_REFIL',
      status: 'CONCLUIDA',
      priority: 'ALTA',
      scheduledDate: '2026-12-09',
      startedAt: '2026-12-09T09:00:00.000Z',
      completedAt: '2026-12-09T10:00:00.000Z', // 60 min exatos -> R$ 45,00
      assignedTechId: 'tech-1',
      assignedTechName: 'Carlos Eduardo Mendes',
      description: 'Troca de refil C+3',
      totalAmount: 195,
      createdAt: '2026-12-09T08:00:00.000Z',
      materialsUsed: [
        {
          id: 'wom-1',
          stockItemId: 'stk-refil',
          name: 'Refil IBBL C+3',
          quantity: 1,
          unitPrice: 145,
          deductedFromStock: true,
        },
      ],
    },
  ];

  // Lançamento faturado de R$ 195,00 ainda PENDENTE (não recebido em caixa)
  const financialTransactions: FinancialTransaction[] = [
    {
      id: 'fin-100',
      description: 'OS-2026-0100',
      type: 'RECEITA',
      amount: 195,
      dueDate: '2026-12-15',
      status: 'PENDENTE',
      category: 'SERVICO_AVULSO',
      paymentMethod: 'BOLETO',
      workOrderId: 'os-100',
      createdAt: '2026-12-09T10:05:00.000Z',
    },
  ];

  const fuelLogs: FuelLog[] = [
    {
      id: 'fuel-1',
      motorcycleId: 'moto-1',
      motorcyclePlate: 'PSX-4A12',
      technicianId: 'tech-1',
      technicianName: 'Carlos Eduardo Mendes',
      date: '2026-12-09',
      liters: 4,
      pricePerLiter: 6,
      totalCost: 24,
      odometerKm: 12000,
      createdAt: '2026-12-09T07:30:00.000Z',
    },
  ];

  const report = calculateServiceProfitability({
    workOrders,
    financialTransactions,
    stock,
    technicians,
    fuelLogs,
    parameters: { laborHourlyRate: 45 },
  });

  assert.equal(report.items.length, 1);
  const item = report.items[0];
  assert.equal(item.billedRevenue, 195);
  assert.equal(item.receivedRevenue, 0); // Não confunde faturamento com recebimento!
  assert.equal(item.pendingRevenue, 195);
  assert.equal(item.materialsCost, 65);
  assert.equal(item.laborCost, 45);
  assert.equal(item.travelCost, 24);
  assert.equal(item.totalOperationalCost, 134);
  assert.equal(item.estimatedContributionMargin, 61);
  assert.equal(item.realizedCashMargin, -65); // 0 recebido - 65 material
  assert.equal(item.marginClassification, 'CONSOLIDADA');
  assert.equal(item.laborBasis, 'DURACAO_REAL');
  assert.equal(item.travelBasis, 'RATEIO_COMBUSTIVEL');
  // Garante que não modificou o lançamento original
  assert.equal(financialTransactions[0].status, 'PENDENTE');
});

test('Identifica margem negativa e sinaliza custos desconhecidos sem apresentar margem como definitiva', () => {
  const workOrders: WorkOrder[] = [
    {
      id: 'os-neg',
      code: 'OS-2026-0200',
      customerId: 'cli-2',
      customerName: 'Cliente Garantia',
      customerPhone: '(98) 98800-0002',
      district: 'Calhau',
      address: 'Av. Litorânea',
      type: 'MANUTENCAO_CORRETIVA',
      status: 'CONCLUIDA',
      priority: 'NORMAL',
      scheduledDate: '2026-12-09',
      completedAt: '2026-12-09T11:00:00.000Z',
      assignedTechId: 'tech-1',
      description: 'Atendimento sem cobrança com peça sem custo',
      totalAmount: 40,
      createdAt: '2026-12-09T09:00:00.000Z',
      materialsUsed: [
        {
          id: 'wom-2',
          stockItemId: 'stk-sem-custo',
          name: 'Válvula Sem Custo Cadastrado',
          quantity: 1,
          deductedFromStock: true,
        },
      ],
    },
  ];

  const report = calculateServiceProfitability({
    workOrders,
    financialTransactions: [],
    stock,
    technicians,
  });

  const item = report.items[0];
  assert.equal(item.isNegativeMargin, true);
  assert.equal(item.hasUnknownCosts, true);
  assert.equal(item.marginClassification, 'ESTIMADA_CUSTOS_DESCONHECIDOS');
  assert.equal(report.summary.negativeMarginOrdersCount, 1);
  assert.equal(report.summary.unknownCostOrdersCount, 1);

  // Valida exportação Excel CSV e PDF
  const csv = buildProfitabilityExcelCsv(report);
  assert.ok(csv.includes('OS-2026-0200'));
  assert.ok(csv.includes('ESTIMADA_CUSTOS_DESCONHECIDOS'));

  const pdfBytes = buildProfitabilityPdfDoc(report).output('arraybuffer');
  const header = new TextDecoder().decode(new Uint8Array(pdfBytes).slice(0, 5));
  assert.equal(header, '%PDF-');
});

test('Restringe acesso financeiro de rentabilidade aos perfis autorizados', () => {
  assert.equal(canAccessProfitability('ADMIN'), true);
  assert.equal(canAccessProfitability('GERENTE'), true);
  assert.equal(canAccessProfitability('FINANCEIRO'), true);
  assert.equal(canAccessProfitability('ATENDENTE_VENDEDOR'), false);
  assert.equal(canAccessProfitability('ESTOQUISTA'), false);
  assert.equal(canAccessProfitability('TECNICO'), false);
  assert.equal(canAccessProfitability('CLIENTE'), false);
});
