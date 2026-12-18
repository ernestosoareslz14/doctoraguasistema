import {
  CashRegisterMovement,
  CashRegisterSession,
  Customer,
  FinancialTransaction,
  PaymentMethod,
  Purifier,
  Role,
  SalePaymentEntry,
  SaleRecord,
  StockItem,
  StockLocation,
  StockLocationBalance,
  StockMovementRecord,
  User,
} from '../types';
import {
  getBalanceRecord,
  getStoreLocation,
  registerStockEntry,
  registerStockExit,
} from './stockControlService';

export function toCents(value: number): number {
  return Math.round((Number(value) || 0) * 100);
}

export function fromCents(cents: number): number {
  return Number(((Number(cents) || 0) / 100).toFixed(2));
}

export function getDiscountLimitPercentForRole(
  role?: Role | null,
  sellerMaxPercent = 10
): number {
  if (role === 'ADMIN' || role === 'GERENTE') return 100;
  if (role === 'ATENDENTE_VENDEDOR' || role === 'ATENDENTE') return sellerMaxPercent;
  return 0;
}

export function validateDiscountAuthorization(params: {
  subtotal: number;
  discountAmount: number;
  userRole?: Role | null;
  sellerMaxPercent?: number;
  managerApprovedBy?: string;
}): {
  allowed: boolean;
  requiresApproval: boolean;
  discountPercent: number;
  limitPercent: number;
  message?: string;
} {
  const {
    subtotal,
    discountAmount,
    userRole,
    sellerMaxPercent = 10,
    managerApprovedBy,
  } = params;

  if (discountAmount <= 0) {
    return { allowed: true, requiresApproval: false, discountPercent: 0, limitPercent: 100 };
  }

  if (subtotal <= 0 || discountAmount > subtotal) {
    return {
      allowed: false,
      requiresApproval: false,
      discountPercent: 100,
      limitPercent: 0,
      message: 'Desconto não pode exceder o subtotal da venda.',
    };
  }

  const discountPercent = Number(((discountAmount / subtotal) * 100).toFixed(2));
  const limitPercent = getDiscountLimitPercentForRole(userRole, sellerMaxPercent);

  if (discountPercent <= limitPercent) {
    return { allowed: true, requiresApproval: false, discountPercent, limitPercent };
  }

  if (managerApprovedBy && managerApprovedBy.trim().length > 0) {
    return { allowed: true, requiresApproval: true, discountPercent, limitPercent };
  }

  return {
    allowed: false,
    requiresApproval: true,
    discountPercent,
    limitPercent,
    message: `Desconto de ${discountPercent.toFixed(1)}% excede o limite do perfil (${limitPercent}%). Solicite aprovação do Gerente ou Administrador.`,
  };
}

export function openCashRegisterSession(params: {
  sessions: CashRegisterSession[];
  unitName: string;
  openingAmount: number;
  user: Pick<User, 'id' | 'name'>;
}): { success: boolean; message: string; session?: CashRegisterSession; sessions: CashRegisterSession[] } {
  const { sessions, unitName, openingAmount, user } = params;

  const existingOpen = sessions.find((s) => s.status === 'ABERTO');
  if (existingOpen) {
    return {
      success: false,
      message: `Já existe um caixa aberto (${existingOpen.code} - ${existingOpen.unitName}) por ${existingOpen.openedByUserName}. Feche-o antes de abrir um novo.`,
      sessions,
    };
  }

  if (!Number.isFinite(openingAmount) || openingAmount < 0) {
    return {
      success: false,
      message: 'O valor inicial (troco) do caixa não pode ser negativo.',
      sessions,
    };
  }

  const openingCents = toCents(openingAmount);
  const seq = String(sessions.length + 1).padStart(4, '0');
  const newSession: CashRegisterSession = {
    id: `cx-${Date.now()}`,
    code: `CX-${new Date().getFullYear()}-${seq}`,
    unitName: unitName.trim() || 'Matriz São Luís',
    openedByUserId: user.id,
    openedByUserName: user.name,
    openedAt: new Date().toISOString(),
    openingAmount: fromCents(openingCents),
    openingAmountCents: openingCents,
    expectedAmount: fromCents(openingCents),
    expectedAmountCents: openingCents,
    status: 'ABERTO',
    movements: [],
  };

  return {
    success: true,
    message: `Caixa ${newSession.code} aberto em ${newSession.unitName} com troco inicial de R$ ${newSession.openingAmount.toFixed(2)}.`,
    session: newSession,
    sessions: [newSession, ...sessions],
  };
}

