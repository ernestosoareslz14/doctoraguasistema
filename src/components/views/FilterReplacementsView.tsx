import React, { useState } from 'react';
import { 
  RotateCw, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  Send, 
  Calendar, 
  Search, 
  Filter, 
  Plus, 
  MessageSquare, 
  MapPin,
  Droplets,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FilterStatus } from '../../types';

export const FilterReplacementsView: React.FC = () => {
  const { 
    filterReplacements, 
    triggerWhatsAppReminder, 
    setIsNewOrderModalOpen,
    searchQuery,
    showToast,
    hasPermission
  } = useApp();

  const canCreateOrder = hasPermission('ordens_servico', 'canCreate');
  const canSendWhatsApp = hasPermission('ia_whatsapp', 'canCreate') || hasPermission('trocas_filtros', 'canEdit');

  const [statusFilter, setStatusFilter] = useState<'ALL' | FilterStatus>('ALL');
  const [selectedForWhatsApp, setSelectedForWhatsApp] = useState<string | null>(null);

  const filtered = filterReplacements.filter(item => {
    const matchesSearch = 
      item.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.customerDistrict.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.purifierModel.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.refillModel.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const previewItem = filterReplacements.find(f => f.id === selectedForWhatsApp);

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Módulo */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-700 font-semibold uppercase tracking-wider">
            <RotateCw className="w-3.5 h-3.5 text-cyan-600" />
            Coração Operacional Doctor Água · Ciclos de 6 a 12 Meses
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Gestão Preditiva de Trocas de Filtros
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Monitoramento da vida útil do elemento filtrante por bairro em São Luís, prevenindo perda de qualidade da água e maximizando a retenção de clientes.
          </p>
        </div>

        {canCreateOrder && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsNewOrderModalOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agendar Nova Troca</span>
            </button>
          </div>
        )}
      </div>

      {/* Segmented Filter Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 rounded-lg">
          <button
            onClick={() => setStatusFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              statusFilter === 'ALL'
                ? 'bg-white text-slate-900 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos ({filterReplacements.length})
          </button>
          <button
            onClick={() => setStatusFilter('VENCIDO')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              statusFilter === 'VENCIDO'
                ? 'bg-white text-rose-700 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vencidos ({filterReplacements.filter(f => f.status === 'VENCIDO').length})
          </button>
          <button
            onClick={() => setStatusFilter('ALERTA_30_DIAS')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              statusFilter === 'ALERTA_30_DIAS'
                ? 'bg-white text-amber-700 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Alerta 30 Dias ({filterReplacements.filter(f => f.status === 'ALERTA_30_DIAS').length})
          </button>
          <button
            onClick={() => setStatusFilter('EM_DIA')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${
              statusFilter === 'EM_DIA'
                ? 'bg-white text-emerald-700 shadow-xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Em Dia ({filterReplacements.filter(f => f.status === 'EM_DIA').length})
          </button>
        </div>

        <div className="text-xs text-slate-500">
          Mostrando <span className="font-semibold text-slate-800">{filtered.length}</span> registros em São Luís
        </div>
      </div>

      {/* Lista de Trocas */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 font-medium">
                <th className="py-3 px-4">Cliente / Bairro</th>
                <th className="py-3 px-4">Purificador & Refil Exato</th>
                <th className="py-3 px-4">Última Substituição</th>
                <th className="py-3 px-4">Próxima Troca</th>
                <th className="py-3 px-4">Status de Saúde</th>
                <th className="py-3 px-4">DoctorBot WhatsApp</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(item => (
                <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-slate-900">{item.customerName}</div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span>{item.customerDistrict} · {item.customerPhone}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-slate-800 font-medium">{item.purifierBrand} {item.purifierModel}</div>
                    <div className="text-[11px] text-cyan-700 font-mono mt-0.5">{item.refillModel}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-600">
                    {item.lastChangedDate}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-900 font-semibold">
                    {item.scheduledDate}
                  </td>
                  <td className="py-3.5 px-4">
                    {item.status === 'VENCIDO' && (
                      <span className="text-rose-700 font-semibold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                        Vencido ({Math.abs(item.daysRemaining)} dias atrás)
                      </span>
                    )}
                    {item.status === 'ALERTA_30_DIAS' && (
                      <span className="text-amber-700 font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        Vence em {item.daysRemaining} dias
                      </span>
                    )}
                    {item.status === 'EM_DIA' && (
                      <span className="text-emerald-700 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Em dia ({item.daysRemaining} dias restantes)
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    {item.whatsappNotified ? (
                      <span className="text-emerald-600 font-medium flex items-center gap-1 text-[11px]">
                        <CheckCircle2 className="w-3 h-3" />
                        Notificação enviada
                      </span>
                    ) : canSendWhatsApp ? (
                      <button
                        onClick={() => setSelectedForWhatsApp(item.id)}
                        className="text-cyan-700 hover:text-cyan-800 font-medium hover:underline flex items-center gap-1 text-[11px]"
                      >
                        <Send className="w-3 h-3 text-cyan-600" />
                        Prévia & Disparo
                      </button>
                    ) : (
                      <span className="text-slate-400 text-[11px]">Pendente</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {canCreateOrder && (
                      <button
                        onClick={() => setIsNewOrderModalOpen(true)}
                        className="px-2.5 py-1 text-xs font-semibold text-cyan-700 hover:bg-cyan-50 rounded transition-colors whitespace-nowrap"
                      >
                        Despachar OS
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal / Dialog de Prévia do WhatsApp DoctorBot */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Disparo DoctorBot WhatsApp</h3>
                  <p className="text-[11px] text-slate-500">Integração oficial WhatsApp Cloud API</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedForWhatsApp(null)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs text-slate-600">
                Destinatário: <span className="font-semibold text-slate-800">{previewItem.customerName}</span> ({previewItem.customerPhone})
              </div>
              <div className="text-xs text-slate-600">
                Bairro: <span className="font-medium text-slate-800">{previewItem.customerDistrict}</span> · Purificador: <span className="font-medium">{previewItem.purifierModel}</span>
              </div>
            </div>

            {/* Balão WhatsApp simulado */}
            <div className="p-4 bg-emerald-50/60 border border-emerald-200/70 rounded-xl space-y-2 text-xs text-slate-800 font-sans leading-relaxed">
              <div className="font-semibold text-emerald-800 flex items-center gap-1.5">
                <Droplets className="w-3.5 h-3.5 text-cyan-600" />
                Doctor Água — Saúde e Pureza em São Luís
              </div>
              <p>
                Olá, <strong>{previewItem.customerName}</strong>! Tudo bem?
              </p>
              <p>
                Aqui é a equipe de qualidade da <strong>Doctor Água</strong>. Identificamos que o elemento filtrante do seu purificador <strong>{previewItem.purifierBrand} {previewItem.purifierModel}</strong> atingiu o ciclo semestral de validade (Previsão: {previewItem.scheduledDate}).
              </p>
              <p>
                Para garantir água 100% livre de cloro, partículas e impurezas na sua residência no bairro <strong>{previewItem.customerDistrict}</strong>, nosso técnico já pode realizar a substituição do refil <em>{previewItem.refillModel}</em> com assepsia completa inclusa.
              </p>
              <p className="text-slate-600 italic">
                Responda com o melhor dia e turno (manhã ou tarde) para confirmarmos seu agendamento!
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setSelectedForWhatsApp(null)}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  triggerWhatsAppReminder(previewItem.id);
                  setSelectedForWhatsApp(null);
                }}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Confirmar Envio pelo DoctorBot</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
