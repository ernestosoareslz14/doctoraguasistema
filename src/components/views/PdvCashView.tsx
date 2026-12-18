import React, { useMemo, useState } from 'react';
import {
  CreditCard,
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  FileText,
  Lock,
  Unlock,
  ArrowDownCircle,
  ArrowUpCircle,
  XCircle,
  CheckCircle2,
  UserCheck,
  ShoppingCart,
  AlertTriangle,
  Droplets,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaymentMethod, SalePaymentEntry, SaleRecord } from '../../types';
import {
  buildCashClosingSummary,
  validateDiscountAuthorization,
} from '../../services/pdvCashService';
import {
  ensureDefaultLocations,
  getBalanceRecord,
  getStoreLocation,
} from '../../services/stockControlService';
import {
  downloadCashClosingPdf,
  downloadSaleReceiptPdf,
  printThermal80mmReceipt,
} from '../../utils/pdvReceipts';

export const PdvCashView: React.FC = () => {
  const {
    currentUser,
    hasPermission,
    stock,
    stockLocations,
    stockBalances,
    technicians,
    customers,
    sales,
    cashSessions,
    activeCashSession,
    commissionRule,
    openCashSessionAction,
    registerCashMovementAction,
    finalizePdvSaleAction,
    cancelPdvSaleAction,
    closeCashSessionAction,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'PDV' | 'VENDAS' | 'CAIXAS'>('PDV');

  // Abertura de caixa
  const [unitName, setUnitName] = useState('Matriz São Luís');
  const [openingAmount, setOpeningAmount] = useState('150.00');

  // Busca & Carrinho
  const [productQuery, setProductQuery] = useState('');
  const [cart, setCart] = useState<{ stockItemId: string; quantity: number }[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [discountReais, setDiscountReais] = useState<string>('0');
  const [managerApprover, setManagerApprover] = useState<string>('');
  const [saleNotes, setSaleNotes] = useState<string>('');

  // Pagamentos (simples ou misto)
  const [payments, setPayments] = useState<Omit<SalePaymentEntry, 'id'>[]>([
    { method: 'PIX', amount: 0, installments: 1 },
  ]);

  // Última venda concluída para emissão rápida de recibo
  const [lastCompletedSale, setLastCompletedSale] = useState<SaleRecord | null>(null);

  // Modais Sangria/Suprimento, Fechamento e Cancelamento
  const [cashMovModal, setCashMovModal] = useState<'SANGRIA' | 'SUPRIMENTO' | null>(null);
  const [cashMovAmount, setCashMovAmount] = useState('');
  const [cashMovReason, setCashMovReason] = useState('');

  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [countedCash, setCountedCash] = useState('');
  const [closingJustification, setClosingJustification] = useState('');

  const [saleToCancel, setSaleToCancel] = useState<SaleRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const locations = useMemo(
    () => ensureDefaultLocations(stockLocations, technicians),
    [stockLocations, technicians]
  );
  const storeLoc = useMemo(() => getStoreLocation(locations), [locations]);

  const canOpenCash =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'GERENTE' ||
    hasPermission('pdv_abrir_caixa', 'canCreate');
  const canCloseCash =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'GERENTE' ||
    hasPermission('pdv_fechar_caixa', 'canCreate');
  const canCancelSale =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'GERENTE' ||
    currentUser?.role === 'FINANCEIRO' ||
    hasPermission('pdv_cancelar_venda', 'canDelete') ||
    hasPermission('pdv_cancelar_venda', 'canApprove');

  const getStoreAvailable = (stockItemId: string, fallbackQty: number) => {
    if (!storeLoc) return fallbackQty;
    const hasBalances = stockBalances.some((b) => b.stockItemId === stockItemId);
    if (!hasBalances) return fallbackQty;
    return getBalanceRecord(stockBalances, stockItemId, storeLoc.id).availableQty;
  };

  const catalogItems = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return stock
      .filter((s) => !s.isDeleted)
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.sku.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [stock, productQuery]);

  const cartDetails = useMemo(() => {
    return cart
      .map((line) => {
        const item = stock.find((s) => s.id === line.stockItemId);
        if (!item) return null;
        return {
          ...line,
          item,
          subtotal: Number((item.salePrice * line.quantity).toFixed(2)),
        };
      })
      .filter(Boolean) as { stockItemId: string; quantity: number; item: (typeof stock)[0]; subtotal: number }[];
  }, [cart, stock]);

  const subtotal = Number(cartDetails.reduce((a, c) => a + c.subtotal, 0).toFixed(2));
  const discountNum = Math.max(0, parseFloat(discountReais) || 0);
  const total = Number(Math.max(0, subtotal - discountNum).toFixed(2));

  const discountValidation = validateDiscountAuthorization({
    subtotal,
    discountAmount: discountNum,
    userRole: currentUser?.role,
    sellerMaxPercent: commissionRule.maxSellerDiscountPercent,
    managerApprovedBy: managerApprover,
  });

  const totalPayments = Number(
    payments.reduce((a, p) => a + (Number(p.amount) || 0), 0).toFixed(2)
  );

  const cashChangePreview = useMemo(() => {
    return Number(
      payments
        .filter((p) => p.method === 'DINHEIRO')
        .reduce((acc, p) => {
          const rec = Number(p.receivedAmount ?? p.amount ?? 0);
          const amt = Number(p.amount ?? 0);
          return acc + Math.max(0, rec - amt);
        }, 0)
        .toFixed(2)
    );
  }, [payments]);

  const addToCart = (stockItemId: string) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.stockItemId === stockItemId);
      if (existing) {
        return prev.map((c) =>
          c.stockItemId === stockItemId ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { stockItemId, quantity: 1 }];
    });
  };

  const updateCartQty = (stockItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.stockItemId === stockItemId ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const syncRemainingToFirstPayment = () => {
    if (payments.length === 1) {
      setPayments([{ ...payments[0], amount: total }]);
    } else {
      const othersSum = payments
        .slice(0, -1)
        .reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
      const remaining = Number(Math.max(0, total - othersSum).toFixed(2));
      setPayments((prev) =>
        prev.map((p, idx) => (idx === prev.length - 1 ? { ...p, amount: remaining } : p))
      );
    }
  };

  const handleOpenCash = (e: React.FormEvent) => {
    e.preventDefault();
    openCashSessionAction({
      unitName,
      openingAmount: parseFloat(openingAmount) || 0,
    });
  };

  const handleFinalizeSale = (e: React.FormEvent) => {
    e.preventDefault();
    const customer = customers.find((c) => c.id === selectedCustomerId) || null;
    const effectivePayments =
      payments.length === 1 && (Number(payments[0].amount) || 0) === 0 && total > 0
        ? [{ ...payments[0], amount: total }]
        : payments;

    const res = finalizePdvSaleAction({
      cart,
      discountAmount: discountNum,
      payments: effectivePayments,
      customer,
      notes: saleNotes,
      discountApprovedBy: discountValidation.requiresApproval ? managerApprover : undefined,
    });

    if (res.success && res.sale) {
      setLastCompletedSale(res.sale);
      setCart([]);
      setDiscountReais('0');
      setManagerApprover('');
      setSaleNotes('');
      setPayments([{ method: 'PIX', amount: 0, installments: 1 }]);
    }
  };

  const handleCashMovementSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashMovModal) return;
    const res = registerCashMovementAction({
      type: cashMovModal,
      amount: parseFloat(cashMovAmount) || 0,
      reason: cashMovReason,
    });
    if (res.success) {
      setCashMovModal(null);
      setCashMovAmount('');
      setCashMovReason('');
    }
  };

  const handleCloseCashSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = closeCashSessionAction({
      countedAmount: parseFloat(countedCash) || 0,
      justification: closingJustification,
    });
    if (res.success && res.summary) {
      downloadCashClosingPdf(res.summary);
      setCloseModalOpen(false);
      setCountedCash('');
      setClosingJustification('');
    }
  };

  const handleCancelSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleToCancel) return;
    const res = cancelPdvSaleAction(saleToCancel.id, cancelReason);
    if (res.success) {
      setSaleToCancel(null);
      setCancelReason('');
    }
  };

  const closingPreview = activeCashSession
    ? buildCashClosingSummary(activeCashSession, sales, parseFloat(countedCash) || activeCashSession.expectedAmount)
    : null;

  return (
    <div className="space-y-5">
      {/* Header PDV / Caixa */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#006282]">
            <CreditCard className="w-4 h-4" />
            <span>Frente de Caixa & Balcão · Doctor Água 360</span>
          </div>
          <h1 className="da-title-main mt-1">PDV / Controle de Caixa</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Abertura/fechamento de caixa, pagamento misto, troco, cupom 80mm/PDF, baixa na loja e cadastro automático de purificadores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeCashSession ? (
            <>
              <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                <Unlock className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  <strong>{activeCashSession.code}</strong> · {activeCashSession.unitName} · Esperado:{' '}
                  <strong className="da-tabular">R$ {activeCashSession.expectedAmount.toFixed(2)}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCashMovModal('SUPRIMENTO')}
                className="px-3 py-1.5 text-xs font-semibold bg-[#E6F4F8] text-[#006282] border border-[#B3DCE8] rounded-lg hover:bg-cyan-100 flex items-center gap-1"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                Suprimento
              </button>
              <button
                type="button"
                onClick={() => setCashMovModal('SANGRIA')}
                className="px-3 py-1.5 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-lg hover:bg-amber-100 flex items-center gap-1"
              >
                <ArrowDownCircle className="w-3.5 h-3.5" />
                Sangria
              </button>
              {canCloseCash && (
                <button
                  type="button"
                  onClick={() => {
                    setCountedCash(activeCashSession.expectedAmount.toFixed(2));
                    setCloseModalOpen(true);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-700 flex items-center gap-1"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Fechar Caixa
                </button>
              )}
            </>
          ) : (
            <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Caixa Fechado — Abra um turno para vender
            </span>
          )}
        </div>
      </div>

      {/* Navegação por Abas */}
      <div className="flex items-center gap-2 p-1 bg-slate-200/80 rounded-lg w-fit">
        {(
          [
            { id: 'PDV', label: 'Caixa / Balcão (PDV)' },
            { id: 'VENDAS', label: `Vendas & Cancelamentos (${sales.length})` },
            { id: 'CAIXAS', label: `Sessões de Caixa (${cashSessions.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              activeTab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Banner última venda concluída com botões de impressão */}
      {lastCompletedSale && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <div className="font-bold text-emerald-950">
                Venda {lastCompletedSale.code} registrada com sucesso! (R$ {lastCompletedSale.totalAmount.toFixed(2)})
              </div>
              <div className="text-emerald-800">
                Estoque da loja atualizado e lançamento gravado no Financeiro.
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => printThermal80mmReceipt(lastCompletedSale)}
              className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-900 rounded-lg font-semibold flex items-center gap-1.5 hover:bg-emerald-100"
            >
              <Printer className="w-3.5 h-3.5" />
              Cupom 80mm
            </button>
            <button
              type="button"
              onClick={() => downloadSaleReceiptPdf(lastCompletedSale)}
              className="px-3 py-1.5 bg-[#006282] text-white rounded-lg font-semibold flex items-center gap-1.5 hover:bg-[#004d66]"
            >
              <FileText className="w-3.5 h-3.5" />
              Comprovante PDF
            </button>
          </div>
        </div>
      )}

      {activeTab === 'PDV' && (
        <>
          {!activeCashSession ? (
            <div className="bg-white rounded-lg border border-[#DDE3EA] p-6 max-w-lg shadow-xs space-y-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Unlock className="w-4 h-4 text-[#006282]" />
                Abertura de Caixa
              </h2>
              {!canOpenCash ? (
                <p className="text-xs text-rose-700">
                  Seu perfil ({currentUser?.role}) não possui permissão para abrir o caixa (`pdv_abrir_caixa`).
                </p>
              ) : (
                <form onSubmit={handleOpenCash} className="space-y-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-[#DDE3EA] text-slate-600">
                    Operador: <strong>{currentUser?.name}</strong> · Data/Hora:{' '}
                    <strong>{new Date().toLocaleString('pt-BR')}</strong>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Unidade *</label>
                    <input
                      type="text"
                      required
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Valor Inicial / Troco (R$) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={openingAmount}
                      onChange={(e) => setOpeningAmount(e.target.value)}
                      className="w-full p-2.5 border border-slate-300 rounded-lg da-tabular font-bold"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#006282] hover:bg-[#004d66] text-white font-bold rounded-lg"
                  >
                    Abrir Caixa e Iniciar Vendas
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Coluna Esquerda: Busca Rápida de Produtos */}
              <div className="lg:col-span-7 bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-4">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Buscar produto por nome ou código SKU (ex: REF-IBBL-C3)..."
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {catalogItems.map((item) => {
                    const avail = getStoreAvailable(item.id, item.currentStock);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={avail <= 0}
                        onClick={() => addToCart(item.id)}
                        className={`text-left p-3 rounded-lg border transition-all flex flex-col justify-between gap-2 ${
                          avail > 0
                            ? 'border-[#DDE3EA] hover:border-[#006282] hover:bg-[#E6F4F8]/30 cursor-pointer'
                            : 'border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#E6F4F8] text-[#006282] da-tabular">
                              {item.sku}
                            </span>
                            <span className={`text-[10px] font-semibold da-tabular ${avail <= item.minStockAlert ? 'text-amber-700' : 'text-slate-500'}`}>
                              Loja: {avail} un.
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 mt-1.5 line-clamp-2">
                            {item.name}
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                          <span className="text-[10px] text-slate-500">{item.category}</span>
                          <span className="text-sm font-bold text-[#006282] da-tabular">
                            R$ {item.salePrice.toFixed(2)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Coluna Direita: Carrinho, Cliente, Desconto e Pagamento */}
              <form
                onSubmit={handleFinalizeSale}
                className="lg:col-span-5 bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-4 text-xs"
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="font-bold text-slate-900 flex items-center gap-1.5 text-sm">
                    <ShoppingCart className="w-4 h-4 text-[#006282]" />
                    Carrinho do Balcão ({cartDetails.length})
                  </span>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-[11px] text-rose-600 hover:underline"
                    >
                      Limpar
                    </button>
                  )}
                </div>

                {/* Cliente opcional */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Cliente (Opcional — Consumidor Final ou Cadastrado)
                  </label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => setSelectedCustomerId(e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Consumidor Final (Balcão)</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.document})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Itens do Carrinho */}
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg p-2">
                  {cartDetails.length === 0 ? (
                    <p className="py-6 text-center text-slate-400">
                      Clique nos produtos ao lado para adicionar ao carrinho.
                    </p>
                  ) : (
                    cartDetails.map((line) => (
                      <div key={line.stockItemId} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{line.item.name}</div>
                          <div className="text-[10px] text-slate-500 da-tabular flex items-center gap-1">
                            <span>R$ {line.item.salePrice.toFixed(2)} un.</span>
                            {line.item.category === 'PURIFICADOR' && (
                              <span className="text-[#006282] font-semibold inline-flex items-center gap-0.5">
                                <Droplets className="w-2.5 h-2.5" /> Gera equipamento
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.stockItemId, -1)}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-bold da-tabular">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.stockItemId, 1)}
                            className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <span className="w-16 text-right font-bold da-tabular">
                            R$ {line.subtotal.toFixed(2)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) => prev.filter((c) => c.stockItemId !== line.stockItemId))
                            }
                            className="p-1 text-rose-500 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Desconto com limite e aprovação */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Desconto (R$) · Limite {discountValidation.limitPercent}%
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={discountReais}
                      onChange={(e) => setDiscountReais(e.target.value)}
                      className="w-full p-2 border border-slate-300 rounded-lg da-tabular"
                    />
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2 border border-[#DDE3EA] flex flex-col justify-center text-right">
                    <span className="text-[10px] text-slate-500">Total a Pagar</span>
                    <span className="text-lg font-bold text-[#006282] da-tabular">
                      R$ {total.toFixed(2)}
                    </span>
                  </div>
                </div>

                {discountValidation.requiresApproval && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5">
                    <div className="text-[11px] font-semibold text-amber-900 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      Desconto de {discountValidation.discountPercent}% exige aprovação superior
                    </div>
                    <input
                      type="text"
                      placeholder="Nome/Matrícula do Gerente ou Administrador autorizador"
                      value={managerApprover}
                      onChange={(e) => setManagerApprover(e.target.value)}
                      className="w-full p-2 bg-white border border-amber-300 rounded-lg text-xs"
                    />
                  </div>
                )}

                {/* Formas de Pagamento (Simples ou Misto) */}
                <div className="space-y-2 border-t border-slate-100 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Pagamentos (Simples ou Misto)</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={syncRemainingToFirstPayment}
                        className="text-[11px] text-[#006282] font-semibold hover:underline"
                      >
                        Preencher Total
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPayments((prev) => [
                            ...prev,
                            { method: 'DINHEIRO', amount: Math.max(0, total - totalPayments), installments: 1 },
                          ])
                        }
                        className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 rounded text-[11px] font-semibold"
                      >
                        + Forma
                      </button>
                    </div>
                  </div>

                  {payments.map((pay, idx) => (
                    <div key={idx} className="p-2 rounded-lg bg-slate-50 border border-[#DDE3EA] space-y-2">
                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <select
                          value={pay.method}
                          onChange={(e) => {
                            const method = e.target.value as PaymentMethod;
                            setPayments((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, method } : p))
                            );
                          }}
                          className="col-span-5 p-1.5 bg-white border border-slate-300 rounded-lg text-[11px]"
                        >
                          <option value="PIX">PIX</option>
                          <option value="DINHEIRO">Dinheiro</option>
                          <option value="CARTAO_DEBITO">Cartão Débito</option>
                          <option value="CARTAO_CREDITO">Cartão Crédito</option>
                        </select>

                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Valor"
                          value={pay.amount || ''}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setPayments((prev) =>
                              prev.map((p, i) => (i === idx ? { ...p, amount: val } : p))
                            );
                          }}
                          className="col-span-4 p-1.5 bg-white border border-slate-300 rounded-lg da-tabular font-semibold"
                        />

                        {pay.method === 'CARTAO_CREDITO' ? (
                          <select
                            value={pay.installments || 1}
                            onChange={(e) => {
                              const installments = Number(e.target.value);
                              setPayments((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, installments } : p))
                              );
                            }}
                            className="col-span-2 p-1.5 bg-white border border-slate-300 rounded-lg text-[11px]"
                          >
                            {[1, 2, 3, 4, 5, 6, 10, 12].map((n) => (
                              <option key={n} value={n}>{n}x</option>
                            ))}
                          </select>
                        ) : (
                          <div className="col-span-2" />
                        )}

                        {payments.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setPayments((prev) => prev.filter((_, i) => i !== idx))}
                            className="col-span-1 text-rose-500 hover:text-rose-700 flex justify-center"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {pay.method === 'DINHEIRO' && (
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span>Recebido em espécie (R$):</span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder={String(pay.amount || total)}
                            value={pay.receivedAmount ?? ''}
                            onChange={(e) => {
                              const rec = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              setPayments((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, receivedAmount: rec } : p))
                              );
                            }}
                            className="w-28 p-1 bg-white border border-slate-300 rounded text-right da-tabular"
                          />
                        </div>
                      )}
                    </div>
                  ))}

                  {cashChangePreview > 0 && (
                    <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold flex justify-between">
                      <span>Troco a Devolver:</span>
                      <span className="da-tabular">R$ {cashChangePreview.toFixed(2)}</span>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  placeholder="Observações da venda (opcional)"
                  value={saleNotes}
                  onChange={(e) => setSaleNotes(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                />

                <button
                  type="submit"
                  disabled={cartDetails.length === 0}
                  className="w-full py-3 bg-[#006282] hover:bg-[#004d66] disabled:bg-slate-300 text-white font-bold rounded-lg shadow-xs transition-colors"
                >
                  Finalizar Venda & Emitir Comprovante
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {activeTab === 'VENDAS' && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-[#DDE3EA] text-[10px] uppercase text-slate-500 font-bold">
                  <th className="py-3 px-4">Código / Data</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Itens</th>
                  <th className="py-3 px-4">Pagamento</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Nenhuma venda registrada ainda.
                    </td>
                  </tr>
                ) : (
                  sales.map((s) => (
                    <tr key={s.id} className={s.status === 'CANCELADO' ? 'bg-rose-50/40 opacity-80' : 'hover:bg-slate-50/70'}>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 da-tabular">{s.code}</div>
                        <div className="text-[10px] text-slate-500 da-tabular">
                          {new Date(s.createdAt).toLocaleString('pt-BR')}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">{s.customerName}</td>
                      <td className="py-3 px-4 text-[11px] text-slate-600">
                        {s.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-600">
                        {s.payments && s.payments.length > 0
                          ? s.payments.map((p) => `${p.method} (R$ ${p.amount.toFixed(2)})`).join(' + ')
                          : s.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-right font-bold da-tabular text-slate-900">
                        R$ {s.totalAmount.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.status === 'CANCELADO'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => printThermal80mmReceipt(s)}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                            title="Imprimir Cupom 80mm"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadSaleReceiptPdf(s)}
                            className="p-1.5 text-[#006282] hover:bg-[#E6F4F8] rounded-lg"
                            title="Baixar Comprovante PDF"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          {canCancelSale && s.status !== 'CANCELADO' && (
                            <button
                              type="button"
                              onClick={() => setSaleToCancel(s)}
                              className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                              title="Cancelar venda com estorno"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'CAIXAS' && (
        <div className="space-y-3">
          {cashSessions.length === 0 ? (
            <div className="bg-white rounded-lg border border-[#DDE3EA] p-8 text-center text-xs text-slate-400">
              Nenhuma sessão de caixa registrada ainda.
            </div>
          ) : (
            cashSessions.map((sess) => {
              const summary = buildCashClosingSummary(sess, sales);
              return (
                <div key={sess.id} className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-900 da-tabular text-sm">{sess.code}</span>
                      <span className="ml-2 text-slate-500">· {sess.unitName} · Aberto por {sess.openedByUserName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sess.status === 'ABERTO' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-800'}`}>
                        {sess.status}
                      </span>
                      {sess.status === 'FECHADO' && (
                        <button
                          type="button"
                          onClick={() => downloadCashClosingPdf(summary)}
                          className="px-2.5 py-1 bg-[#006282] text-white rounded-lg text-[11px] font-semibold flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3" />
                          PDF Fechamento
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 da-tabular">
                    <div>Troco Inicial: <strong>R$ {sess.openingAmount.toFixed(2)}</strong></div>
                    <div>Esperado (Dinheiro): <strong>R$ {sess.expectedAmount.toFixed(2)}</strong></div>
                    <div>Vendas Turno: <strong>R$ {summary.totalGrossSales.toFixed(2)}</strong></div>
                    <div>Diferença: <strong className={sess.difference && sess.difference !== 0 ? 'text-rose-600' : 'text-emerald-700'}>R$ {(sess.difference || 0).toFixed(2)}</strong></div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Modal Sangria / Suprimento */}
      {cashMovModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <form onSubmit={handleCashMovementSubmit} className="bg-white rounded-lg border border-[#DDE3EA] p-5 w-full max-w-md space-y-3 text-xs shadow-lg">
            <h3 className="text-sm font-bold text-slate-900">
              {cashMovModal === 'SANGRIA' ? 'Registrar Sangria de Caixa' : 'Registrar Suprimento de Caixa'}
            </h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Valor (R$) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={cashMovAmount}
                onChange={(e) => setCashMovAmount(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg da-tabular font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Motivo *</label>
              <input
                type="text"
                required
                value={cashMovReason}
                onChange={(e) => setCashMovReason(e.target.value)}
                placeholder="Ex: Troco adicional ou retirada para depósito"
                className="w-full p-2.5 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCashMovModal(null)} className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#006282] text-white font-semibold">
                Confirmar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Fechamento de Caixa */}
      {closeModalOpen && closingPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <form onSubmit={handleCloseCashSubmit} className="bg-white rounded-lg border border-[#DDE3EA] p-5 w-full max-w-lg space-y-3 text-xs shadow-lg">
            <h3 className="text-sm font-bold text-slate-900">
              Fechamento de Caixa — {closingPreview.session.code}
            </h3>
            <div className="p-3 rounded-lg bg-slate-50 border border-[#DDE3EA] space-y-1 da-tabular">
              {Object.entries(closingPreview.byMethod).map(([m, v]) => (
                <div key={m} className="flex justify-between">
                  <span>{m}:</span>
                  <strong>R$ {v.toFixed(2)}</strong>
                </div>
              ))}
              <div className="border-t border-[#DDE3EA] pt-1 mt-1 flex justify-between font-bold text-[#006282]">
                <span>Saldo Esperado em Dinheiro:</span>
                <span>R$ {closingPreview.expectedCashAmount.toFixed(2)}</span>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Valor Contado em Caixa (R$) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg da-tabular font-bold"
              />
            </div>
            <div className={`p-2 rounded-lg font-bold da-tabular flex justify-between ${closingPreview.differenceAmount !== 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-800'}`}>
              <span>Diferença Apurada:</span>
              <span>R$ {closingPreview.differenceAmount.toFixed(2)}</span>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Justificativa {closingPreview.differenceAmount !== 0 ? '(Obrigatória) *' : '(Opcional)'}
              </label>
              <textarea
                rows={2}
                required={closingPreview.differenceAmount !== 0}
                value={closingJustification}
                onChange={(e) => setClosingJustification(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCloseModalOpen(false)} className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">
                Confirmar Fechamento & Gerar PDF
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Cancelamento de Venda */}
      {saleToCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <form onSubmit={handleCancelSaleSubmit} className="bg-white rounded-lg border border-[#DDE3EA] p-5 w-full max-w-md space-y-3 text-xs shadow-lg">
            <h3 className="text-sm font-bold text-rose-700">
              Cancelar Venda {saleToCancel.code} (Estorno Completo)
            </h3>
            <p className="text-slate-600">
              Esta ação devolverá os itens ao estoque da loja, cancelará o lançamento financeiro e registrará na auditoria.
            </p>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Motivo do Cancelamento *</label>
              <textarea
                rows={2}
                required
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Informe o motivo do cancelamento..."
                className="w-full p-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setSaleToCancel(null)} className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                Voltar
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">
                Confirmar Cancelamento
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