export function registerCashSessionMovement(params: {
  sessions: CashRegisterSession[];
  sessionId: string;
  type: 'SANGRIA' | 'SUPRIMENTO';
  amount: number;
  reason: string;
  user: Pick<User, 'id' | 'name'>;
}): {
  success: boolean;
  message: string;
  movement?: CashRegisterMovement;
  sessions: CashRegisterSession[];
} {
  const { sessions, sessionId, type, amount, reason, user } = params;
  const session = sessions.find((s) => s.id === sessionId);
  if (!session || session.status !== 'ABERTO') {
    return {
      success: false,
      message: 'Nenhum caixa aberto localizado para registrar movimentação.',
      sessions,
    };
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      success: false,
      message: 'O valor da movimentação deve ser maior que zero.',
      sessions,
    };
  }

  if (!reason || reason.trim().length < 3) {
    return {
      success: false,
      message: 'Informe o motivo da sangria ou suprimento.',
      sessions,
    };
  }

  const amountCents = toCents(amount);
  if (type === 'SANGRIA' && amountCents > session.expectedAmountCents) {
    return {
      success: false,
      message: `Sangria de R$ ${fromCents(amountCents).toFixed(2)} excede o saldo em dinheiro disponível no caixa (R$ ${session.expectedAmount.toFixed(2)}).`,
      sessions,
    };
  }

  const movement: CashRegisterMovement = {
    id: `cxm-${Date.now()}`,
    sessionId: session.id,
    type,
    amount: fromCents(amountCents),
    amountCents,
    reason: reason.trim(),
    performedByUserId: user.id,
    performedByUserName: user.name,
    createdAt: new Date().toISOString(),
  };

  const nextExpectedCents =
    type === 'SUPRIMENTO'
      ? session.expectedAmountCents + amountCents
      : session.expectedAmountCents - amountCents;

  const updatedSessions = sessions.map((s) =>
    s.id === session.id
      ? {
          ...s,
          expectedAmountCents: nextExpectedCents,
          expectedAmount: fromCents(nextExpectedCents),
          movements: [movement, ...s.movements],
        }
      : s
  );

  return {
    success: true,
    message: `${type === 'SANGRIA' ? 'Sangria' : 'Suprimento'} de R$ ${movement.amount.toFixed(2)} registrado no caixa ${session.code}.`,
    movement,
    sessions: updatedSessions,
  };
}

export interface PdvCartLineInput {
  stockItemId: string;
  quantity: number;
  unitPrice?: number;
}

