import React from 'react';
import { 
  X, 
  Package, 
  Tag, 
  MapPin, 
  AlertTriangle, 
  CheckCircle2, 
  DollarSign, 
  Boxes, 
  Trash2, 
  RotateCcw, 
  Clock, 
  User, 
  ShieldAlert, 
  ShieldCheck 
} from 'lucide-react';
import { StockItem } from '../../types';
import { useApp } from '../../context/AppContext';

interface StockItemDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: StockItem | null;
  onOpenDeleteModal: (item: StockItem) => void;
  onRestoreItem?: (itemId: string) => void;
}

export const StockItemDetailModal: React.FC<StockItemDetailModalProps> = ({
  isOpen,
  onClose,
  item,
  onOpenDeleteModal,
  onRestoreItem,
}) => {
  const { currentUser, hasPermission } = useApp();

  if (!isOpen || !item) return null;

  // Verificação estrita de RBAC para exibição do botão Excluir Item
  // Somente Administrador e Estoquista possuem acesso
  const canDelete = (currentUser?.role === 'ADMIN' || currentUser?.role === 'ESTOQUISTA') &&
    hasPermission('estoque', 'canDelete');

  const isLowStock = item.currentStock <= item.minStockAlert;
  const margin = item.salePrice - item.costPrice;
  const marginPercent = item.costPrice > 0 ? ((margin / item.costPrice) * 100).toFixed(1) : '0';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-xl rounded-lg border border-[#DDE3EA] shadow-lg overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`p-5 border-b flex items-start justify-between ${
          item.isDeleted ? 'bg-slate-100 border-[#DDE3EA]' : 'bg-slate-50 border-[#DDE3EA]'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              item.isDeleted 
                ? 'bg-slate-400 text-white' 
                : 'bg-[#006282] text-white shadow-xs'
            }`}>
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-cyan-100 text-cyan-800">
                  {item.sku}
                </span>
                {item.isDeleted ? (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                    Desativado (Soft Delete)
                  </span>
                ) : (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Ativo no Catálogo
                  </span>
                )}
              </div>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                {item.name}
              </h2>
            </div>
          </div>

          <button 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Se estiver desativado, exibir card de auditoria de exclusão */}
          {item.isDeleted && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-rose-900 font-bold">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Produto Desativado do Estoque Ativo</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-rose-800">
                <div>
                  <span className="text-rose-500 font-medium">Data da Exclusão:</span>{' '}
                  <strong>{item.deletedAt ? new Date(item.deletedAt).toLocaleString('pt-BR') : 'N/A'}</strong>
                </div>
                <div>
                  <span className="text-rose-500 font-medium">Responsável:</span>{' '}
                  <strong>{item.deletedByUserName || 'Administrador'}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-rose-500 font-medium">Motivo:</span>{' '}
                  <em>{item.deleteReason || 'Desativação de catálogo'}</em>
                </div>
              </div>
            </div>
          )}

          {/* Grid de Métricas Principais */}
          <div className="grid grid-cols-3 gap-3">
            <div className={`p-3 rounded-lg border ${
              isLowStock && !item.isDeleted ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-slate-50 border-[#DDE3EA] text-slate-800'
            }`}>
              <div className="text-[10px] uppercase font-bold text-slate-400">Saldo Atual</div>
              <div className="text-lg font-bold font-mono mt-0.5">
                {item.currentStock} <span className="text-xs font-normal text-slate-500">un.</span>
              </div>
              <div className="text-[10px] mt-1 text-slate-500">
                Alerta mín: <span className="font-mono font-semibold">{item.minStockAlert} un.</span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-[#DDE3EA] text-slate-800">
              <div className="text-[10px] uppercase font-bold text-slate-400">Preço de Venda</div>
              <div className="text-lg font-bold font-mono text-cyan-900 mt-0.5">
                R$ {item.salePrice.toFixed(2)}
              </div>
              <div className="text-[10px] mt-1 text-slate-500">
                Custo: R$ {item.costPrice.toFixed(2)}
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-lg border border-[#DDE3EA] text-slate-800">
              <div className="text-[10px] uppercase font-bold text-slate-400">Margem Bruta</div>
              <div className="text-lg font-bold font-mono text-emerald-700 mt-0.5">
                +{marginPercent}%
              </div>
              <div className="text-[10px] mt-1 text-slate-500">
                Lucro: R$ {margin.toFixed(2)}/un
              </div>
            </div>
          </div>

          {/* Localização e Categoria */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 bg-white rounded-lg border border-[#DDE3EA] space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                <MapPin className="w-3.5 h-3.5 text-[#006282]" />
                <span>Localização Matriz São Luís</span>
              </div>
              <div className="font-semibold text-slate-900 font-mono text-[11px]">
                {item.locationBin}
              </div>
            </div>

            <div className="p-3 bg-white rounded-lg border border-[#DDE3EA] space-y-1">
              <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                <Tag className="w-3.5 h-3.5 text-[#006282]" />
                <span>Categoria de Produto</span>
              </div>
              <div className="font-semibold text-slate-900 text-[11px]">
                {item.category === 'REFIL' && 'Refil / Elemento Filtrante'}
                {item.category === 'PURIFICADOR' && 'Purificador de Água Completo'}
                {item.category === 'CONEXAO_MANGUEIRA' && 'Mangueira e Conexão Atóxica'}
                {item.category === 'PECA_REPOSICAO' && 'Peça de Reposição / Válvula'}
              </div>
            </div>
          </div>

          {/* Modelos Compatíveis */}
          <div className="p-3.5 bg-slate-50 rounded-lg border border-[#DDE3EA] space-y-2">
            <div className="font-bold text-slate-800 flex items-center justify-between">
              <span>Purificadores & Equipamentos Compatíveis</span>
              <span className="text-[10px] text-slate-400 font-normal">
                {item.compatibleModels.length} modelos mapeados
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {item.compatibleModels.map((m, idx) => (
                <span 
                  key={idx}
                  className="px-2.5 py-1 bg-white border border-[#DDE3EA] rounded-lg text-slate-700 font-medium text-[11px] shadow-2xs"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>

          {/* Painel RBAC Informativo de Exclusão */}
          <div className="p-3 bg-slate-100 rounded-lg border border-[#DDE3EA] text-[11px] text-slate-600 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-700">Seu Perfil Conectado:</span>
              <span className="font-bold text-slate-900 font-mono">
                {currentUser?.name} ({currentUser?.role})
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-700">Permissão de Exclusão (estoque.excluir):</span>
              {canDelete ? (
                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Autorizada (Admin / Estoquista)
                </span>
              ) : (
                <span className="text-slate-500 font-semibold flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-slate-400" /> Restrita a Administrador e Estoquista
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-[#DDE3EA] flex items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500">
            {!canDelete && !item.isDeleted && (
              <span className="text-slate-400 italic">
                *Opções de exclusão disponíveis apenas para Administrador e Estoquista.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Fechar
            </button>

            {/* BOTÃO EXCLUIR ITEM: Renderizado SOMENTE para Administrador e Estoquista */}
            {canDelete && !item.isDeleted && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeleteModal(item);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
                title="Excluir item do estoque (Soft Delete)"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir Item</span>
              </button>
            )}

            {/* BOTÃO RESTAURAR: Renderizado SOMENTE se desativado e usuário for Admin/Estoquista */}
            {canDelete && item.isDeleted && onRestoreItem && (
              <button
                type="button"
                onClick={() => {
                  onRestoreItem(item.id);
                  onClose();
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar Produto</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
