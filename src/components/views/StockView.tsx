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
  FileSpreadsheet
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { StockItem, Role } from '../../types';
import { DeleteStockItemModal } from '../modals/DeleteStockItemModal';
import { StockItemDetailModal } from '../modals/StockItemDetailModal';
import { NewStockItemModal } from '../modals/NewStockItemModal';

export const StockView: React.FC = () => {
  const { 
    stock, 
    searchQuery, 
    showToast, 
    currentUser, 
    hasPermission, 
    deleteStockItem, 
    restoreStockItem, 
    addStockItem,
    auditLogs,
    quickLoginAs
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState<string>('TODAS');
  const [activeTab, setActiveTab] = useState<'ATIVOS' | 'DESATIVADOS'>('ATIVOS');

  // Modais
  const [itemToDelete, setItemToDelete] = useState<StockItem | null>(null);
  const [itemForDetail, setItemForDetail] = useState<StockItem | null>(null);
  const [isNewModalOpen, setIsNewModalOpen] = useState<boolean>(false);

  // Verificação de permissão estrita RBAC para exclusão de produtos
  // Exclusivamente para ADMIN e ESTOQUISTA
  const canDeleteStock = (currentUser?.role === 'ADMIN' || currentUser?.role === 'ESTOQUISTA') &&
    hasPermission('estoque', 'canDelete');

  const canCreateStock = (currentUser?.role === 'ADMIN' || currentUser?.role === 'ESTOQUISTA' || currentUser?.role === 'GERENTE') &&
    hasPermission('estoque', 'canCreate');

  const categories = ['TODAS', 'REFIL', 'PURIFICADOR', 'CONEXAO_MANGUEIRA', 'PECA_REPOSICAO'];

  // Contagem de itens ativos e desativados
  const activeItems = stock.filter(item => !item.isDeleted);
  const deactivatedItems = stock.filter(item => !!item.isDeleted);
  const lowStockCount = activeItems.filter(s => s.currentStock <= s.minStockAlert).length;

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
    <div className="space-y-6">
      {/* Banner Principal com Identidade Doctor Água e RBAC Indicator */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-700 font-semibold uppercase tracking-wider">
            <Boxes className="w-3.5 h-3.5 text-cyan-600" />
            Depósito Matriz São Luís · Estoque de Refis e Purificadores
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Controle de Estoque & Peças de Reposição
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Gestão de peças originais (IBBL, Everest, Europa, conexões atóxicas) com exclusão lógica protegida por RBAC e rastreabilidade na auditoria.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCreateStock && (
            <button
              onClick={() => setIsNewModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 rounded-xl shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar Novo Item</span>
            </button>
          )}
        </div>
      </div>

      {/* Cartão de Auditoria e Validação RBAC Interativo */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs shadow-2xs">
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
        <div className="flex items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-xl shrink-0 overflow-x-auto max-w-full">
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
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-center justify-between gap-4 text-xs">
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
        {/* Seletor de Ativos vs Desativados (Exclusivo para ADMIN e ESTOQUISTA) */}
        <div className="flex items-center gap-2">
          {canDeleteStock ? (
            <div className="flex items-center p-1 bg-slate-200/80 rounded-xl">
              <button
                onClick={() => setActiveTab('ATIVOS')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 ${
                  activeTab === 'ATIVOS'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Itens Ativos</span>
                <span className="px-1.5 py-0.2 bg-slate-100 rounded text-[10px] font-mono text-slate-700">
                  {activeItems.length}
                </span>
              </button>

              <button
                onClick={() => setActiveTab('DESATIVADOS')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-2 ${
                  activeTab === 'DESATIVADOS'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Itens com exclusão lógica (soft delete) - Visível apenas para Administrador e Estoquista"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Desativados / Lixeira</span>
                {deactivatedItems.length > 0 && (
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                    activeTab === 'DESATIVADOS' ? 'bg-rose-700 text-white' : 'bg-rose-100 text-rose-800'
                  }`}>
                    {deactivatedItems.length}
                  </span>
                )}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-medium text-slate-700">
              <Package className="w-3.5 h-3.5 text-cyan-600" />
              <span>Itens Ativos em Catálogo ({activeItems.length})</span>
            </div>
          )}
        </div>

        {/* Filtro por Categoria */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl overflow-x-auto max-w-full">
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
              {cat === 'TODAS' && 'Todas as Categorias'}
              {cat === 'REFIL' && 'Refis & Filtros'}
              {cat === 'PURIFICADOR' && 'Purificadores Novos'}
              {cat === 'CONEXAO_MANGUEIRA' && 'Mangueiras & Conexões'}
              {cat === 'PECA_REPOSICAO' && 'Peças & Válvulas'}
            </button>
          ))}
        </div>
      </div>

      {/* Tabela de Produtos */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
                <th className="py-3.5 px-4">SKU / Produto</th>
                <th className="py-3.5 px-4">Modelos Compatíveis</th>
                <th className="py-3.5 px-4">Localização Matriz</th>
                <th className="py-3.5 px-4 text-center">Saldo Atual</th>
                <th className="py-3.5 px-4 text-center">Estoque Mínimo</th>
                <th className="py-3.5 px-4 text-right">Preço de Venda</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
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
                          <span className="font-mono text-[11px] text-cyan-700 font-medium bg-cyan-50 px-1.5 py-0.2 rounded border border-cyan-200">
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
                      <td className="py-3.5 px-4 font-mono text-slate-600 text-[11px]">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{item.locationBin}</span>
                        </div>
                      </td>

                      {/* Saldo Atual */}
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-sm">
                        <span className={isLow && !item.isDeleted ? 'text-rose-600' : 'text-slate-900'}>
                          {item.currentStock}
                        </span>
                      </td>

                      {/* Mínimo Alerta */}
                      <td className="py-3.5 px-4 text-center font-mono text-slate-500">
                        {item.minStockAlert}
                      </td>

                      {/* Preço de Venda */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-800">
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
                          {/* Botão Ver Detalhes (visível para todos) */}
                          <button
                            onClick={() => setItemForDetail(item)}
                            className="p-1.5 text-slate-500 hover:text-cyan-700 hover:bg-slate-100 rounded-lg transition-colors"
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

      {/* Painel de Auditoria Recente de Estoque */}
      {stockAuditLogs.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-cyan-600" />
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
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase ${
                    log.action === 'DELETE' ? 'bg-rose-100 text-rose-800' : 'bg-cyan-100 text-cyan-800'
                  }`}>
                    {log.action}
                  </span>
                  <div>
                    <div className="font-semibold text-slate-800">
                      Item ID: <span className="font-mono text-cyan-800">{log.entityId}</span>
                    </div>
                    {log.newValuesJson && (
                      <div className="text-[11px] text-slate-500 max-w-xl truncate mt-0.5 font-mono">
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
    </div>
  );
};
