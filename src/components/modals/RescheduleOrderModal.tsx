import React, { useState } from 'react';
import { 
  X, 
  Calendar, 
  Clock, 
  Wrench, 
  AlertTriangle, 
  CheckCircle2, 
  MapPin, 
  User, 
  AlertCircle 
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkOrder } from '../../types';

interface RescheduleOrderModalProps {
  order: WorkOrder | null;
  isOpen: boolean;
  onClose: () => void;
}

export const RescheduleOrderModal: React.FC<RescheduleOrderModalProps> = ({
  order,
  isOpen,
  onClose
}) => {
  const { technicians, rescheduleWorkOrder, cancelScheduledService, workOrders } = useApp();

  const [date, setDate] = useState('Hoje');
  const [timeWindow, setTimeWindow] = useState('09:00 - 10:30');
  const [selectedTechId, setSelectedTechId] = useState('');
  const [actionType, setActionType] = useState<'REAGENDAR' | 'CANCELAR'>('REAGENDAR');
  const [cancelReason, setCancelReason] = useState('');

  // Sincronizar estado inicial quando o modal abre
  React.useEffect(() => {
    if (order) {
      setDate(order.scheduledDate || 'Hoje');
      setTimeWindow(order.scheduledTimeWindow || '09:00 - 10:30');
      setSelectedTechId(order.assignedTechId || (technicians[0]?.id || ''));
      setActionType('REAGENDAR');
      setCancelReason('');
    }
  }, [order, technicians]);

  if (!isOpen || !order) return null;

  // Checar se há conflito de horário no destino escolhido
  const selectedTech = technicians.find(t => t.id === selectedTechId);
  const hasConflict = workOrders.some(w => 
    w.id !== order.id &&
    w.assignedTechId === selectedTechId &&
    w.scheduledDate.toLowerCase() === date.toLowerCase() &&
    w.scheduledTimeWindow === timeWindow &&
    w.status !== 'CANCELADA' &&
    w.status !== 'CONCLUIDA'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (actionType === 'CANCELAR') {
      if (!cancelReason.trim()) {
        alert('Por favor, informe a justificativa do cancelamento.');
        return;
      }
      cancelScheduledService(order.id, cancelReason);
      onClose();
      return;
    }

    rescheduleWorkOrder(
      order.id,
      date,
      timeWindow,
      selectedTechId,
      selectedTech?.name
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-lg w-full shadow-lg border border-[#DDE3EA] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-[#0e2238] text-white p-5 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-cyan-400">{order.code}</span>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#006282]/20 text-cyan-300 border border-[#006282]/30">
                {order.district}
              </span>
            </div>
            <h3 className="font-bold text-base text-white mt-1">
              {actionType === 'CANCELAR' ? 'Cancelar Atendimento' : 'Reagendar / Atribuir Atendimento'}
            </h3>
            <p className="text-xs text-slate-300 mt-0.5 truncate max-w-sm">
              {order.customerName} · {order.address}
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {/* Alternador de Ação: Reagendar vs Cancelar */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setActionType('REAGENDAR')}
              className={`py-2 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 ${
                actionType === 'REAGENDAR'
                  ? 'bg-white text-[#006282] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Reagendar / Alterar</span>
            </button>

            <button
              type="button"
              onClick={() => setActionType('CANCELAR')}
              className={`py-2 rounded-lg font-bold transition-all flex items-center justify-center gap-1.5 ${
                actionType === 'CANCELAR'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-rose-600 hover:bg-rose-50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Cancelar Serviço</span>
            </button>
          </div>

          {actionType === 'REAGENDAR' ? (
            <>
              {/* Alerta de Conflito de Horário */}
              {hasConflict && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-amber-900 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block text-[11px]">Conflito de Horário Detectado!</span>
                    <p className="text-[10px] text-amber-800 leading-relaxed">
                      O técnico <strong>{selectedTech?.name}</strong> já possui outro atendimento agendado para o mesmo turno ({timeWindow}). Confirme apenas se for atendimento em equipe ou selecione outro horário.
                    </p>
                  </div>
                </div>
              )}

              {/* Data do Atendimento */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#006282]" />
                  <span>Data Programada</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['Hoje', 'Amanhã', 'Sábado'].map(d => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDate(d)}
                      className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all ${
                        date === d 
                          ? 'bg-[#E6F4F8] border-[#006282] text-cyan-800 shadow-xs' 
                          : 'bg-white border-[#DDE3EA] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              {/* Janela de Horário */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#006282]" />
                  <span>Janela de Atendimento (Turno)</span>
                </label>
                <select
                  value={timeWindow}
                  onChange={e => setTimeWindow(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                >
                  <option value="09:00 - 10:30">09:00 - 10:30 (Manhã 1)</option>
                  <option value="11:00 - 12:30">11:00 - 12:30 (Manhã 2)</option>
                  <option value="14:30 - 16:00">14:30 - 16:00 (Tarde 1)</option>
                  <option value="16:00 - 17:30">16:00 - 17:30 (Tarde 2)</option>
                  <option value="17:30 - 19:00">17:30 - 19:00 (Final do Dia)</option>
                </select>
              </div>

              {/* Técnico Responsável */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-[#006282]" />
                  <span>Técnico Responsável</span>
                </label>
                <select
                  value={selectedTechId}
                  onChange={e => setSelectedTechId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282]"
                >
                  {technicians.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} — Moto: {t.vehicle} ({t.currentDistrict})
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <label className="font-bold text-slate-700 block">
                Motivo do Cancelamento (Obrigatório para Auditoria)
              </label>
              <textarea
                rows={3}
                required
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="Ex: Cliente solicitou reagendamento para próxima semana devido a viagem..."
                className="w-full p-2.5 bg-slate-50 border border-[#DDE3EA] rounded-lg text-xs text-slate-800 focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
              />
            </div>
          )}

          {/* Footer Buttons */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs transition-colors"
            >
              Voltar
            </button>

            <button
              type="submit"
              className={`px-4 py-2 font-bold text-white rounded-lg text-xs shadow-xs transition-colors flex items-center gap-1.5 ${
                actionType === 'CANCELAR'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{actionType === 'CANCELAR' ? 'Confirmar Cancelamento' : 'Salvar Reagendamento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
