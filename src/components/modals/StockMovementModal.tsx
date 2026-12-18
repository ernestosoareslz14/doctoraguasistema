import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRightLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardCheck,
  BookmarkCheck,
  Package,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ensureDefaultLocations,
  getBalanceRecord,
  getStoreLocation,
} from '../../services/stockControlService';

export type StockOperationMode =
  | 'TRANSFERENCIA'
  | 'ENTRADA'
  | 'SAIDA'
  | 'RESERVA'
  | 'AJUSTE';

interface StockMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: StockOperationMode;
  initialStockItemId?: string;
  initialFromLocationId?: string;
  initialToLocationId?: string;
}

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'TRANSFERENCIA',
  initialStockItemId,
  initialFromLocationId,
  initialToLocationId,
}) => {
  const {
    stock,
    stockLocations,
    stockBalances,
    technicians,
    workOrders,
    registerStockEntryAction,
    registerStockExitAction,
    transferStockAction,
    reserveStockForWorkOrderAction,
    adjustStockInventoryAction,
  } = useApp();

  const activeItems = stock.filter((s) => !s.isDeleted);
  const locations = ensureDefaultLocations(stockLocations, technicians);
  const storeLoc = getStoreLocation(locations);
  const techLocs = locations.filter((l) => l.type === 'VEICULO_TECNICO');

  const [mode, setMode] = useState<StockOperationMode>(initialMode);
  const [stockItemId, setStockItemId] = useState<string>(
    initialStockItemId || activeItems[0]?.id || ''
  );
  const [fromLocationId, setFromLocationId] = useState<string>(
    initialFromLocationId || storeLoc?.id || locations[0]?.id || ''
  );
  const [toLocationId, setToLocationId] = useState<string>(
    initialToLocationId || techLocs[0]?.id || locations[1]?.id || storeLoc?.id || ''
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [newQuantity, setNewQuantity] = useState<number>(0);
  const [reason, setReason] = useState<string>('');
  const [documentRef, setDocumentRef] = useState<string>('');
  const [exitType, setExitType] = useState<'SAIDA_VENDA' | 'PERDA_AVARIA'>('SAIDA_VENDA');

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    if (initialStockItemId) setStockItemId(initialStockItemId);
    else if (!stockItemId && activeItems[0]) setStockItemId(activeItems[0].id);

    if (initialFromLocationId) setFromLocationId(initialFromLocationId);
    else if (storeLoc) setFromLocationId(storeLoc.id);

    if (initialToLocationId) setToLocationId(initialToLocationId);
    else if (techLocs[0]) setToLocationId(techLocs[0].id);

    setQuantity(1);
    setReason('');
    setDocumentRef('');
  }, [isOpen, initialMode, initialStockItemId, initialFromLocationId, initialToLocationId]);

  const currentBalance = getBalanceRecord(
    stockBalances,
    stockItemId,
    mode === 'ENTRADA' ? toLocationId : fromLocationId
  );

  useEffect(() => {
    if (mode === 'AJUSTE') {
      setNewQuantity(currentBalance.quantity);
    }
  }, [mode, stockItemId, fromLocationId, currentBalance.quantity]);

  if (!isOpen) return null;

  const openWorkOrders = workOrders.filter(
    (w) => w.status !== 'CONCLUIDA' && w.status !== 'CANCELADA'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let res: { success: boolean; message: string } = { success: false, message: '' };

    if (mode === 'ENTRADA') {
      res = registerStockEntryAction({
        stockItemId,
        toLocationId,
        quantity: Number(quantity),
        reason: reason || 'Entrada de mercadoria / reposição',
        documentRef: documentRef || undefined,
      });
    } else if (mode === 'SAIDA') {
      res = registerStockExitAction({
        stockItemId,
        fromLocationId,
        quantity: Number(quantity),
        type: exitType,
        reason: reason || (exitType === 'PERDA_AVARIA' ? 'Baixa por perda/avaria' : 'Saída manual / venda'),
        documentRef: documentRef || undefined,
      });
    } else if (mode === 'TRANSFERENCIA') {
      res = transferStockAction({
        stockItemId,
        fromLocationId,
        toLocationId,
        quantity: Number(quantity),
        reason: reason || undefined,
        documentRef: documentRef || undefined,
      });
    } else if (mode === 'RESERVA') {
      res = reserveStockForWorkOrderAction({
        stockItemId,
        stockLocationId: fromLocationId,
        quantity: Number(quantity),
        workOrderCode: documentRef || openWorkOrders[0]?.code || 'OS-RESERVA',
      });
    } else if (mode === 'AJUSTE') {
      res = adjustStockInventoryAction({
        stockItemId,
        stockLocationId: fromLocationId,
        newQuantity: Number(newQuantity),
        reason,
      });
    }

    if (res.success) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div
        className="bg-white w-full max-w-xl rounded-lg border border-[#DDE3EA] shadow-lg overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-[#DDE3EA] bg-slate-50 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#006282] text-white flex items-center justify-center shadow-xs">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#006282] bg-[#E6F4F8] px-2 py-0.5 rounded-full border border-[#B3DCE8]">
                Controle Multi-Local · Loja & Técnicos
              </span>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                Movimentação & Inventário de Estoque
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

        <div className="px-5 pt-4 flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
          {(
            [
              { id: 'TRANSFERENCIA', label: 'Transferir Loja ↔ Técnico', icon: ArrowRightLeft },
              { id: 'ENTRADA', label: 'Entrada', icon: ArrowDownToLine },
              { id: 'SAIDA', label: 'Saída', icon: ArrowUpFromLine },
              { id: 'RESERVA', label: 'Reservar OS', icon: BookmarkCheck },
              { id: 'AJUSTE', label: 'Inventário / Ajuste', icon: ClipboardCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                  mode === tab.id
                    ? 'bg-[#006282] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Produto / Refil / Peça *
            </label>
            <select
              value={stockItemId}
              onChange={(e) => setStockItemId(e.target.value)}
              className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
              required
            >
              {activeItems.map((item) => (
                <option key={item.id} value={item.id}>
                  [{item.sku}] {item.name} (Total: {item.currentStock} un.)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mode !== 'ENTRADA' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  {mode === 'TRANSFERENCIA'
                    ? 'Local de Origem *'
                    : mode === 'RESERVA'
                    ? 'Local da Reserva *'
                    : mode === 'AJUSTE'
                    ? 'Local Inventariado *'
                    : 'Local de Saída *'}
                </label>
                <select
                  value={fromLocationId}
                  onChange={(e) => setFromLocationId(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(mode === 'TRANSFERENCIA' || mode === 'ENTRADA') && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Local de Destino *
                </label>
                <select
                  value={toLocationId}
                  onChange={(e) => setToLocationId(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
                >
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-[#DDE3EA] flex items-center justify-between text-[11px]">
            <span className="text-slate-600">
              Saldo atual no local selecionado:
            </span>
            <div className="flex items-center gap-3 da-tabular font-semibold">
              <span className="text-slate-900">Físico: {currentBalance.quantity}</span>
              <span className="text-amber-700">Reservado: {currentBalance.reservedQty}</span>
              <span className="text-emerald-700">Disponível: {currentBalance.availableQty}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mode === 'AJUSTE' ? (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Nova Quantidade Contada *
                </label>
                <input
                  type="number"
                  min={0}
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(Number(e.target.value))}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs da-tabular font-bold"
                  required
                />
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Quantidade *
                </label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs da-tabular font-bold"
                  required
                />
              </div>
            )}

            {mode === 'RESERVA' ? (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Ordem de Serviço (OS) *
                </label>
                <select
                  value={documentRef}
                  onChange={(e) => setDocumentRef(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Selecionar OS ou informar código</option>
                  {openWorkOrders.map((os) => (
                    <option key={os.id} value={os.code}>
                      {os.code} — {os.customerName}
                    </option>
                  ))}
                </select>
              </div>
            ) : mode === 'SAIDA' ? (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Motivo / Tipo de Saída
                </label>
                <select
                  value={exitType}
                  onChange={(e) => setExitType(e.target.value as 'SAIDA_VENDA' | 'PERDA_AVARIA')}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
                >
                  <option value="SAIDA_VENDA">Saída Comercial / Balcão</option>
                  <option value="PERDA_AVARIA">Perda / Avaria / Descarte</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Documento / NF / OS (Opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ex: NF-4410 ou OS-2026-0849"
                  value={documentRef}
                  onChange={(e) => setDocumentRef(e.target.value)}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              {mode === 'AJUSTE' ? 'Justificativa Obrigatória do Inventário *' : 'Observação / Justificativa'}
            </label>
            <textarea
              rows={2}
              required={mode === 'AJUSTE'}
              placeholder={
                mode === 'AJUSTE'
                  ? 'Descreva o motivo da diferença encontrada na contagem física...'
                  : 'Ex: Abastecimento da rota diária do técnico ou reposição de fornecedor'
              }
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-[#006282] hover:bg-[#004d66] rounded-lg shadow-xs"
            >
              Confirmar Operação
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
