import React, { useState, useMemo } from 'react';
import { 
  ShoppingBag, 
  DollarSign, 
  Plus, 
  RotateCw, 
  CheckCircle2, 
  Clock, 
  Package, 
  CreditCard, 
  FileText, 
  TrendingUp, 
  ChevronRight,
  Filter,
  Search,
  Check,
  X,
  Send,
  Wrench,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SaleItem, PaymentMethod, CommercialQuote } from '../../types';

export const CommercialHubView: React.FC = () => {
  const { 
    sales, 
    addSale, 
    quotes, 
    addQuote, 
    updateQuoteStatus, 
    convertQuoteToOrder, 
    stock, 
    customers, 
    showToast,
    hasPermission 
  } = useApp();

  const [activeTab, setActiveTab] = useState<'VENDAS' | 'ORCAMENTOS'>('VENDAS');
  const [searchTerm, setSearchTerm] = useState('');
  const [isPDVModalOpen, setIsPDVModalOpen] = useState(false);
  const [isNewQuoteModalOpen, setIsNewQuoteModalOpen] = useState(false);

  // PDV Form State
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerNameInput, setCustomerNameInput] = useState('');
  const [cartItems, setCartItems] = useState<{ stockItemId: string; quantity: number }[]>([]);
  const [pdvPaymentMethod, setPdvPaymentMethod] = useState<PaymentMethod>('PIX');
  const [pdvDiscount, setPdvDiscount] = useState<string>('0');
  const [pdvNotes, setPdvNotes] = useState('');

  // Quote Form State
  const [quoteData, setQuoteData] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    type: 'LOCACAO_MENSAL' as 'LOCACAO_MENSAL' | 'VENDA_DIRETA',
    purifierModel: 'Soft Star Refrigerado',
    brand: 'Everest Soft',
    monthlyRentalValue: '120.00',
    equipmentValue: '1890.00',
    installationFee: '0.00',
    validUntil: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
    notes: '',
  });

  const canCreate = hasPermission('vendas', 'canCreate');
  const canEdit = hasPermission('vendas', 'canEdit');

  // KPI Calculations
  const metrics = useMemo(() => {
    const totalSalesRevenue = sales.reduce((acc, curr) => acc + curr.totalAmount, 0);
    const activeQuotes = quotes.filter(q => q.status === 'ENVIADO');
    const potentialQuotesRevenue = activeQuotes.reduce((acc, curr) => acc + (curr.totalValue || curr.totalAmount || 0), 0);
    const totalItemsInStock = stock.filter(s => !s.isDeleted).reduce((acc, curr) => acc + curr.currentStock, 0);

    return {
      totalSalesRevenue,
      salesCount: sales.length,
      activeQuotesCount: activeQuotes.length,
      potentialQuotesRevenue,
      totalItemsInStock,
    };
  }, [sales, quotes, stock]);

  // PDV Cart Calculations
  const cartSummary = useMemo(() => {
    let subtotal = 0;
    const resolvedItems: SaleItem[] = [];

    cartItems.forEach(cartItem => {
      const stockItem = stock.find(s => s.id === cartItem.stockItemId);
      if (stockItem) {
        const itemTotal = stockItem.salePrice * cartItem.quantity;
        subtotal += itemTotal;
        resolvedItems.push({
          stockItemId: stockItem.id,
          sku: stockItem.sku,
          name: stockItem.name,
          quantity: cartItem.quantity,
          unitPrice: stockItem.salePrice,
          totalPrice: itemTotal,
        });
      }
    });

    const discountVal = parseFloat(pdvDiscount) || 0;
    const finalTotal = Math.max(0, subtotal - discountVal);

    return { subtotal, discountVal, finalTotal, resolvedItems };
  }, [cartItems, stock, pdvDiscount]);

  // Handle PDV Checkout
  const handlePDVCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) {
      showToast('Adicione pelo menos um item ao carrinho do PDV.', 'alert');
      return;
    }

    const customerName = selectedCustomerId 
      ? (customers.find(c => c.id === selectedCustomerId)?.name || 'Cliente Cadastrado') 
      : (customerNameInput.trim() || 'Cliente Balcão Matriz');

    // Check stock quantities
    for (const item of cartItems) {
      const stockItem = stock.find(s => s.id === item.stockItemId);
      if (!stockItem || stockItem.currentStock < item.quantity) {
        showToast(`Estoque insuficiente para "${stockItem?.name || 'Item'}". Disponível: ${stockItem?.currentStock || 0}`, 'alert');
        return;
      }
    }

    addSale({
      customerId: selectedCustomerId || undefined,
      customerName,
      items: cartSummary.resolvedItems,
      totalAmount: cartSummary.finalTotal,
      discount: cartSummary.discountVal,
      paymentMethod: pdvPaymentMethod,
      status: 'CONCLUIDA',
      notes: pdvNotes,
    });

    setIsPDVModalOpen(false);
    setCartItems([]);
    setCustomerNameInput('');
    setSelectedCustomerId('');
    setPdvDiscount('0');
    setPdvNotes('');
  };

  // Handle Quote Submit
  const handleCreateQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteData.customerName.trim()) {
      showToast('Informe o nome do cliente para o orçamento.', 'alert');
      return;
    }

    const isLocacao = quoteData.type === 'LOCACAO_MENSAL';
    const totalVal = isLocacao 
      ? (parseFloat(quoteData.monthlyRentalValue) || 120) * 12 + (parseFloat(quoteData.installationFee) || 0)
      : (parseFloat(quoteData.equipmentValue) || 1890) + (parseFloat(quoteData.installationFee) || 0);

    addQuote({
      customerName: quoteData.customerName,
      customerPhone: quoteData.customerPhone || '(98) 99999-0000',
      customerEmail: quoteData.customerEmail,
      type: quoteData.type,
      purifierModel: quoteData.purifierModel,
      brand: quoteData.brand,
      monthlyRentalValue: isLocacao ? parseFloat(quoteData.monthlyRentalValue) : undefined,
      equipmentValue: !isLocacao ? parseFloat(quoteData.equipmentValue) : undefined,
      installationFee: parseFloat(quoteData.installationFee) || 0,
      totalValue: totalVal,
      status: 'ENVIADO',
      validUntil: quoteData.validUntil,
      notes: quoteData.notes,
    });

    setIsNewQuoteModalOpen(false);
    setQuoteData({
      customerName: '',
      customerPhone: '',
      customerEmail: '',
      type: 'LOCACAO_MENSAL',
      purifierModel: 'Soft Star Refrigerado',
      brand: 'Everest Soft',
      monthlyRentalValue: '120.00',
      equipmentValue: '1890.00',
      installationFee: '0.00',
      validUntil: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      notes: '',
    });
  };

  // Filtered Sales
  const filteredSales = useMemo(() => {
    return sales.filter(s => {
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const matchCode = s.code.toLowerCase().includes(term);
      const matchClient = s.customerName.toLowerCase().includes(term);
      const matchItem = s.items.some(i => i.name.toLowerCase().includes(term));
      return matchCode || matchClient || matchItem;
    });
  }, [sales, searchTerm]);

  // Filtered Quotes
  const filteredQuotes = useMemo(() => {
    return quotes.filter(q => {
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const matchCode = q.code.toLowerCase().includes(term);
      const matchClient = q.customerName.toLowerCase().includes(term);
      const matchModel = q.purifierModel.toLowerCase().includes(term);
      return matchCode || matchClient || matchModel;
    });
  }, [quotes, searchTerm]);

  return (
    <div className="space-y-6">
      {/* 1. Header do Módulo Comercial */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
            <span className="text-xs font-mono font-bold text-slate-500 uppercase">Frente de Caixa (PDV) & Propostas</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Gestão Comercial 360
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Vendas no balcão da matriz, baixa automática de estoque, orçamentos corporativos e conversão em OS
          </p>
        </div>

        {/* Grupo de Ações Primárias */}
        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <>
              <button
                onClick={() => {
                  setCartItems([]);
                  setIsPDVModalOpen(true);
                }}
                className="px-3.5 py-2 text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-700 rounded-xl transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Nova Venda (PDV)</span>
              </button>

              <button
                onClick={() => setIsNewQuoteModalOpen(true)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-600" />
                <span>Novo Orçamento</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. Strip de 4 KPIs Comerciais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Vendas Realizadas */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-slate-500 block truncate">Total Faturado PDV</span>
            <div className="text-xl font-bold font-mono text-slate-900 truncate">
              R$ {metrics.totalSalesRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </div>
            <span className="text-[10px] font-semibold text-emerald-600">
              {metrics.salesCount} vendas realizadas
            </span>
          </div>
        </div>

        {/* Orçamentos em Aberto */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-slate-500 block truncate">Propostas Enviadas</span>
            <div className="text-xl font-bold font-mono text-slate-900 truncate">
              {metrics.activeQuotesCount} orçamentos
            </div>
            <span className="text-[10px] text-slate-400">
              R$ {metrics.potentialQuotesRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em negociação
            </span>
          </div>
        </div>

        {/* Estoque Disponível */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-slate-500 block truncate">Itens em Depósito</span>
            <div className="text-xl font-bold font-mono text-slate-900 truncate">
              {metrics.totalItemsInStock} unidades
            </div>
            <span className="text-[10px] text-slate-400">Depósito Matriz São Luís</span>
          </div>
        </div>

        {/* Ticket Médio */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-slate-500 block truncate">Ticket Médio</span>
            <div className="text-xl font-bold font-mono text-slate-900 truncate">
              R$ {metrics.salesCount > 0 ? (metrics.totalSalesRevenue / metrics.salesCount).toFixed(2).replace('.', ',') : '0,00'}
            </div>
            <span className="text-[10px] text-slate-400">por atendimento no balcão</span>
          </div>
        </div>
      </div>

      {/* 3. Navegação por Abas: Vendas (PDV) vs Orçamentos */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {/* Barra de Abas e Busca */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold self-start">
            <button
              onClick={() => setActiveTab('VENDAS')}
              className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${
                activeTab === 'VENDAS' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Vendas PDV Balcão ({sales.length})
            </button>
            <button
              onClick={() => setActiveTab('ORCAMENTOS')}
              className={`px-4 py-2 rounded-lg transition-all cursor-pointer ${
                activeTab === 'ORCAMENTOS' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Orçamentos & Propostas ({quotes.length})
            </button>
          </div>

          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filtrar por código, cliente ou item..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
            />
          </div>
        </div>

        {/* Conteúdo Aba VENDAS */}
        {activeTab === 'VENDAS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-medium">
                  <th className="py-3 px-4">Código / Data</th>
                  <th className="py-3 px-4">Cliente</th>
                  <th className="py-3 px-4">Itens Vendidos</th>
                  <th className="py-3 px-4">Forma Pagamento</th>
                  <th className="py-3 px-4 text-right">Total (R$)</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.length > 0 ? (
                  filteredSales.map(sale => (
                    <tr key={sale.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-slate-900">{sale.code}</div>
                        <span className="text-[10px] text-slate-400 font-mono">{sale.date}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{sale.customerName}</div>
                        <span className="text-[10px] text-slate-400">Vendedor: {sale.sellerName}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-0.5">
                          {sale.items.map((it, idx) => (
                            <div key={idx} className="text-slate-700 text-[11px] flex items-center gap-1.5">
                              <span className="font-mono font-bold text-cyan-800">{it.quantity}x</span>
                              <span>{it.name}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-[10px]">
                          {sale.paymentMethod}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-sm text-emerald-700">
                        R$ {sale.totalAmount.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          {sale.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                      Nenhuma venda localizada no sistema.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Conteúdo Aba ORCAMENTOS */}
        {activeTab === 'ORCAMENTOS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-medium">
                  <th className="py-3 px-4">Orçamento / Válido Até</th>
                  <th className="py-3 px-4">Cliente / Contato</th>
                  <th className="py-3 px-4">Modelo do Purificador</th>
                  <th className="py-3 px-4">Modalidade</th>
                  <th className="py-3 px-4 text-right">Valor Proposta</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQuotes.length > 0 ? (
                  filteredQuotes.map(quote => (
                    <tr key={quote.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-bold text-slate-900">{quote.code}</div>
                        <span className="text-[10px] text-slate-400 font-mono">Val: {quote.validUntil}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{quote.customerName}</div>
                        <span className="text-[10px] text-slate-400 font-mono">{quote.customerPhone}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{quote.purifierModel}</div>
                        <span className="text-[10px] text-cyan-700 font-semibold">{quote.brand}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                          quote.type === 'LOCACAO_MENSAL' ? 'bg-blue-50 text-blue-700' : 'bg-purple-50 text-purple-700'
                        }`}>
                          {quote.type === 'LOCACAO_MENSAL' ? 'Locação Mensal' : 'Venda Direta'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-sm text-slate-900">
                        {quote.type === 'LOCACAO_MENSAL' ? (
                          <>
                            <span>R$ {quote.monthlyRentalValue?.toFixed(2)}/mês</span>
                            <div className="text-[10px] text-slate-400">Total Anual: R$ {(quote.totalValue || quote.totalAmount || 0).toFixed(2)}</div>
                          </>
                        ) : (
                          <span>R$ {(quote.totalValue || quote.totalAmount || 0).toFixed(2)}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          quote.status === 'APROVADO' 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : quote.status === 'RECUSADO' || quote.status === 'REJEITADO'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {quote.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {quote.status === 'ENVIADO' && canEdit ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => convertQuoteToOrder(quote.id)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer shadow-2xs"
                              title="Aprovar e gerar Ordem de Serviço de Instalação"
                            >
                              <Wrench className="w-3 h-3" />
                              <span>Aprovar & Gerar OS</span>
                            </button>
                            <button
                              onClick={() => updateQuoteStatus(quote.id, 'REJEITADO')}
                              className="px-2 py-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg text-[10px] cursor-pointer"
                              title="Marcar como Recusado"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-mono">Processado</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                      Nenhum orçamento encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Nova Venda (PDV Balcão) */}
      {isPDVModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-50 text-cyan-700 flex items-center justify-center font-bold">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Frente de Caixa (PDV Balcão)</h3>
                  <p className="text-[11px] text-slate-400">Baixa automática de estoque e lançamento financeiro</p>
                </div>
              </div>
              <button onClick={() => setIsPDVModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePDVCheckout} className="space-y-4 text-xs">
              {/* Cliente */}
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Cliente</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => {
                      setSelectedCustomerId(e.target.value);
                      if (e.target.value) setCustomerNameInput('');
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none bg-slate-50"
                  >
                    <option value="">Selecionar cliente cadastrado...</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.district})</option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={customerNameInput}
                    disabled={!!selectedCustomerId}
                    onChange={(e) => setCustomerNameInput(e.target.value)}
                    placeholder="Ou digite o nome (Cliente Balcão)"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none disabled:bg-slate-100"
                  />
                </div>
              </div>

              {/* Seletor de Itens do Estoque */}
              <div className="space-y-2 p-3 bg-slate-50 rounded-2xl border border-slate-200/80">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">Adicionar Produtos do Estoque</span>
                  <span className="text-[11px] text-slate-500">Apenas itens disponíveis</span>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {stock.filter(s => !s.isDeleted && s.currentStock > 0).map(item => {
                    const inCart = cartItems.find(c => c.stockItemId === item.id);
                    const qty = inCart ? inCart.quantity : 0;

                    return (
                      <div key={item.id} className="p-2.5 bg-white rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{item.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            SKU: {item.sku} · Disp: <strong className="text-cyan-700">{item.currentStock}</strong> un · R$ {item.salePrice.toFixed(2)}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {qty > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setCartItems(prev => prev.map(c => c.stockItemId === item.id ? { ...c, quantity: c.quantity - 1 } : c).filter(c => c.quantity > 0));
                              }}
                              className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold"
                            >
                              -
                            </button>
                          )}
                          <span className="font-mono font-bold text-xs min-w-4 text-center">{qty}</span>
                          <button
                            type="button"
                            disabled={qty >= item.currentStock}
                            onClick={() => {
                              setCartItems(prev => {
                                const exist = prev.find(c => c.stockItemId === item.id);
                                if (exist) {
                                  return prev.map(c => c.stockItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c);
                                }
                                return [...prev, { stockItemId: item.id, quantity: 1 }];
                              });
                            }}
                            className="w-6 h-6 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-30 text-white flex items-center justify-center font-bold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Resumo do Carrinho */}
              {cartItems.length > 0 && (
                <div className="p-3 bg-cyan-50/60 rounded-xl border border-cyan-200/80 space-y-1.5">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono font-bold">R$ {cartSummary.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-600">
                    <span>Desconto (R$):</span>
                    <input
                      type="number"
                      step="0.01"
                      value={pdvDiscount}
                      onChange={(e) => setPdvDiscount(e.target.value)}
                      className="w-24 px-2 py-1 text-right font-mono bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  </div>
                  <div className="flex justify-between text-slate-900 font-extrabold text-sm pt-1 border-t border-cyan-200">
                    <span>Total Final:</span>
                    <span className="font-mono text-cyan-900">R$ {cartSummary.finalTotal.toFixed(2)}</span>
                  </div>
                </div>
              )}

              {/* Forma de Pagamento */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Forma de Pagamento</label>
                  <select
                    value={pdvPaymentMethod}
                    onChange={(e) => setPdvPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none bg-slate-50 font-bold"
                  >
                    <option value="PIX">PIX Instantâneo</option>
                    <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                    <option value="CARTAO_DEBITO">Cartão de Débito</option>
                    <option value="DINHEIRO">Dinheiro em Espécie</option>
                    <option value="BOLETO">Boleto Faturado</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Observações da Venda</label>
                  <input
                    type="text"
                    value={pdvNotes}
                    onChange={(e) => setPdvNotes(e.target.value)}
                    placeholder="Ex: Entrega direta balcão"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              {/* Ações */}
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPDVModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={cartItems.length === 0}
                  className="px-5 py-2 font-bold bg-cyan-600 hover:bg-cyan-700 disabled:opacity-40 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  Concluir Venda & Emitir
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Novo Orçamento */}
      {isNewQuoteModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Criar Proposta Comercial</h3>
                  <p className="text-[11px] text-slate-400">Locação corporativa ou venda de purificadores</p>
                </div>
              </div>
              <button onClick={() => setIsNewQuoteModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuote} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Nome do Cliente / Empresa *</label>
                <input
                  type="text"
                  required
                  value={quoteData.customerName}
                  onChange={(e) => setQuoteData({ ...quoteData, customerName: e.target.value })}
                  placeholder="Ex: Colégio Dom Bosco Calhau"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Telefone / WhatsApp</label>
                  <input
                    type="text"
                    value={quoteData.customerPhone}
                    onChange={(e) => setQuoteData({ ...quoteData, customerPhone: e.target.value })}
                    placeholder="(98) 98800-0000"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Modalidade</label>
                  <select
                    value={quoteData.type}
                    onChange={(e) => setQuoteData({ ...quoteData, type: e.target.value as any })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none bg-slate-50 font-bold"
                  >
                    <option value="LOCACAO_MENSAL">Locação Mensal (Com Manutenção Inclusa)</option>
                    <option value="VENDA_DIRETA">Venda Definitiva</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Marca</label>
                  <select
                    value={quoteData.brand}
                    onChange={(e) => setQuoteData({ ...quoteData, brand: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none bg-slate-50"
                  >
                    <option value="Everest Soft">Everest Soft</option>
                    <option value="IBBL">IBBL</option>
                    <option value="Europa">Europa</option>
                    <option value="Colormaq">Colormaq</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Modelo do Equipamento</label>
                  <input
                    type="text"
                    value={quoteData.purifierModel}
                    onChange={(e) => setQuoteData({ ...quoteData, purifierModel: e.target.value })}
                    placeholder="Ex: Soft Star 220V"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                  />
                </div>
              </div>

              {quoteData.type === 'LOCACAO_MENSAL' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Valor Mensalidade (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={quoteData.monthlyRentalValue}
                      onChange={(e) => setQuoteData({ ...quoteData, monthlyRentalValue: e.target.value })}
                      placeholder="120.00"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none font-mono font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Taxa de Instalação (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={quoteData.installationFee}
                      onChange={(e) => setQuoteData({ ...quoteData, installationFee: e.target.value })}
                      placeholder="0.00"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Valor do Equipamento (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={quoteData.equipmentValue}
                      onChange={(e) => setQuoteData({ ...quoteData, equipmentValue: e.target.value })}
                      placeholder="1890.00"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none font-mono font-bold"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-semibold text-slate-700">Taxa de Instalação (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={quoteData.installationFee}
                      onChange={(e) => setQuoteData({ ...quoteData, installationFee: e.target.value })}
                      placeholder="0.00"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Validade da Proposta</label>
                <input
                  type="date"
                  value={quoteData.validUntil}
                  onChange={(e) => setQuoteData({ ...quoteData, validUntil: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Condições Especiais / Observações</label>
                <textarea
                  rows={2}
                  value={quoteData.notes}
                  onChange={(e) => setQuoteData({ ...quoteData, notes: e.target.value })}
                  placeholder="Ex: Incluso troca de 2 refis por ano e higienização semestral..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewQuoteModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  Gerar e Salvar Proposta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