export interface PdvFinalizeSaleResult {
  success: boolean;
  message: string;
  sale?: SaleRecord;
  financialTransaction?: FinancialTransaction;
  createdPurifiers: Purifier[];
  stock: StockItem[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  sessions: CashRegisterSession[];
}

export function finalizePdvSale(params: {
  sessionId: string;
  sessions: CashRegisterSession[];
  cart: PdvCartLineInput[];
  discountAmount: number;
  payments: Omit<SalePaymentEntry, 'id'>[];
  customer?: Customer | null;
  notes?: string;
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  existingSalesCount: number;
  user: Pick<User, 'id' | 'name' | 'role'>;
  sellerMaxDiscountPercent?: number;
  discountApprovedBy?: string;
}): PdvFinalizeSaleResult {
  const {
    sessionId,
    sessions,
    cart,
    discountAmount,
    payments,
    customer,
    notes,
    stock,
    locations,
    balances,
    movements,
    existingSalesCount,
    user,
    sellerMaxDiscountPercent = 10,
    discountApprovedBy,
  } = params;

  const session = sessions.find((s) => s.id === sessionId);
  if (!session || session.status !== 'ABERTO') {
    return {
      success: false,
      message: 'Abra o caixa antes de finalizar vendas no PDV.',
      createdPurifiers: [],
      stock,
      balances,
      movements,
      sessions,
    };
  }

  if (!cart || cart.length === 0) {
    return {
      success: false,
      message: 'O carrinho do PDV está vazio.',
      createdPurifiers: [],
      stock,
      balances,
      movements,
      sessions,
    };
  }

  const storeLoc = getStoreLocation(locations);
  if (!storeLoc) {
    return {
      success: false,
      message: 'Local de estoque da loja não configurado.',
      createdPurifiers: [],
      stock,
      balances,
      movements,
      sessions,
    };
  }

  // 1. Validar itens e disponibilidade no estoque da LOJA
  let subtotalCents = 0;
  const resolvedItems: SaleRecord['items'] = [];
  const purifierItemsToRegister: StockItem[] = [];

  for (const line of cart) {
    if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
      return {
        success: false,
        message: 'Quantidade inválida no carrinho.',
        createdPurifiers: [],
        stock,
        balances,
        movements,
        sessions,
      };
    }
    const stockItem = stock.find((s) => s.id === line.stockItemId && !s.isDeleted);
    if (!stockItem) {
      return {
        success: false,
        message: 'Produto não encontrado ou desativado.',
        createdPurifiers: [],
        stock,
        balances,
        movements,
        sessions,
      };
    }

    const storeBal = getBalanceRecord(balances, stockItem.id, storeLoc.id);
    const availableInStore = balances.some((b) => b.stockItemId === stockItem.id)
      ? storeBal.availableQty
      : stockItem.currentStock;

    if (availableInStore < line.quantity) {
      return {
        success: false,
        message: `Estoque insuficiente na loja para '${stockItem.name}'. Disponível: ${availableInStore}, Solicitado: ${line.quantity}.`,
        createdPurifiers: [],
        stock,
        balances,
        movements,
        sessions,
      };
    }

    const unitPriceCents = toCents(line.unitPrice ?? stockItem.salePrice);
    const lineTotalCents = unitPriceCents * line.quantity;
    subtotalCents += lineTotalCents;

    resolvedItems.push({
      stockItemId: stockItem.id,
      name: stockItem.name,
      sku: stockItem.sku,
      quantity: line.quantity,
      unitPrice: fromCents(unitPriceCents),
      subtotal: fromCents(lineTotalCents),
      totalPrice: fromCents(lineTotalCents),
    });

    if (stockItem.category === 'PURIFICADOR') {
      for (let q = 0; q < line.quantity; q++) {
        purifierItemsToRegister.push(stockItem);
      }
    }
  }

  // 2. Validar desconto
  const discountCents = toCents(discountAmount);
  const discCheck = validateDiscountAuthorization({
    subtotal: fromCents(subtotalCents),
    discountAmount: fromCents(discountCents),
    userRole: user.role,
    sellerMaxPercent: sellerMaxDiscountPercent,
    managerApprovedBy: discountApprovedBy,
  });

  if (!discCheck.allowed) {
    return {
      success: false,
      message: discCheck.message || 'Desconto não autorizado.',
      createdPurifiers: [],
      stock,
      balances,
      movements,
      sessions,
    };
  }

  const totalCents = Math.max(0, subtotalCents - discountCents);

  // 3. Validar pagamentos (simples ou misto) e troco em dinheiro
  if (!payments || payments.length === 0) {
    return {
      success: false,
      message: 'Informe ao menos uma forma de pagamento.',
      createdPurifiers: [],
      stock,
      balances,
      movements,
      sessions,
    };
  }

  let totalPaidCents = 0;
  let cashNetCents = 0;
  let totalChangeCents = 0;
  const normalizedPayments: SalePaymentEntry[] = [];

