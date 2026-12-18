import React, { useState } from 'react';
import { 
  AlertTriangle, 
  Trash2, 
  X, 
  ShieldAlert, 
  ShieldCheck, 
  Package, 
  Info, 
  Clock, 
  CheckCircle2,
  FileText
} from 'lucide-react';
import { StockItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { validateStockDeletion } from '../../utils/stockApi';

interface DeleteStockItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: StockItem | null;
  onConfirm: (itemId: string, reason: string) => void;
}

export const DeleteStockItemModal: React.FC<DeleteStockItemModalProps> = ({
  isOpen,
  onClose,
  item,
  onConfirm,
}) => {
  const { workOrders, currentUser } = useApp();
  const [selectedReasonPreset, setSelectedReasonPreset] = useState<string>('Descontinuado pelo Fabricante');
  const [customReason, setCustomReason] = useState<string>('');

  if (!isOpen || !item) return null;

  // Validação em tempo real de dependências e reservas em OSs
  const validation = validateStockDeletion(item, workOrders);
  const isBlocked = validation.isBlockedByPending;

  const handleConfirm = () => {
    if (isBlocked) return;
    const finalReason = customReason.trim() 
      ? `${selectedReasonPreset}: ${customReason.trim()}`
      : selectedReasonPreset;
    onConfirm(item.id, finalReason);
    onClose();
  };

  const isEstoquista = currentUser?.role === 'ESTOQUISTA';
  const isAdmin = currentUser?.role === 'ADMIN';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        className="bg-white w-full max-w-lg rounded-lg border border-[#DDE3EA] shadow-lg overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className={`p-5 border-b flex items-start justify-between ${
          isBlocked ? 'bg-rose-50/80 border-rose-200' : 'bg-amber-50/80 border-amber-200'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
              isBlocked ? 'bg-rose-600 text-white shadow-xs' : 'bg-amber-600 text-white shadow-xs'
            }`}>
              {isBlocked ? <ShieldAlert className="w-5 h-5" /> : <Trash2 className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  isBlocked ? 'bg-rose-200 text-rose-800' : 'bg-amber-200 text-amber-900'
                }`}>
                  {isBlocked ? 'Bloqueio de Integridade' : 'Exclusão Lógica de Produto'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">RBAC estoque.excluir</span>
              </div>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                {isBlocked ? 'Exclusão Bloqueada por Pendências' : 'Confirmar Exclusão do Item'}
              </h2>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-white/80 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Cartão de Detalhes do Produto */}
          <div className="bg-slate-50 p-4 rounded-lg border border-[#DDE3EA]/90 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold font-mono text-cyan-800 uppercase tracking-wider bg-[#E6F4F8] px-2 py-0.5 rounded border border-[#B3DCE8]">
                  SKU: {item.sku}
                </span>
                <h3 className="text-sm font-bold text-slate-900 mt-1">
                  {item.name}
                </h3>
              </div>
              <span className="text-xs font-semibold px-2 py-1 rounded-md bg-slate-200 text-slate-700">
                {item.category}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DDE3EA] text-slate-600">
              <div>
                <div className="text-[10px] text-slate-400 uppercase font-medium">Estoque Atual</div>
                <div className="text-xs font-bold text-slate-900 font-mono">
                  {item.currentStock} un.
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase font-medium">Preço Venda</div>
                <div className="text-xs font-bold text-slate-900 font-mono">
                  R$ {item.salePrice.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 uppercase font-medium">Localização</div>
                <div className="text-xs font-semibold text-slate-800 truncate" title={item.locationBin}>
                  {item.locationBin}
                </div>
              </div>
            </div>
          </div>

          {/* Bloqueio se houver reservas pendentes */}
          {isBlocked ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg space-y-3">
              <div className="flex items-start gap-2.5 text-rose-800">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <strong className="block text-rose-900 font-semibold">
                    Este item não pode ser excluído no momento
                  </strong>
                  <p className="text-[11px] text-rose-700 leading-relaxed">
                    Existem <strong>{validation.pendingWorkOrders.length} Ordem(ns) de Serviço ativas</strong> vinculadas a este produto. Para garantir a rastreabilidade e integridade do atendimento aos clientes em São Luís, a exclusão é proibida enquanto houver reservas pendentes.
                  </p>
                </div>
              </div>

              {/* Lista das OS vinculadas */}
              <div className="bg-white rounded-lg p-3 border border-rose-200/80 space-y-2">
                <div className="text-[10px] font-bold text-rose-900 uppercase tracking-wider flex items-center justify-between">
                  <span>Ordens de Serviço Pendentes</span>
                  <span>Qtd Reservada</span>
                </div>
                {validation.pendingWorkOrders.map((po) => (
                  <div key={po.orderId} className="flex items-center justify-between py-1 border-b border-rose-100 last:border-b-0 text-[11px]">
                    <div>
                      <span className="font-mono font-bold text-rose-950">{po.orderNumber}</span>
                      <span className="ml-2 px-1.5 py-0.5 bg-rose-100 text-rose-800 rounded text-[9px] font-semibold">
                        {po.status}
                      </span>
                      <div className="text-[10px] text-slate-500">{po.customerName}</div>
                    </div>
                    <span className="font-mono font-bold text-rose-700">{po.quantity} un</span>
                  </div>
                ))}
              </div>

              <div className="p-2.5 bg-rose-100/60 rounded-lg text-[10px] text-rose-900 flex items-center gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 text-rose-700" />
                <span>Para desativar este produto, conclua ou cancele as ordens de serviço acima ou substitua o material por outro refil compatível.</span>
              </div>
            </div>
          ) : (
            <>
              {/* Informativo de Soft Delete */}
              <div className="p-3.5 bg-[#E6F4F8]/80 border border-[#B3DCE8] rounded-lg space-y-1.5 text-cyan-900">
                <div className="flex items-center gap-2 font-semibold text-xs text-cyan-950">
                  <ShieldCheck className="w-4 h-4 text-[#006282] shrink-0" />
                  <span>Exclusão Lógica com Preservação de Histórico</span>
                </div>
                <p className="text-[11px] text-cyan-800 leading-relaxed">
                  O produto será marcado como <strong>Desativado</strong>. Ele deixará de aparecer na lista de vendas e criação de novas OSs, mas <strong>todo o histórico de movimentações, trocas passadas e notas fiscais será preservado com segurança</strong> no PostgreSQL.
                </p>
              </div>

              {/* Motivo da Exclusão */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800">
                  Motivo da Desativação / Exclusão <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedReasonPreset}
                  onChange={(e) => setSelectedReasonPreset(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-[#006282]"
                >
                  <option value="Descontinuado pelo Fabricante">Descontinuado pelo Fabricante</option>
                  <option value="Substituído por Novo Modelo de Filtro">Substituído por Novo Modelo de Filtro</option>
                  <option value="Item Obsoleto / Fora de Linha">Item Obsoleto / Fora de Linha</option>
                  <option value="Ajuste de Catálogo / Erro de Cadastro">Ajuste de Catálogo / Erro de Cadastro</option>
                  <option value="Estoque Esgotado Definitivamente">Estoque Esgotado Definitivamente</option>
                  <option value="Outro Motivo">Outro Motivo (especificar abaixo)</option>
                </select>

                <input
                  type="text"
                  placeholder="Observação complementar (opcional)..."
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#006282]"
                />
              </div>

              {/* Auditoria Info */}
              <div className="p-3 bg-slate-100 rounded-lg border border-[#DDE3EA] text-[10px] text-slate-600 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Responsável pela Ação:</span>
                  <span className="font-bold text-cyan-800 font-mono">
                    {currentUser?.name} ({currentUser?.role})
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>Trilha de Auditoria:</span>
                  <span>Registrada automaticamente no banco</span>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-[#DDE3EA] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
          >
            {isBlocked ? 'Fechar' : 'Cancelar'}
          </button>

          {!isBlocked && (
            <button
              type="button"
              onClick={handleConfirm}
              className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Confirmar Exclusão Lógica</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
