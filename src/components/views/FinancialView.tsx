import React, { useState, useMemo } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  ArrowUp, 
  ArrowDown, 
  Plus, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  Calendar,
  Filter,
  Download,
  Search,
  Check,
  CreditCard,
  Building,
  Tag,
  Clock,
  X
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useSessionState } from '../../hooks/useSessionState';
import { TransactionType, TransactionStatus, PaymentMethod, FinancialCategory, CostCenter } from '../../types';
import { ServiceProfitabilityPanel } from './ServiceProfitabilityPanel';

export const FinancialView: React.FC = () => {
  const { 
    financialTransactions, 
    addFinancialTransaction, 
    updateTransactionStatus, 
    customers, 
    showToast,
    hasPermission,
    inventoryForecastSummary,
    purchaseRequests,
    setCurrentModule
  } = useApp();

  const [activeTab, setActiveTab] = useState<'MOVIMENTACOES' | 'RENTABILIDADE'>('MOVIMENTACOES');
  const [filterType, setFilterType] = useSessionState<'TODOS' | 'RECEITA' | 'DESPESA' | 'PENDENTE' | 'PAGO'>('da360_fin_filter', 'TODOS');
  const [costCenterFilter, setCostCenterFilter] = useSessionState<'TODOS' | CostCenter>('da360_fin_cc', 'TODOS');
  const [searchTerm, setSearchTerm] = useSessionState<string>('da360_fin_search', '');
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    description: '',
    type: 'RECEITA' as TransactionType,
    amount: '',
    dueDate: new Date().toISOString().split('T')[0],
    category: 'MENSALIDADE_LOCACAO' as FinancialCategory,
    costCenter: 'OPERACAO_CAMPO' as CostCenter,
    paymentMethod: 'PIX' as PaymentMethod,
    customerName: '',
    supplierName: '',
    status: 'PENDENTE' as TransactionStatus,
    notes: '',
  });

  const canCreate = hasPermission('financeiro', 'canCreate');
  const canEdit = hasPermission('financeiro', 'canEdit');

  // KPI Calculations
  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let totalExpense = 0;
    let pendingReceivables = 0;
    let pendingPayables = 0;

    financialTransactions.forEach(tx => {
      if (tx.type === 'RECEITA') {
        if (tx.status === 'PAGO') totalRevenue += tx.amount;
        if (tx.status === 'PENDENTE') pendingReceivables += tx.amount;
      } else {
        if (tx.status === 'PAGO') totalExpense += tx.amount;
        if (tx.status === 'PENDENTE') pendingPayables += tx.amount;
      }
    });

    const netBalance = totalRevenue - totalExpense;

    return {
      totalRevenue,
      totalExpense,
      netBalance,
      pendingReceivables,
      pendingPayables,
    };
  }, [financialTransactions]);

  // Filtered List
  const filteredTransactions = useMemo(() => {
    return financialTransactions.filter(tx => {
      if (filterType === 'RECEITA' && tx.type !== 'RECEITA') return false;
      if (filterType === 'DESPESA' && tx.type !== 'DESPESA') return false;
      if (filterType === 'PENDENTE' && tx.status !== 'PENDENTE') return false;
      if (filterType === 'PAGO' && tx.status !== 'PAGO') return false;
      if (costCenterFilter !== 'TODOS' && (tx.costCenter || 'ADMINISTRATIVO') !== costCenterFilter) return false;

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchesDesc = tx.description.toLowerCase().includes(term);
        const matchesClient = (tx.customerName || '').toLowerCase().includes(term);
        const matchesSupplier = (tx.supplierName || '').toLowerCase().includes(term);
        const matchesDoc = (tx.documentNumber || '').toLowerCase().includes(term);
        return matchesDesc || matchesClient || matchesSupplier || matchesDoc;
      }
      return true;
    });
  }, [financialTransactions, filterType, searchTerm]);

  // Handle Form Submit
  const handleSaveTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.description || !formData.amount) {
      showToast('Preencha a descrição e o valor da transação.', 'alert');
      return;
    }

    addFinancialTransaction({
      description: formData.description,
      type: formData.type,
      amount: parseFloat(formData.amount),
      dueDate: formData.dueDate,
      category: formData.category,
      costCenter: formData.costCenter,
      paymentMethod: formData.paymentMethod,
      customerName: formData.type === 'RECEITA' ? (formData.customerName || 'Cliente Geral') : undefined,
      supplierName: formData.type === 'DESPESA' ? (formData.supplierName || 'Fornecedor Geral') : undefined,
      status: formData.status,
      paymentDate: formData.status === 'PAGO' ? formData.dueDate : undefined,
      notes: formData.notes,
    });

    setIsNewTxModalOpen(false);
    setFormData({
      description: '',
      type: 'RECEITA',
      amount: '',
      dueDate: new Date().toISOString().split('T')[0],
      category: 'MENSALIDADE_LOCACAO',
      costCenter: 'OPERACAO_CAMPO',
      paymentMethod: 'PIX',
      customerName: '',
      supplierName: '',
      status: 'PENDENTE',
      notes: '',
    });
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ['ID', 'Data Venc.', 'Tipo', 'Categoria', 'Descricao', 'Cliente/Fornecedor', 'Forma Pagamento', 'Valor (R$)', 'Status'];
    const rows = financialTransactions.map(tx => [
      tx.id,
      tx.dueDate,
      tx.type,
      tx.category,
      `"${tx.description.replace(/"/g, '""')}"`,
      `"${(tx.customerName || tx.supplierName || '-').replace(/"/g, '""')}"`,
      tx.paymentMethod,
      tx.amount.toFixed(2),
      tx.status
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `doctor_agua_financeiro_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Relatório contábil exportado com sucesso em CSV!', 'success');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-xs da-tabular font-bold text-slate-500 uppercase">Gestão Financeira & ERP Integrado</span>
          </div>
          <h1 className="da-title-main mt-1">
            Financeiro & Faturamento
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Fluxo de caixa unificado, contas a receber, faturamento de locações e pagamentos de fornecedores em São Luís
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <button
              onClick={() => setIsNewTxModalOpen(true)}
              className="px-3.5 py-2 text-xs font-bold text-white bg-[#006282] hover:bg-[#004E68] rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Novo Lançamento</span>
            </button>
          )}

          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-[#DDE3EA] rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#006282]" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* Abas: Movimentações Financeiras vs Rentabilidade por OS */}
      <div className="flex items-center gap-2 p-1 bg-slate-200/80 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('MOVIMENTACOES')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
            activeTab === 'MOVIMENTACOES'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Movimentações & Caixa
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('RENTABILIDADE')}
          className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'RENTABILIDADE'
              ? 'bg-[#006282] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Rentabilidade por OS</span>
        </button>
      </div>

      {activeTab === 'RENTABILIDADE' ? (
        <ServiceProfitabilityPanel />
      ) : (
      <>
      {/* Grid de 4 Cards de Resumo Financeiro */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Entradas Realizadas */}
        <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium">Receitas Recebidas</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowUp className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl font-bold da-tabular text-emerald-700">
            R$ {metrics.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-400">
            A receber: <strong className="text-amber-600">R$ {metrics.pendingReceivables.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
          </div>
        </div>

        {/* Saídas Realizadas */}
        <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium">Despesas Pagas</span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowDown className="w-4 h-4 stroke-[2.5]" />
            </div>
          </div>
          <div className="text-2xl font-bold da-tabular text-rose-700">
            R$ {metrics.totalExpense.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-400">
            A pagar: <strong className="text-rose-600">R$ {metrics.pendingPayables.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
          </div>
        </div>

        {/* Saldo Líquido Operacional */}
        <div className="bg-white border border-[#DDE3EA] border-l-[3px] border-l-[#059669] p-4 rounded-lg space-y-1.5">
          <div className="flex items-center justify-between text-emerald-800 text-xs font-semibold">
            <span>Saldo Realizado</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
              ✓
            </div>
          </div>
          <div className="text-2xl font-extrabold da-tabular text-emerald-950">
            R$ {metrics.netBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium">
            Fluxo operacional positivo
          </div>
        </div>

        {/* Total de Contratos e Transações */}
        <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium">Lançamentos no Período</span>
            <div className="w-8 h-8 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold da-tabular text-slate-900">
            {financialTransactions.length} lançamentos
          </div>
          <div className="text-[11px] text-slate-400">
            Locações, vendas e despesas
          </div>
        </div>
      </div>

      {/* Previsão de Custos de Reposição (Estoque Preditivo) */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#006282]">
            Previsão de Custos — Aquisição de Materiais (Estimativa)
          </div>
          <div className="text-sm text-[#0F172A]">
            Necessidade estimada de compra: <strong className="da-tabular">{inventoryForecastSummary.totalSuggestedReorderUnits} un</strong> · Custo estimado:{' '}
            <strong className="da-tabular text-[#006282]">
              R$ {inventoryForecastSummary.estimatedTotalPurchaseCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </strong>
            {' '}({purchaseRequests.filter(r => r.status === 'AGUARDANDO_APROVACAO').length} solicitações aguardando aprovação)
          </div>
          <p className="text-[11px] text-[#64748B]">
            Estimativa baseada no estoque preditivo; nenhuma saída financeira é gerada sem aprovação administrativa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentModule('estoque')}
          className="px-3.5 py-2 rounded-lg bg-[#E6F4F8] hover:bg-[#B3DCE8]/50 text-[#006282] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
        >
          Ver Estoque Preditivo →
        </button>
      </div>

      {/* Tabela de Lançamentos com Filtros e Busca */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
        {/* Barra Superior de Filtros */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Busca */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por descrição, cliente, fornecedor ou documento..."
              className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-[#DDE3EA] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
            />
          </div>
          <select
            value={costCenterFilter}
            onChange={(e) => setCostCenterFilter(e.target.value as 'TODOS' | CostCenter)}
            className="px-3 py-2 border border-[#DDE3EA] rounded-lg text-xs bg-slate-50 font-semibold text-slate-700"
          >
            <option value="TODOS">Todos Centros de Custo</option>
            <option value="OPERACAO_CAMPO">Operação Campo (OS)</option>
            <option value="LOJA_BALCAO">Loja / Balcão PDV</option>
            <option value="LOCACAO">Contratos de Locação</option>
            <option value="FROTA">Frota & Motos</option>
            <option value="ADMINISTRATIVO">Administrativo</option>
          </select>

          {/* Abas de Filtros */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs font-semibold overflow-x-auto">
            {(['TODOS', 'RECEITA', 'DESPESA', 'PENDENTE', 'PAGO'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setFilterType(tab)}
                className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                  filterType === tab ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'TODOS' ? 'Todos' : tab === 'RECEITA' ? 'Receitas' : tab === 'DESPESA' ? 'Despesas' : tab === 'PENDENTE' ? 'Pendentes' : 'Pagos'}
              </button>
            ))}
          </div>
        </div>

        {/* Tabela */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-medium">
                <th className="py-3 px-4">Descrição / Categoria</th>
                <th className="py-3 px-4">Cliente ou Fornecedor</th>
                <th className="py-3 px-4">Vencimento</th>
                <th className="py-3 px-4">Pagamento</th>
                <th className="py-3 px-4 text-right">Valor (R$)</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransactions.length > 0 ? (
                filteredTransactions.map(tx => {
                  const isReceita = tx.type === 'RECEITA';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{tx.description}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="da-tabular text-[10px] text-[#006282] font-medium">{tx.id}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 da-tabular">
                            {tx.category.replace('_', ' ')}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">
                          {tx.customerName || tx.supplierName || 'Geral'}
                        </div>
                        {tx.documentNumber && (
                          <span className="text-[10px] text-slate-400 da-tabular">Doc: {tx.documentNumber}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 da-tabular text-slate-600">
                        {tx.dueDate}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-[10px] da-tabular">
                          {tx.paymentMethod}
                        </span>
                      </td>
                      <td className={`py-3.5 px-4 text-right da-tabular font-bold text-sm ${
                        isReceita ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {isReceita ? '+' : '-'} R$ {tx.amount.toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          tx.status === 'PAGO' 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : tx.status === 'ATRASADO'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {tx.status === 'PENDENTE' && canEdit ? (
                          <button
                            onClick={() => updateTransactionStatus(tx.id, 'PAGO')}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] rounded-lg border border-emerald-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                            title="Confirmar recebimento / pagamento"
                          >
                            <Check className="w-3 h-3 stroke-[2.5]" />
                            <span>Baixar</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400 da-tabular">Liquidado</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                    Nenhum lançamento financeiro encontrado para os filtros selecionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Novo Lançamento Financeiro */}
      {isNewTxModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-[#DDE3EA] max-w-lg w-full p-5 space-y-3.5 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center font-bold">
                  $
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Novo Lançamento Financeiro</h3>
                  <p className="text-[11px] text-slate-400">Doctor Água 360 · ERP & Gestão</p>
                </div>
              </div>
              <button 
                onClick={() => setIsNewTxModalOpen(false)} 
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTransaction} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Tipo de Movimentação</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as TransactionType })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none bg-slate-50 font-bold"
                  >
                    <option value="RECEITA">Entrada (Receita / Locação)</option>
                    <option value="DESPESA">Saída (Despesa / Fornecedor)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Categoria</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as FinancialCategory })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none bg-slate-50"
                  >
                    <option value="MENSALIDADE_LOCACAO">Mensalidade de Locação</option>
                    <option value="VENDA_EQUIPAMENTO">Venda de Purificador</option>
                    <option value="SERVICO_REFIL">Troca de Refil / Manutenção</option>
                    <option value="COMPRA_PECAS">Compra de Peças / Filtros</option>
                    <option value="MANUTENCAO_FROTA">Manutenção de Frota / Combustível</option>
                    <option value="SALARIOS">Salários / Pró-labore</option>
                    <option value="IMPOSTOS">Impostos & Tributos</option>
                    <option value="OUTROS">Outros</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Descrição do Lançamento *</label>
                <input
                  type="text"
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Ex: Mensalidade locação 3x Soft Star Renascença"
                  className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Valor (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    placeholder="0,00"
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none da-tabular font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Vencimento</label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none da-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Forma de Pagamento</label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value as PaymentMethod })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none bg-slate-50"
                  >
                    <option value="PIX">PIX Instantâneo</option>
                    <option value="BOLETO">Boleto Bancário</option>
                    <option value="CARTAO_CREDITO">Cartão de Crédito</option>
                    <option value="CARTAO_DEBITO">Cartão de Débito</option>
                    <option value="TRANSFERENCIA">Transferência Bancária</option>
                    <option value="DINHEIRO">Dinheiro Espécie</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Status Inicial</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as TransactionStatus })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none bg-slate-50 font-medium"
                  >
                    <option value="PENDENTE">Pendente (Aberto)</option>
                    <option value="PAGO">Pago (Liquidado Hoje)</option>
                  </select>
                </div>
              </div>

              {formData.type === 'RECEITA' ? (
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Cliente (Opcional)</label>
                  <input
                    type="text"
                    value={formData.customerName}
                    onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                    placeholder="Nome do cliente ou empresa"
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Fornecedor (Opcional)</label>
                  <input
                    type="text"
                    value={formData.supplierName}
                    onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                    placeholder="Ex: Fabricante Everest / IBBL"
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Observações Internas</label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Detalhes da nota fiscal, contrato ou conciliação..."
                  className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewTxModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold bg-[#006282] hover:bg-[#004E68] text-white rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Salvar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </>
      )}
    </div>
  );
};