  for (const p of payments) {
    const amtCents = toCents(p.amount);
    if (amtCents <= 0) continue;

    let receivedCents = p.receivedAmount !== undefined ? toCents(p.receivedAmount) : amtCents;
    let changeCents = 0;

    if (p.method === 'DINHEIRO') {
      if (receivedCents < amtCents) {
        return {
          success: false,
          message: 'Valor recebido em dinheiro não pode ser menor que o valor atribuído ao dinheiro.',
          createdPurifiers: [],
          stock,
          balances,
          movements,
          sessions,
        };
      }
      changeCents = receivedCents - amtCents;
      totalChangeCents += changeCents;
      cashNetCents += amtCents;
    }

    totalPaidCents += amtCents;
    normalizedPayments.push({
      id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      method: p.method,
      amount: fromCents(amtCents),
      installments: p.installments || 1,
      receivedAmount: fromCents(receivedCents),
      changeAmount: fromCents(changeCents),
    });
  }

  if (totalPaidCents < totalCents) {
    return {
      success: false,
      message: `Soma dos pagamentos (R$ ${fromCents(totalPaidCents).toFixed(2)}) inferior ao total da venda (R$ ${fromCents(totalCents).toFixed(2)}).`,
      createdPurifiers: [],
      stock,
      balances,
      movements,
      sessions,
    };
  }

  // 4. Baixar automaticamente no estoque da LOJA
  const saleId = `sale-${Date.now()}`;
  const saleCode = `VD-${new Date().getFullYear()}-${String(1100 + existingSalesCount + 1)}`;
  let workingStock = [...stock];
  let workingBalances = [...balances];
  let workingMovements = [...movements];

  // Garante saldo inicial caso item ainda não tivesse registro em stockBalances
  for (const line of resolvedItems) {
    const hasAnyBalance = workingBalances.some((b) => b.stockItemId === line.stockItemId);
    if (!hasAnyBalance) {
      const sItem = workingStock.find((s) => s.id === line.stockItemId);
      if (sItem && sItem.currentStock > 0) {
        const initRes = registerStockEntry({
          stock: workingStock,
          locations,
          balances: workingBalances,
          movements: workingMovements,
          stockItemId: sItem.id,
          toLocationId: storeLoc.id,
          quantity: sItem.currentStock,
          reason: 'Sincronização inicial de saldo da loja para PDV',
          user,
        });
        if (initRes.success) {
          workingStock = initRes.stock;
          workingBalances = initRes.balances;
          workingMovements = initRes.movements;
        }
      }
    }

    const exitRes = registerStockExit({
      stock: workingStock,
      locations,
      balances: workingBalances,
      movements: workingMovements,
      stockItemId: line.stockItemId,
      fromLocationId: storeLoc.id,
      quantity: line.quantity,
      type: 'SAIDA_VENDA',
      reason: `Venda PDV ${saleCode} (${customer?.name || 'Consumidor Final'})`,
      documentRef: saleCode,
      user,
    });

    if (!exitRes.success) {
      return {
        success: false,
        message: exitRes.message,
        createdPurifiers: [],
        stock,
        balances,
        movements,
        sessions,
      };
    }

    workingStock = exitRes.stock;
    workingBalances = exitRes.balances;
    workingMovements = exitRes.movements;
  }

  // 5. Gerar SaleRecord e FinancialTransaction
  const nowIso = new Date().toISOString();
  const primaryMethod: PaymentMethod = normalizedPayments[0]?.method || 'PIX';
  const maxInstallments = Math.max(...normalizedPayments.map((p) => p.installments || 1));

  const sale: SaleRecord = {
    id: saleId,
    code: saleCode,
    customerId: customer?.id,
    customerName: customer?.name || 'Consumidor Final (Balcão)',
    customerPhone: customer?.phone,
    customerDocument: customer?.document,
    district: customer?.district || 'Matriz São Luís',
    date: nowIso.split('T')[0],
    items: resolvedItems,
    totalAmount: fromCents(totalCents),
    discount: fromCents(discountCents),
    paymentMethod: primaryMethod,
    payments: normalizedPayments,
    installments: maxInstallments,
    cashSessionId: session.id,
    changeAmount: fromCents(totalChangeCents),
    status: 'PAGO',
    sellerId: user.id,
    sellerName: user.name,
    notes: [
      notes?.trim(),
      discountApprovedBy ? `Desconto aprovado por: ${discountApprovedBy}` : '',
    ]
      .filter(Boolean)
      .join(' | '),
    createdAt: nowIso,
  };

