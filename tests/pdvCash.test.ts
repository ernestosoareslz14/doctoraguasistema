import test from 'node:test';
import assert from 'node:assert/strict';
import {
  openCashRegisterSession,
  registerCashSessionMovement,
  finalizePdvSale,
  cancelPdvSale,
  closeCashRegisterSession,
  validateDiscountAuthorization,
} from '../src/services/pdvCashService.ts';
import {
  buildSaleReceiptPdfDoc,
  buildThermal80mmHtml,
  buildCashClosingPdfDoc,
} from '../src/utils/pdvReceipts.ts';
import { ensureDefaultLocations, getBalanceRecord } from '../src/services/stockControlService.ts';
import { DEFAULT_ROLE_PERMISSIONS } from '../src/data/rbacDefaults.ts';
import type {
  CashRegisterSession,
  Customer,
  FinancialTransaction,
  StockItem,
  StockLocationBalance,
  StockMovementRecord,
} from '../src/types/index.ts';

const sellerUser = { id: 'usr-vend', name: 'Beatriz Almeida', role: 'ATENDENTE_VENDEDOR' as const };
const adminUser = { id: 'usr-admin', name: 'Ernesto Silva', role: 'ADMIN' as const };

const customer: Customer = {
  id: 'cli-1',
  name: 'Camila Ribeiro',
  document: '123.456.789-00',
  phone: '(98) 98711-5533',
  type: 'PESSOA_FISICA',
  district: 'Calhau',
  city: 'São Luís',
  state: 'MA',
  status: 'ATIVO',
  createdAt: '2026-01-01T10:00:00.000Z',
  lgpdConsent: true,
};

test('Fluxo PDV/Caixa completo: abertura, suprimento, venda mista com troco + purificador + baixa loja + financeiro + fechamento PDF', () => {
  const locations = ensureDefaultLocations([], []);
  const storeLoc = locations.find((l) => l.type === 'LOJA_MATRIZ')!;

  let stock: StockItem[] = [
    {
      id: 'stk-pur-1',
      sku: 'PUR-IBBL-FR600',
      name: 'IBBL Purificador FR600 Speciale',
      category: 'PURIFICADOR',
      currentStock: 5,
      minStockAlert: 2,
      costPrice: 520,
      salePrice: 1000,
      locationBin: 'Loja A1',
      compatibleModels: ['Refil IBBL C+3'],
      status: 'ATIVO',
      isDeleted: false,
    },
    {
      id: 'stk-ref-1',
      sku: 'REF-IBBL-C3',
      name: 'Refil IBBL C+3',
      category: 'REFIL',
      currentStock: 10,
      minStockAlert: 4,
      costPrice: 65,
      salePrice: 150,
      locationBin: 'Loja B2',
      compatibleModels: ['FR600'],
      status: 'ATIVO',
      isDeleted: false,
    },
  ];
  let balances: StockLocationBalance[] = [
    { id: 'b1', stockItemId: 'stk-pur-1', stockLocationId: storeLoc.id, quantity: 5, reservedQty: 0, availableQty: 5, updatedAt: new Date().toISOString() },
    { id: 'b2', stockItemId: 'stk-ref-1', stockLocationId: storeLoc.id, quantity: 10, reservedQty: 0, availableQty: 10, updatedAt: new Date().toISOString() },
  ];
  let movements: StockMovementRecord[] = [];
  let sessions: CashRegisterSession[] = [];

  // 1. Abertura de caixa
  const openRes = openCashRegisterSession({
    sessions,
    unitName: 'Matriz São Luís',
    openingAmount: 150,
    user: sellerUser,
  });
  assert.equal(openRes.success, true);
  sessions = openRes.sessions;
  const sessionId = openRes.session!.id;

  // 2. Suprimento e Sangria
  const supRes = registerCashSessionMovement({
    sessions,
    sessionId,
    type: 'SUPRIMENTO',
    amount: 50,
    reason: 'Reforço de troco inicial',
    user: sellerUser,
  });
  assert.equal(supRes.success, true);
  sessions = supRes.sessions;
  assert.equal(sessions[0].expectedAmountCents, 20000); // R$ 200,00

  // 3. Desconto acima de 10% bloqueado para vendedor sem aprovação
  const discBlocked = validateDiscountAuthorization({
    subtotal: 1150,
    discountAmount: 200, // ~17.4%
    userRole: 'ATENDENTE_VENDEDOR',
    sellerMaxPercent: 10,
  });
  assert.equal(discBlocked.allowed, false);
  assert.equal(discBlocked.requiresApproval, true);

  // 4. Finalizar venda com desconto aprovado + pagamento misto (Dinheiro com troco + PIX + Crédito 2x) + Purificador
  const saleRes = finalizePdvSale({
    sessionId,
    sessions,
    cart: [
      { stockItemId: 'stk-pur-1', quantity: 1 }, // R$ 1000
      { stockItemId: 'stk-ref-1', quantity: 1 }, // R$ 150
    ],
    discountAmount: 150, // Total = R$ 1000,00
    payments: [
      { method: 'DINHEIRO', amount: 300, receivedAmount: 350 }, // Troco R$ 50
      { method: 'PIX', amount: 400 },
      { method: 'CARTAO_CREDITO', amount: 300, installments: 2 },
    ],
    customer,
    stock,
    locations,
    balances,
    movements,
    existingSalesCount: 0,
    user: sellerUser,
    sellerMaxDiscountPercent: 10,
    discountApprovedBy: 'Ernesto Silva (Admin)',
  });

  assert.equal(saleRes.success, true);
  assert.equal(saleRes.sale!.totalAmount, 1000);
  assert.equal(saleRes.sale!.changeAmount, 50);
  assert.equal(saleRes.financialTransaction!.amount, 1000);
  assert.equal(saleRes.financialTransaction!.status, 'PAGO');

  // Baixa automática no estoque da loja
  stock = saleRes.stock;
  balances = saleRes.balances;
  movements = saleRes.movements;
  sessions = saleRes.sessions;
  assert.equal(getBalanceRecord(balances, 'stk-pur-1', storeLoc.id).quantity, 4);
  assert.equal(getBalanceRecord(balances, 'stk-ref-1', storeLoc.id).quantity, 9);

  // Purificador criado automaticamente com instalação a definir
  assert.equal(saleRes.createdPurifiers.length, 1);
  assert.equal(saleRes.createdPurifiers[0].customerId, customer.id);
  assert.equal(saleRes.createdPurifiers[0].installationDate, 'A definir');

  // Caixa esperado em dinheiro: R$ 200 + R$ 300 = R$ 500,00 (50000 centavos)
  assert.equal(sessions[0].expectedAmountCents, 50000);

  // Recibo PDF & Cupom 80mm
  const pdfBytes = buildSaleReceiptPdfDoc(saleRes.sale!).output('arraybuffer');
  assert.equal(new TextDecoder().decode(new Uint8Array(pdfBytes).slice(0, 5)), '%PDF-');
  const thermalHtml = buildThermal80mmHtml(saleRes.sale!);
  assert.ok(thermalHtml.includes('80mm') && thermalHtml.includes(saleRes.sale!.code));

  // 5. Fechamento de caixa com diferença exige justificativa
  const closeWithoutReason = closeCashRegisterSession({
    sessions,
    sessionId,
    countedAmount: 495,
    sales: [saleRes.sale!],
    user: sellerUser,
  });
  assert.equal(closeWithoutReason.success, false);

  const closeValid = closeCashRegisterSession({
    sessions,
    sessionId,
    countedAmount: 495,
    justification: 'Diferença de R$ 5,00 em moeda de troco',
    sales: [saleRes.sale!],
    user: sellerUser,
  });
  assert.equal(closeValid.success, true);
  assert.equal(closeValid.closedSession!.differenceCents, -500);
  const closePdfBytes = buildCashClosingPdfDoc(closeValid.summary!).output('arraybuffer');
  assert.equal(new TextDecoder().decode(new Uint8Array(closePdfBytes).slice(0, 5)), '%PDF-');
});

