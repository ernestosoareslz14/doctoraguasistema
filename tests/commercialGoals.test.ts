import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessCommercialModule,
  canManageCommercialGoals,
  CommercialGoal,
  computeSellerPerformance,
  filterSalesForSeller,
  getFortalezaDateKey,
  getFortalezaMonthKey,
} from '../src/services/commercialGoalsService.ts';
import { SaleRecord } from '../src/types/index.ts';

const refDate = new Date('2026-12-07T16:00:00-03:00');
const todayKey = getFortalezaDateKey(refDate);
const monthKey = getFortalezaMonthKey(refDate);

const goals: CommercialGoal[] = [
  {
    id: 'g-1',
    sellerId: 'seller-beatriz',
    sellerName: 'Beatriz Almeida',
    sellerEmail: 'atendente@doctoragua.com.br',
    periodMonth: monthKey,
    dailyTarget: 1000,
    monthlyTarget: 20000,
    effectiveFrom: `${monthKey}-01`,
    status: 'ATIVA',
    createdBy: 'Ernesto Silva',
    createdAt: refDate.toISOString(),
  },
  {
    id: 'g-2',
    sellerId: 'seller-outro',
    sellerName: 'Outro Vendedor',
    sellerEmail: 'outro@doctoragua.com.br',
    periodMonth: monthKey,
    dailyTarget: 2000,
    monthlyTarget: 40000,
    effectiveFrom: `${monthKey}-01`,
    status: 'ATIVA',
    createdBy: 'Ernesto Silva',
    createdAt: refDate.toISOString(),
  },
];

const sales: SaleRecord[] = [
  {
    id: 'v-1',
    code: 'VND-1001',
    customerName: 'Cliente A',
    items: [],
    totalAmount: 500,
    paymentMethod: 'PIX',
    status: 'CONCLUIDA',
    sellerId: 'seller-beatriz',
    sellerName: 'Beatriz Almeida',
    date: todayKey,
    createdAt: refDate.toISOString(),
  },
  // Mesma venda duplicada (deve ser ignorada)
  {
    id: 'v-1',
    code: 'VND-1001',
    customerName: 'Cliente A',
    items: [],
    totalAmount: 500,
    paymentMethod: 'PIX',
    status: 'CONCLUIDA',
    sellerId: 'seller-beatriz',
    sellerName: 'Beatriz Almeida',
    date: todayKey,
    createdAt: refDate.toISOString(),
  },
  // Venda cancelada/estornada (deve ser desconsiderada)
  {
    id: 'v-cancelada',
    code: 'VND-1002',
    customerName: 'Cliente B',
    items: [],
    totalAmount: 900,
    paymentMethod: 'PIX',
    status: 'CANCELADO',
    sellerId: 'seller-beatriz',
    sellerName: 'Beatriz Almeida',
    date: todayKey,
    createdAt: refDate.toISOString(),
  },
  // Venda de outro vendedor (não deve aparecer para Beatriz)
  {
    id: 'v-outro',
    code: 'VND-1003',
    customerName: 'Cliente C',
    items: [],
    totalAmount: 3000,
    paymentMethod: 'CARTAO_CREDITO',
    status: 'CONCLUIDA',
    sellerId: 'seller-outro',
    sellerName: 'Outro Vendedor',
    date: todayKey,
    createdAt: refDate.toISOString(),
  },
];

test('Calcula metas, percentuais, valores restantes e ticket médio excluindo canceladas e duplicadas', () => {
  const perf = computeSellerPerformance({
    sales,
    goals,
    sellerId: 'seller-beatriz',
    sellerName: 'Beatriz Almeida',
    role: 'ATENDENTE_VENDEDOR',
    referenceDate: refDate,
  });

  assert.equal(perf.dailyTarget, 1000);
  assert.equal(perf.soldToday, 500);
  assert.equal(perf.dailyCompletionPercent, 50);
  assert.equal(perf.dailyRemaining, 500);

  assert.equal(perf.monthlyTarget, 20000);
  assert.equal(perf.soldThisMonth, 500);
  assert.equal(perf.monthlyCompletionPercent, 3); // 500 / 20000 = 2.5% -> 3%
  assert.equal(perf.monthlyRemaining, 19500);

  assert.equal(perf.completedSalesCount, 1);
  assert.equal(perf.averageTicket, 500);
});

test('Restringe vendas de outros vendedores para o perfil Atendente/Vendedor', () => {
  const visible = filterSalesForSeller(sales, {
    userId: 'seller-beatriz',
    userName: 'Beatriz Almeida',
    role: 'ATENDENTE_VENDEDOR',
  });
  assert.equal(visible.length, 1);
  assert.equal(visible[0].id, 'v-1');
});

test('Bloqueia edição de metas por usuários não autorizados e acesso de técnicos/clientes', () => {
  assert.equal(canManageCommercialGoals('ADMIN', false), true);
  assert.equal(canManageCommercialGoals('GERENTE', true), true);
  assert.equal(canManageCommercialGoals('GERENTE', false), false);
  assert.equal(canManageCommercialGoals('ATENDENTE_VENDEDOR', true), false);
  assert.equal(canManageCommercialGoals('TECNICO', false), false);

  assert.equal(canAccessCommercialModule('ATENDENTE_VENDEDOR'), true);
  assert.equal(canAccessCommercialModule('TECNICO'), false);
  assert.equal(canAccessCommercialModule('CLIENTE'), false);
});