  const hasPurifier = purifierItemsToRegister.length > 0;
  const financialTransaction: FinancialTransaction = {
    id: `fin-pdv-${Date.now()}`,
    description: `Venda PDV ${saleCode} (${normalizedPayments.map((p) => p.method).join(' + ')})`,
    type: 'RECEITA',
    amount: sale.totalAmount,
    dueDate: nowIso.split('T')[0],
    paymentDate: nowIso.split('T')[0],
    status: 'PAGO',
    category: hasPurifier ? 'VENDA_EQUIPAMENTO' : 'SERVICO_REFIL',
    paymentMethod: primaryMethod,
    customerId: customer?.id,
    customerName: sale.customerName,
    relatedOrderId: sale.id,
    documentNumber: saleCode,
    notes: `Caixa ${session.code} · Operador: ${user.name}`,
    createdAt: nowIso,
  };

  // 6. Se houver purificador vendido e cliente cadastrado, criar equipamento automaticamente com instalação a definir
  const createdPurifiers: Purifier[] = [];
  if (customer && purifierItemsToRegister.length > 0) {
    purifierItemsToRegister.forEach((purItem, idx) => {
      const parts = purItem.name.split(' ');
      const brand = parts[0] || 'Doctor Água';
      const model = parts.slice(1).join(' ') || purItem.name;
      createdPurifiers.push({
        id: `pur-sale-${Date.now()}-${idx}`,
        customerId: customer.id,
        customerName: customer.name,
        brand,
        model,
        serialNumber: `${purItem.sku}-${saleCode}-${idx + 1}`,
        installationDate: 'A definir',
        locationInProperty: 'Instalação pendente (Venda PDV)',
        voltage: '220V',
        cycleMonths: 6,
        lastReplacementDate: nowIso.split('T')[0],
        nextReplacementDate: 'A definir',
        filterStatus: 'EM_DIA',
        refillModel: purItem.compatibleModels[0] || 'Refil Original Compatível',
        observations: `Equipamento gerado automaticamente pela venda ${saleCode}. Data de instalação a definir no agendamento.`,
        replacementHistory: [],
      });
    });
  }

  // 7. Atualizar saldo esperado em dinheiro do caixa
  const nextExpectedCents = session.expectedAmountCents + cashNetCents;
  const updatedSessions = sessions.map((s) =>
    s.id === session.id
      ? {
          ...s,
          expectedAmountCents: nextExpectedCents,
          expectedAmount: fromCents(nextExpectedCents),
        }
      : s
  );

  return {
    success: true,
    message: `Venda ${saleCode} finalizada! Total R$ ${sale.totalAmount.toFixed(2)}.`,
    sale,
    financialTransaction,
    createdPurifiers,
    stock: workingStock,
    balances: workingBalances,
    movements: workingMovements,
    sessions: updatedSessions,
  };
}