test('Cancelamento exige permissão RBAC e estorna estoque, financeiro e caixa', () => {
  const locations = ensureDefaultLocations([], []);
  const storeLoc = locations.find((l) => l.type === 'LOJA_MATRIZ')!;

  const stock: StockItem[] = [
    {
      id: 'stk-ref-1',
      sku: 'REF-IBBL-C3',
      name: 'Refil IBBL C+3',
      category: 'REFIL',
      currentStock: 10,
      minStockAlert: 4,
      costPrice: 65,
      salePrice: 150,
      locationBin: 'Loja B2',
      compatibleModels: ['FR600'],
      status: 'ATIVO',
      isDeleted: false,
    },
  ];
  const balances: StockLocationBalance[] = [
    { id: 'b2', stockItemId: 'stk-ref-1', stockLocationId: storeLoc.id, quantity: 10, reservedQty: 0, availableQty: 10, updatedAt: new Date().toISOString() },
  ];

  const openRes = openCashRegisterSession({
    sessions: [],
    unitName: 'Matriz São Luís',
    openingAmount: 100,
    user: sellerUser,
  });

  const saleRes = finalizePdvSale({
    sessionId: openRes.session!.id,
    sessions: openRes.sessions,
    cart: [{ stockItemId: 'stk-ref-1', quantity: 2 }],
    discountAmount: 0,
    payments: [{ method: 'DINHEIRO', amount: 300, receivedAmount: 300 }],
    stock,
    locations,
    balances,
    movements: [],
    existingSalesCount: 0,
    user: sellerUser,
  });

  const transactions: FinancialTransaction[] = [saleRes.financialTransaction!];

  // Vendedor não possui permissão de cancelamento no RBAC padrão
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ATENDENTE_VENDEDOR.pdv_cancelar_venda.canDelete, false);
  const denied = cancelPdvSale({
    sale: saleRes.sale!,
    cancelReason: 'Erro no pedido',
    user: sellerUser,
    hasCancelPermission: false,
    stock: saleRes.stock,
    locations,
    balances: saleRes.balances,
    movements: saleRes.movements,
    financialTransactions: transactions,
    sessions: saleRes.sessions,
  });
  assert.equal(denied.success, false);

  // Gerente/Admin cancela com estorno completo
  assert.equal(DEFAULT_ROLE_PERMISSIONS.ADMIN.pdv_cancelar_venda.canDelete, true);
  const cancelled = cancelPdvSale({
    sale: saleRes.sale!,
    cancelReason: 'Cliente desistiu no balcão',
    user: adminUser,
    hasCancelPermission: true,
    stock: saleRes.stock,
    locations,
    balances: saleRes.balances,
    movements: saleRes.movements,
    financialTransactions: transactions,
    sessions: saleRes.sessions,
  });
  assert.equal(cancelled.success, true);
  assert.equal(cancelled.cancelledSale!.status, 'CANCELADO');
  assert.equal(getBalanceRecord(cancelled.balances, 'stk-ref-1', storeLoc.id).quantity, 10);
  assert.equal(cancelled.financialTransactions[0].status, 'CANCELADO');
  assert.equal(cancelled.sessions[0].expectedAmountCents, 10000); // Voltou aos R$ 100 iniciais
});
