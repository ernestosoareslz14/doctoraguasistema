import React, { useState } from 'react';
import { 
  Boxes, 
  AlertTriangle, 
  Plus, 
  Search, 
  Package, 
  Tag, 
  CheckCircle2, 
  MapPin,
  Trash2,
  Eye,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Info,
  Clock,
  User,
  History,
  FileSpreadsheet,
  ArrowRightLeft,
  ClipboardCheck,
  Store,
  Truck,
  BookmarkCheck,
  Lock,
  Unlock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StockItem, Role } from '../../types';
import { DeleteStockItemModal } from '../modals/DeleteStockItemModal';
import { StockItemDetailModal } from '../modals/StockItemDetailModal';
import { NewStockItemModal } from '../modals/NewStockItemModal';
import { StockMovementModal, StockOperationMode } from '../modals/StockMovementModal';
import { InventoryForecastPanel } from './InventoryForecastPanel';
import {
  ensureDefaultLocations,
  getItemLocationSummary,
} from '../../services/stockControlService';

export const StockView: React.FC = () => {
  const { 
    stock,
    stockLocations,
    stockBalances,
    stockMovements,
    stockPolicy,
    stockAlerts,
    technicians,
    toggleAllowNegativeStock,
    searchQuery, 
    showToast, 
    currentUser, 
    hasPermission, 
    deleteStockItem, 
    restoreStockItem, 
    addStockItem,
    auditLogs,
    quickLoginAs,
    inventoryForecastSummary
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<string>('TODAS');
  const [activeTab, setActiveTab] = useState<'ATIVOS' | 'LOCAIS' | 'MOVIMENTACOES' | 'PREDITIVO' | 'DESATIVADOS'>('ATIVOS');

  // Modais
  const [itemToDelete, setItemToDelete] = useState<StockItem | null>(null);
  const [itemForDetail, setItemForDetail] = useState<StockItem | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState<boolean>(false);
  const [movementModalOpen, setMovementModalOpen] = useState<boolean>(false);
  const [movementMode, setMovementMode] = useState<StockOperationMode>('TRANSFERENCIA');
  const [movementItemId, setMovementItemId] = useState<string | undefined>(undefined);
  const [movementFromLocId, setMovementFromLocId] = useState<string | undefined>(undefined);

  // Verificação de permissão estrita RBAC para exclusão de produtos
  // Exclusivamente para ADMIN e ESTOQUISTA
  const canDeleteStock = (currentUser?.role === 'ADMIN' || currentUser?.role === 'ESTOQUISTA') &&
    hasPermission('estoque', 'canDelete');

  const canCreateStock = (currentUser?.role === 'ADMIN' || currentUser?.role === 'ESTOQUISTA' || currentUser?.role === 'GERENTE') &&
    hasPermission('estoque', 'canCreate');

  const canOperateStock = (currentUser?.role === 'ADMIN' || currentUser?.role === 'ESTOQUISTA' || currentUser?.role === 'GERENTE') &&
    (hasPermission('estoque', 'canEdit') || hasPermission('estoque', 'canCreate'));

  const isAdminOrManager = currentUser?.role === 'ADMIN' || currentUser?.role === 'GERENTE';

  const categories = ['TODAS', 'REFIL', 'PURIFICADOR', 'CONEXAO_MANGUEIRA', 'PECA_REPOSICAO', 'INSUMO'];
  const locations = ensureDefaultLocations(stockLocations, technicians);

  // Contagem de itens ativos e desativados
  const activeItems = stock.filter(item => !item.isDeleted);
  const deactivatedItems = stock.filter(item => !!item.isDeleted);
  const lowStockCount = stockAlerts.length;

  const totalStoreUnits = activeItems.reduce((acc, item) => {
    const summary = getItemLocationSummary(item.id, stockBalances, locations);
    return acc + (stockBalances.some(b => b.stockItemId === item.id) ? summary.storeQty : item.currentStock);
  }, 0);

  const totalTechUnits = activeItems.reduce((acc, item) => {
    const summary = getItemLocationSummary(item.id, stockBalances, locations);
    return acc + summary.techniciansQty;
  }, 0);

  const totalReservedUnits = activeItems.reduce((acc, item) => {
    const summary = getItemLocationSummary(item.id, stockBalances, locations);
    return acc + summary.reservedQty;
  }, 0);

  const openMovementModal = (mode: StockOperationMode, itemId?: string, fromLocId?: string) => {
    setMovementMode(mode);
    setMovementItemId(itemId);
    setMovementFromLocId(fromLocId);
    setMovementModalOpen(true);
  };

  // Filtragem de acordo com a aba ativa e categoria/pesquisa
  const itemsToDisplay = (activeTab === 'ATIVOS' || !canDeleteStock) ? activeItems : deactivatedItems;

  const filtered = itemsToDisplay.filter(item => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = 
      item.name.toLowerCase().includes(q) ||
      item.sku.toLowerCase().includes(q) ||
      item.compatibleModels.some(m => m.toLowerCase().includes(q)) ||
      (item.deleteReason && item.deleteReason.toLowerCase().includes(q));

    const matchesCat = categoryFilter === 'TODAS' || item.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  // Logs de auditoria específicos da entidade StockItem
  const stockAuditLogs = auditLogs.filter(log => log.entity === 'StockItem' || log.entity === 'Estoque');

  const handleDeleteConfirm = (itemId: string, reason: string) => {
    deleteStockItem(itemId, reason);
    setItemToDelete(null);
  };

  const handleRestore = (itemId: string) => {
    restoreStockItem(itemId);
  };

  return (
    <div className="space-y-4">
      {/* Banner Principal com Identidade Doctor Água e RBAC Indicator */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#006282] font-semibold uppercase tracking-wider">
            <Boxes className="w-3.5 h-3.5 text-[#006282]" />
            Depósito Matriz São Luís · Estoque de Refis e Purificadores
          </div>
          <h1 className="da-title-main mt-1">
            Controle de Estoque & Peças de Reposição
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Gestão de peças originais (IBBL, Everest, Europa, conexões atóxicas) com exclusão lógica protegida por RBAC e rastreabilidade na auditoria.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canOperateStock && (
            <>
              <button
                onClick={() => openMovementModal('TRANSFERENCIA')}
                className="px-3.5 py-2 text-xs font-semibold text-[#006282] bg-[#E6F4F8] hover:bg-cyan-100 border border-[#B3DCE8] rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Movimentar / Transferir</span>
              </button>
              <button
                onClick={() => openMovementModal('AJUSTE')}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-[#DDE3EA] rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Inventário</span>
              </button>
            </>
          )}
          {canCreateStock && (
            <button
              onClick={() => setIsNewModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#006282] hover:bg-[#004d66] rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar Novo Item</span>
            </button>
          )}
        </div>
      </div>

      {/* KPIs Multi-Local: Loja vs Técnicos vs Reservado */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Estoque da Loja</span>
            <p className="text-2xl font-bold text-slate-900 da-tabular mt-0.5">{totalStoreUnits}</p>
            <span className="text-[11px] text-slate-500">Depósito Matriz São Luís</span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center">
            <Store className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Com Técnicos</span>
            <p className="text-2xl font-bold text-[#006282] da-tabular mt-0.5">{totalTechUnits}</p>
            <span className="text-[11px] text-slate-500">{locations.filter(l => l.type === 'VEICULO_TECNICO').length} estoque(s) individuais</span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Reservado p/ OS</span>
            <p className="text-2xl font-bold text-amber-700 da-tabular mt-0.5">{totalReservedUnits}</p>
            <span className="text-[11px] text-slate-500">Alocado em atendimentos</span>
          </div>
          <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
            <BookmarkCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase">Alertas Mínimo</span>
            <p className={`text-2xl font-bold da-tabular mt-0.5 ${lowStockCount > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
              {lowStockCount}
            </p>
            <button
              type="button"
              onClick={() => isAdminOrManager && toggleAllowNegativeStock(!stockPolicy.allowNegativeStock)}
              className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 mt-0.5"
              title="Regra administrativa para estoque negativo"
            >
              {stockPolicy.allowNegativeStock ? (
                <><Unlock className="w-3 h-3 text-amber-600" /> Negativo: Permitido (Admin)</>
              ) : (
                <><Lock className="w-3 h-3 text-emerald-600" /> Negativo: Bloqueado</>
              )}
            </button>
          </div>
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${lowStockCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-700'}`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Cartão de Auditoria e Validação RBAC Interativo */}
      <div className="p-4 bg-slate-50 border border-[#DDE3EA] rounded-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs shadow-2xs">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            canDeleteStock ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
          }`}>
            {canDeleteStock ? <ShieldCheck className="w-4 h-4 text-emerald-700" /> : <ShieldAlert className="w-4 h-4 text-slate-500" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800">
                Usuário Conectado: <strong>{currentUser?.name}</strong> ({currentUser?.role})
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                canDeleteStock ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
              }`}>
                {canDeleteStock ? 'Permissão Exclusão Ativa' : 'Exclusão Restrita / Oculta'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {canDeleteStock 
                ? 'Você possui autorização para desativar itens do catálogo com validação de dependências e registro em auditoria.'
                : 'O botão de excluir produto está totalmente oculto para o seu perfil (restrito exclusivamente a Administrador e Estoquista).'}
            </p>
          </div>
        </div>

        {/* Atalhos Rápidos para Teste de Perfis (Validação da Solicitação) */}
        <div className="flex items-center gap-1.5 p-1 bg-white border border-[#DDE3EA] rounded-lg shrink-0 overflow-x-auto max-w-full">
          <span className="text-[10px] uppercase font-bold text-slate-400 px-2">Simular Perfil:</span>
          <button
            onClick={() => quickLoginAs('ADMIN')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
              currentUser?.role === 'ADMIN' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Administrador: pode visualizar e excluir itens"
          >
            Admin (Pode Excluir)
          </button>
          <button
            onClick={() => quickLoginAs('ESTOQUISTA')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
              currentUser?.role === 'ESTOQUISTA' ? 'bg-cyan-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Estoquista: pode visualizar e excluir itens"
          >
            Estoquista (Pode Excluir)
          </button>
          <button
            onClick={() => quickLoginAs('ATENDENTE_VENDEDOR')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
              currentUser?.role === 'ATENDENTE_VENDEDOR' ? 'bg-cyan-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Vendedor: botão de exclusão oculto"
          >
            Vendedor (Oculto)
          </button>
          <button
            onClick={() => quickLoginAs('GERENTE')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
              currentUser?.role === 'GERENTE' ? 'bg-cyan-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Gerente: botão de exclusão oculto"
          >
            Gerente (Oculto)
          </button>
          <button
            onClick={() => quickLoginAs('FINANCEIRO')}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors ${
              currentUser?.role === 'FINANCEIRO' ? 'bg-cyan-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Financeiro: botão de exclusão oculto"
          >
            Financeiro (Oculto)
          </button>
        </div>
      </div>

      {/* Alerta de Estoque Mínimo se houver */}
      {lowStockCount > 0 && activeTab === 'ATIVOS' && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-amber-800 font-medium">
              Atenção: <strong>{lowStockCount} produto(s)</strong> abaixo do estoque de segurança na matriz em São Luís. Solicitar pedido com fabricante.
            </span>
          </div>
          <button 
            onClick={() => setCategoryFilter('REFIL')}
            className="text-amber-800 font-semibold hover:underline shrink-0"
          >
            Filtrar Refis
          </button>
        </div>
      )}

      {/* Abas e Filtros de Visualização */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        {/* Seletor de Abas de Estoque */}
        <div className="flex items-center gap-2 overflow-x-auto max-w-full">
          <div className="flex items-center p-1 bg-slate-200/80 rounded-lg">
            <button
              onClick={() => setActiveTab('ATIVOS')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'ATIVOS'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Catálogo & Saldos</span>
              <span className="px-1.5 py-0.2 bg-slate-100 rounded text-[10px] da-tabular text-slate-700">
                {activeItems.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('LOCAIS')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'LOCAIS'
                  ? 'bg-white text-[#006282] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Loja & Técnicos</span>
              <span className="px-1.5 py-0.2 bg-slate-100 rounded text-[10px] da-tabular text-slate-700">
                {locations.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('MOVIMENTACOES')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'MOVIMENTACOES'
                  ? 'bg-white text-[#006282] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Movimentações</span>
              <span className="px-1.5 py-0.2 bg-slate-100 rounded text-[10px] da-tabular text-slate-700">
                {stockMovements.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('PREDITIVO')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                activeTab === 'PREDITIVO'
                  ? 'bg-[#006282] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Estoque Preditivo</span>
              {inventoryForecastSummary.criticalRiskCount > 0 && (
                <span className={`px-1.5 py-0.2 rounded text-[10px] da-tabular ${
                  activeTab === 'PREDITIVO' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800'
                }`}>
                  {inventoryForecastSummary.criticalRiskCount}
                </span>
              )}
            </button>

            {canDeleteStock && (
              <button
                onClick={() => setActiveTab('DESATIVADOS')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 whitespace-nowrap ${
                  activeTab === 'DESATIVADOS'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Itens com exclusão lógica (soft delete) - Visível apenas para Administrador e Estoquista"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Lixeira</span>
                {deactivatedItems.length > 0 && (
                  <span className={`px-1.5 py-0.2 rounded text-[10px] da-tabular ${
                    activeTab === 'DESATIVADOS' ? 'bg-rose-700 text-white' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {deactivatedItems.length}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Filtro por Categoria */}
        {(activeTab === 'ATIVOS' || activeTab === 'DESATIVADOS') && (
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-white text-slate-900 shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat === 'TODAS' && 'Todas'}
              {cat === 'REFIL' && 'Refis & Filtros'}
              {cat === 'PURIFICADOR' && 'Purificadores'}
              {cat === 'CONEXAO_MANGUEIRA' && 'Conexões'}
              {cat === 'PECA_REPOSICAO' && 'Peças'}
              {cat === 'INSUMO' && 'Insumos'}
            </button>
          ))}
        </div>
        )}
      </div>

      {activeTab === 'PREDITIVO' ? (
        <InventoryForecastPanel />
      ) : activeTab === 'LOCAIS' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {locations.map(loc => {
            const locBalances = stockBalances.filter(b => b.stockLocationId === loc.id && b.quantity !== 0);
            const totalUnits = locBalances.reduce((acc, b) => acc + b.quantity, 0);
            return (
              <div key={loc.id} className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      loc.type === 'VEICULO_TECNICO' ? 'bg-sky-50 text-sky-700' : 'bg-[#E6F4F8] text-[#006282]'
                    }`}>
                      {loc.type === 'VEICULO_TECNICO' ? <Truck className="w-4 h-4" /> : <Store className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">{loc.name}</div>
                      <div className="text-[11px] text-slate-500 da-tabular">
                        {loc.code} · {loc.type === 'VEICULO_TECNICO' ? 'Estoque Individual do Técnico' : 'Estoque Central / Loja'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-bold text-slate-900 da-tabular">{totalUnits}</span>
                    <div className="text-[10px] text-slate-500">un. alocadas</div>
                  </div>
                </div>

                {locBalances.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 border-t border-slate-100">
                    Nenhum item com saldo neste local. Use "Movimentar / Transferir" para abastecer.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                    {locBalances.map(bal => {
                      const item = stock.find(s => s.id === bal.stockItemId);
                      return (
                        <div key={bal.id} className="py-2 flex items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-800">{item?.name || bal.stockItemId}</div>
                            <div className="text-[10px] text-slate-500 da-tabular">{item?.sku}</div>
                          </div>
                          <div className="flex items-center gap-3 da-tabular">
                            <span className="font-bold text-slate-900">{bal.quantity} un.</span>
                            {bal.reservedQty > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">
                                {bal.reservedQty} res.
                              </span>
                            )}
                            {canOperateStock && (
                              <button
                                onClick={() => openMovementModal('TRANSFERENCIA', bal.stockItemId, loc.id)}
                                className="text-[11px] font-semibold text-[#006282] hover:underline"
                              >
                                Transferir
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : activeTab === 'MOVIMENTACOES' ? (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[#DDE3EA] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Histórico Rastreável de Movimentações</h3>
              <p className="text-xs text-slate-500">Entradas, saídas, transferências loja ↔ técnicos, reservas, baixas de OS e ajustes.</p>
            </div>
            {canOperateStock && (
              <button
                onClick={() => openMovementModal('TRANSFERENCIA')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#006282] rounded-lg hover:bg-[#004d66]"
              >
                Nova Movimentação
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-[#DDE3EA] text-slate-500 font-semibold uppercase text-[10px]">
                  <th className="py-3 px-4">Data / Hora</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4">Origem → Destino</th>
                  <th className="py-3 px-4 text-center">Qtd</th>
                  <th className="py-3 px-4">Doc / OS & Justificativa</th>
                  <th className="py-3 px-4">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stockMovements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      Nenhuma movimentação registrada ainda.
                    </td>
                  </tr>
                ) : (
                  stockMovements.map(mv => (
                    <tr key={mv.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 da-tabular text-[11px] text-slate-600 whitespace-nowrap">
                        {new Date(mv.createdAt).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 whitespace-nowrap">
                          {mv.type}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{mv.stockItemName || mv.stockItemId}</div>
                        {mv.stockItemSku && <div className="text-[10px] text-slate-500 da-tabular">{mv.stockItemSku}</div>}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-600">
                        {mv.fromLocationName || 'Externo'} → {mv.toLocationName || 'Consumo/Saída'}
                      </td>
                      <td className="py-3 px-4 text-center font-bold da-tabular text-slate-900">
                        {mv.quantity}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-600 max-w-xs">
                        {mv.documentRef && (
                          <span className="font-semibold text-[#006282] mr-1.5 da-tabular">[{mv.documentRef}]</span>
                        )}
                        <span>{mv.reason}</span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-700 font-medium">
                        {mv.performedByUserName}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
      <>
      {/* Tabela de Produtos */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-[#DDE3EA] text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">SKU / Produto</th>
                <th className="py-3.5 px-4">Modelos Compatíveis</th>
                <th className="py-3.5 px-4">Localização Matriz</th>
                <th className="py-3.5 px-4 text-center">Loja / Técnicos</th>
                <th className="py-3.5 px-4 text-center">Saldo Total</th>
                <th className="py-3.5 px-4 text-center">Estoque Mínimo</th>
                <th className="py-3.5 px-4 text-right">Preço de Venda</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Package className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">Nenhum produto encontrado</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {activeTab === 'DESATIVADOS' 
                        ? 'Não há itens desativados no momento.' 
                        : 'Tente alterar os filtros ou o termo de busca.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map(item => {
                  const isLow = item.currentStock <= item.minStockAlert;
                  const locSummary = getItemLocationSummary(item.id, stockBalances, locations);
                  const hasLocationData = stockBalances.some(b => b.stockItemId === item.id);
                  const storeQty = hasLocationData ? locSummary.storeQty : item.currentStock;
                  const techQty = locSummary.techniciansQty;
                  return (
                    <tr 
                      key={item.id} 
                      className={`hover:bg-slate-50/70 transition-colors ${
                        item.isDeleted ? 'bg-slate-50/50 opacity-90' : ''
                      }`}
                    >
                      {/* SKU / Nome */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                          {item.name}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="da-tabular text-[11px] text-[#006282] font-medium bg-[#E6F4F8] px-1.5 py-0.2 rounded border border-[#B3DCE8]">
                            {item.sku}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {item.category}
                          </span>
                        </div>
                      </td>

                      {/* Modelos Compatíveis */}
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-slate-600 text-[11px] line-clamp-2">
                          {item.compatibleModels.join(', ')}
                        </div>
                      </td>

                      {/* Localização Matriz */}
                      <td className="py-3.5 px-4 da-tabular text-slate-600 text-[11px]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{item.locationBin}</span>
                        </div>
                      </td>

                      {/* Loja / Técnicos */}
                      <td className="py-3.5 px-4 text-center da-tabular text-[11px]">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-[#E6F4F8] text-[#006282] font-semibold" title="Estoque na Loja">
                            L: {storeQty}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-semibold" title="Estoque com Técnicos">
                            T: {techQty}
                          </span>
                        </div>
                      </td>

                      {/* Saldo Total */}
                      <td className="py-3.5 px-4 text-center da-tabular font-bold text-sm">
                        <span className={isLow && !item.isDeleted ? 'text-rose-600' : 'text-slate-900'}>
                          {item.currentStock}
                        </span>
                      </td>

                      {/* Mínimo Alerta */}
                      <td className="py-3.5 px-4 text-center da-tabular text-slate-500">
                        {item.minStockAlert}
                      </td>

                      {/* Preço de Venda */}
                      <td className="py-3.5 px-4 text-right da-tabular font-bold text-slate-800">
                        R$ {item.salePrice.toFixed(2)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        {item.isDeleted ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 inline-flex items-center gap-1">
                            <Trash2 className="w-2.5 h-2.5" />
                            Desativado
                          </span>
                        ) : isLow ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 inline-flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            Alerta Baixo
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-2.5 h-2.5" />
                            Regular
                          </span>
                        )}
                      </td>

                      {/* AÇÕES: Botão Excluir Item Oculto para Perfis Não Autorizados */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Botão Transferir / Movimentar rápido */}
                          {canOperateStock && !item.isDeleted && (
                            <button
                              onClick={() => openMovementModal('TRANSFERENCIA', item.id)}
                              className="p-1.5 text-[#006282] hover:bg-[#E6F4F8] rounded-lg transition-colors"
                              title="Transferir / Movimentar item"
                            >
                              <ArrowRightLeft className="w-4 h-4" />
                            </button>
                          )}

                          {/* Botão Ver Detalhes (visível para todos) */}
                          <button
                            onClick={() => setItemForDetail(item)}
                            className="p-1.5 text-slate-500 hover:text-[#006282] hover:bg-slate-100 rounded-lg transition-colors"
                            title="Ver detalhes do produto"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* BOTÃO EXCLUIR ITEM:
                              Exclusivo para ADMINISTRADOR e ESTOQUISTA.
                              TOTALMENTE OCULTO para Vendedor, Gerente, Financeiro, Técnico e Cliente! */}
                          {canDeleteStock && !item.isDeleted && (
                            <button
                              onClick={() => setItemToDelete(item)}
                              className="p-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors flex items-center gap-1 font-semibold text-[11px]"
                              title="Excluir item do estoque (exclusão lógica com auditoria)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Excluir</span>
                            </button>
                          )}

                          {/* BOTÃO RESTAURAR ITEM (se desativado e autorizado) */}
                          {canDeleteStock && item.isDeleted && (
                            <button
                              onClick={() => handleRestore(item.id)}
                              className="px-2 py-1 text-emerald-700 hover:bg-emerald-50 border border-emerald-300 rounded-lg transition-colors flex items-center gap-1 font-semibold text-[11px]"
                              title="Restaurar item para o estoque ativo"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Restaurar</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* Painel de Auditoria Recente de Estoque */}
      {stockAuditLogs.length > 0 && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#006282]" />
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Trilha de Auditoria Recente · Movimentações & Exclusões de Estoque
              </h3>
            </div>
            <span className="text-[11px] text-slate-500">
              {stockAuditLogs.length} registro(s) no log de segurança
            </span>
          </div>

          <div className="divide-y divide-slate-100 text-xs">
            {stockAuditLogs.slice(0, 5).map(log => (
              <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold da-tabular uppercase ${
                    log.action === 'DELETE' ? 'bg-rose-100 text-rose-800' : 'bg-cyan-100 text-cyan-800'
                  }`}>
                    {log.action}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-800">
                      Item ID: <span className="da-tabular text-cyan-800">{log.entityId}</span>
                    </div>
                    {log.newValuesJson && (
                      <div className="text-[11px] text-slate-500 max-w-xl truncate mt-0.5 da-tabular">
                        {log.newValuesJson}
                      </div>
                    )}
                  </div>
                </div>

                <div className="text-right text-[11px] text-slate-500 shrink-0">
                  <div className="font-medium text-slate-700">{log.actorName} ({log.actorRole})</div>
                  <div className="text-[10px] text-slate-400">{new Date(log.createdAt).toLocaleString('pt-BR')}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modais de Exclusão, Detalhes e Novo Item */}
      <DeleteStockItemModal
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        item={itemToDelete}
        onConfirm={handleDeleteConfirm}
      />

      <StockItemDetailModal
        isOpen={!!itemForDetail}
        onClose={() => setItemForDetail(null)}
        item={itemForDetail}
        onOpenDeleteModal={(item) => setItemToDelete(item)}
        onRestoreItem={handleRestore}
      />

      <NewStockItemModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onAddStockItem={(newItem) => addStockItem(newItem)}
      />

      <StockMovementModal
        isOpen={movementModalOpen}
        onClose={() => setMovementModalOpen(false)}
        initialMode={movementMode}
        initialStockItemId={movementItemId}
        initialFromLocationId={movementFromLocId}
      />
    </div>
  );
};