export function cancelPdvSale(params: {
  sale: SaleRecord;
  cancelReason: string;
  user: Pick<User, 'id' | 'name' | 'role'>;
  hasCancelPermission: boolean;
  stock: StockItem[];
  locations: StockLocation[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  financialTransactions: FinancialTransaction[];
  sessions: CashRegisterSession[];
}): {
  success: boolean;
  message: string;
  cancelledSale?: SaleRecord;
  stock: StockItem[];
  balances: StockLocationBalance[];
  movements: StockMovementRecord[];
  financialTransactions: FinancialTransaction[];
  sessions: CashRegisterSession[];
} {
  const {
    sale,
    cancelReason,
    user,
    hasCancelPermission,
    stock,
    locations,
    balances,
    movements,
    financialTransactions,
    sessions,
  } = params;

  if (!hasCancelPermission) {
    return {
      success: false,
      message: 'Permissão negada: seu perfil não possui autorização para cancelar vendas no PDV.',
      stock,
      balances,
      movements,
      financialTransactions,
      sessions,
    };
  }

  if (sale.status === 'CANCELADO') {
    return {
      success: false,
      message: `A venda ${sale.code} já foi cancelada anteriormente.`,
      stock,
      balances,
      movements,
      financialTransactions,
      sessions,
    };
  }

  if (!cancelReason || cancelReason.trim().length < 5) {
    return {
      success: false,
      message: 'Informe uma justificativa (mínimo 5 caracteres) para cancelar a venda.',
      stock,
      balances,
      movements,
      financialTransactions,
      sessions,
    };
  }

  const storeLoc = getStoreLocation(locations);
  let workingStock = [...stock];
  let workingBalances = [...balances];
  let workingMovements = [...movements];

  // 1. Estornar estoque para a loja
  if (storeLoc) {
    for (const item of sale.items) {
      const entryRes = registerStockEntry({
        stock: workingStock,
        locations,
        balances: workingBalances,
        movements: workingMovements,
        stockItemId: item.stockItemId,
        toLocationId: storeLoc.id,
        quantity: item.quantity,
        reason: `Estorno por cancelamento da venda ${sale.code}: ${cancelReason.trim()}`,
        documentRef: `EST-${sale.code}`,
        user,
      });
      if (entryRes.success) {
        workingStock = entryRes.stock;
        workingBalances = entryRes.balances;
        workingMovements = entryRes.movements;
      }
    }
  }

  // 2. Estornar lançamento financeiro vinculado
  const updatedTransactions = financialTransactions.map((tx) => {
    if (tx.relatedOrderId === sale.id || tx.documentNumber === sale.code) {
      return {
        ...tx,
        status: 'CANCELADO' as const,
        notes: `${tx.notes || ''} | Estornado por ${user.name}: ${cancelReason.trim()}`.trim(),
      };
    }
    return tx;
  });

  // 3. Se havia dinheiro na sessão de caixa aberta, deduzir do saldo esperado
  const cashPaidCents = (sale.payments || [])
    .filter((p) => p.method === 'DINHEIRO')
    .reduce((acc, p) => acc + toCents(p.amount), 0);
  const fallbackCashCents =
    !sale.payments && sale.paymentMethod === 'DINHEIRO' ? toCents(sale.totalAmount) : 0;
  const refundCashCents = cashPaidCents || fallbackCashCents;

  const updatedSessions = sessions.map((s) => {
    if (s.id === sale.cashSessionId && s.status === 'ABERTO' && refundCashCents > 0) {
      const nextCents = Math.max(0, s.expectedAmountCents - refundCashCents);
      return {
        ...s,
        expectedAmountCents: nextCents,
        expectedAmount: fromCents(nextCents),
      };
    }
    return s;
  });

  const cancelledSale: SaleRecord = {
    ...sale,
    status: 'CANCELADO',
    cancelledByUserId: user.id,
    cancelledByUserName: user.name,
    cancelledAt: new Date().toISOString(),
    cancelReason: cancelReason.trim(),
  };

  return {
    success: true,
    message: `Venda ${sale.code} cancelada com estorno de estoque e financeiro.`,
    cancelledSale,
    stock: workingStock,
    balances: workingBalances,
    movements: workingMovements,
    financialTransactions: updatedTransactions,
    sessions: updatedSessions,
  };
}

export interface CashClosingSummary {
  session: CashRegisterSession;
  salesCount: number;
  cancelledCount: number;
  byMethod: Record<PaymentMethod, number>;
  totalGrossSales: number;
  totalSupplies: number;
  totalWithdrawals: number;
  expectedCashAmount: number;
  countedCashAmount: number;
  differenceAmount: number;
}

export function buildCashClosingSummary(
  session: CashRegisterSession,
  sales: SaleRecord[],
  countedAmount?: number
): CashClosingSummary {
  const sessionSales = sales.filter((s) => s.cashSessionId === session.id);
  const validSales = sessionSales.filter((s) => s.status !== 'CANCELADO');
  const cancelledSales = sessionSales.filter((s) => s.status === 'CANCELADO');

  const byMethod: Record<PaymentMethod, number> = {
    DINHEIRO: 0,
    PIX: 0,
    CARTAO_DEBITO: 0,
    CARTAO_CREDITO: 0,
    BOLETO: 0,
    TRANSFERENCIA: 0,
  };

  for (const s of validSales) {
    if (s.payments && s.payments.length > 0) {
      for (const p of s.payments) {
        byMethod[p.method] = Number((byMethod[p.method] + p.amount).toFixed(2));
      }
    } else {
      byMethod[s.paymentMethod] = Number((byMethod[s.paymentMethod] + s.totalAmount).toFixed(2));
    }
  }

  const totalGrossSales = Number(validSales.reduce((a, s) => a + s.totalAmount, 0).toFixed(2));
  const totalSupplies = Number(
    session.movements
      .filter((m) => m.type === 'SUPRIMENTO')
      .reduce((a, m) => a + m.amount, 0)
      .toFixed(2)
  );
  const totalWithdrawals = Number(
    session.movements
      .filter((m) => m.type === 'SANGRIA')
      .reduce((a, m) => a + m.amount, 0)
      .toFixed(2)
  );

  const expectedCashAmount = session.expectedAmount;
  const countedCashAmount = countedAmount ?? session.countedAmount ?? expectedCashAmount;
  const differenceAmount = Number((countedCashAmount - expectedCashAmount).toFixed(2));

  return {
    session,
    salesCount: validSales.length,
    cancelledCount: cancelledSales.length,
    byMethod,
    totalGrossSales,
    totalSupplies,
    totalWithdrawals,
    expectedCashAmount,
    countedCashAmount,
    differenceAmount,
  };
}

export function closeCashRegisterSession(params: {
  sessions: CashRegisterSession[];
  sessionId: string;
  countedAmount: number;
  justification?: string;
  sales: SaleRecord[];
  user: Pick<User, 'id' | 'name'>;
}): {
  success: boolean;
  message: string;
  closedSession?: CashRegisterSession;
  summary?: CashClosingSummary;
  sessions: CashRegisterSession[];
} {
  const { sessions, sessionId, countedAmount, justification, sales, user } = params;
  const session = sessions.find((s) => s.id === sessionId);
  if (!session || session.status !== 'ABERTO') {
    return {
      success: false,
      message: 'Caixa não encontrado ou já fechado.',
      sessions,
    };
  }

  if (!Number.isFinite(countedAmount) || countedAmount < 0) {
    return {
      success: false,
      message: 'Valor contado no fechamento inválido.',
      sessions,
    };
  }

  const countedCents = toCents(countedAmount);
  const diffCents = countedCents - session.expectedAmountCents;

  if (diffCents !== 0 && (!justification || justification.trim().length < 5)) {
    return {
      success: false,
      message: `Há diferença de R$ ${fromCents(diffCents).toFixed(2)} no fechamento. Informe uma justificativa obrigatória (mínimo 5 caracteres).`,
      sessions,
    };
  }

  const closedSession: CashRegisterSession = {
    ...session,
    closedByUserId: user.id,
    closedByUserName: user.name,
    closedAt: new Date().toISOString(),
    countedAmount: fromCents(countedCents),
    countedAmountCents: countedCents,
    difference: fromCents(diffCents),
    differenceCents: diffCents,
    closingJustification: justification?.trim() || 'Fechamento sem divergências.',
    status: 'FECHADO',
  };

  const summary = buildCashClosingSummary(closedSession, sales, closedSession.countedAmount);

  return {
    success: true,
    message: `Caixa ${closedSession.code} fechado com sucesso.`,
    closedSession,
    summary,
    sessions: sessions.map((s) => (s.id === session.id ? closedSession : s)),
  };
}
