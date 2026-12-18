import React, { useState } from 'react';
import { 
  Droplets, 
  Calendar, 
  FileText, 
  Wrench, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Download, 
  Plus, 
  MapPin, 
  ShieldCheck, 
  Phone,
  QrCode,
  Sparkles,
  ArrowRight,
  Activity,
  Check
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { downloadTechnicalReportPdf } from '../../utils/technicalReportPdf';
import { downloadQuotePdf } from '../../utils/commercialPdf';

export const ClientPortalView: React.FC = () => {
  const { 
    currentUser, 
    purifiers, 
    filterReplacements, 
    workOrders, 
    quotes,
    updateQuoteStatus,
    addWorkOrder,
    technicians,
    showToast 
  } = useApp();

  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [requestServiceType, setRequestServiceType] = useState('TROCA_REFIL');
  const [requestNotes, setRequestNotes] = useState('');
  const [selectedPurifierId, setSelectedPurifierId] = useState('');

  // Identificação do cliente logado
  const clientName = currentUser?.name || 'Camila Ribeiro';
  
  // Equipamentos do cliente logado (busca por nome ou id)
  const clientPurifiers = purifiers.filter(p => 
    p.customerName.toLowerCase().includes('camila') || 
    p.customerId === currentUser?.id ||
    p.customerName.toLowerCase().includes(clientName.toLowerCase().split(' ')[0])
  );

  // Trocas de refil do cliente
  const clientReplacements = filterReplacements.filter(f => 
    f.customerName.toLowerCase().includes('camila') || 
    f.customerName.toLowerCase().includes(clientName.toLowerCase().split(' ')[0])
  );

  // Ordens de serviço do cliente
  const clientOrders = workOrders.filter(w => 
    w.customerName.toLowerCase().includes('camila') || 
    w.customerName.toLowerCase().includes(clientName.toLowerCase().split(' ')[0])
  );

  // Orçamentos do cliente
  const clientQuotes = quotes.filter(q =>
    (currentUser?.customerId && q.customerId === currentUser.customerId) ||
    q.customerName.toLowerCase().includes(clientName.toLowerCase().split(' ')[0])
  );

  const handleSendServiceRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const orderNumber = `OS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const targetPurifier = clientPurifiers.find(p => p.id === selectedPurifierId) || clientPurifiers[0];
    const tech = technicians[0];

    addWorkOrder({
      code: orderNumber,
      customerName: clientName,
      customerPhone: currentUser?.phone || '(98) 98844-0011',
      district: targetPurifier?.addressDistrict || 'Ponta d\'Areia',
      address: targetPurifier?.addressStreet || 'Av. dos Holandeses, 100',
      purifierId: targetPurifier?.id,
      purifierInfo: targetPurifier ? `${targetPurifier.brand} ${targetPurifier.model}` : 'Purificador Soft Star 220V',
      type: requestServiceType as any,
      status: 'AGENDADA',
      priority: 'ALTA',
      scheduledDate: 'Hoje',
      scheduledTimeWindow: '14:00 - 16:30',
      assignedTechId: tech?.id || 'tech-01',
      assignedTechName: tech?.name || 'Carlos Eduardo Mendes',
      description: `Chamado aberto diretamente pelo Portal do Cliente: ${requestNotes || 'Solicitação de visita preventiva ou troca de refil.'}`,
      totalAmount: 180.00,
    });

    setIsRequestModalOpen(false);
    setRequestNotes('');
    showToast(`Solicitação registrada com sucesso! Ordem de Serviço ${orderNumber} criada. Entraremos em contato via WhatsApp.`, 'success');
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Banner de Boas-Vindas ao Cliente */}
      <div className="bg-gradient-to-r from-[#0a1b30] via-[#0f2d52] to-[#0d3b66] text-white rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden border border-cyan-500/20">
        <div className="absolute right-0 top-0 bottom-0 w-80 opacity-20 pointer-events-none">
          <svg className="w-full h-full" viewBox="0 0 200 200" fill="none">
            <path d="M50 150 C 80 50, 150 120, 200 50 L 200 200 L 50 200 Z" fill="#00e5ff" />
          </svg>
        </div>

        <div className="relative z-10 space-y-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/30 text-cyan-300 da-tabular text-[10px] font-bold border border-cyan-400/40 uppercase tracking-wider">
              Área Exclusiva do Cliente
            </span>
            <span className="text-[11px] text-slate-300">São Luís – MA</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Olá, {clientName}! 👋
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 max-w-xl leading-relaxed">
            Bem-vindo(a) ao seu Portal Doctor Água. Acompanhe a pureza da água da sua residência/empresa, a saúde dos elementos filtrantes e abra chamados técnicos prioritários.
          </p>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={() => setIsRequestModalOpen(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-500 hover:to-cyan-600 text-slate-950 font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/30 transition-all flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Solicitar Visita Técnica / Troca de Refil</span>
            </button>
            <a
              href="https://wa.me/5598988000000"
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2.5 bg-slate-900/60 hover:bg-slate-900 text-white font-semibold text-xs rounded-xl border border-slate-700 transition-colors flex items-center gap-2"
            >
              <Phone className="w-4 h-4 text-emerald-400" />
              <span>Falar com DoctorBot no WhatsApp</span>
            </a>
          </div>
        </div>
      </div>

      {/* Grid: Meus Purificadores & Saúde do Refil */}
      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Droplets className="w-4 h-4 text-cyan-600" />
          <span>Meus Purificadores Instalados</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clientPurifiers.length > 0 ? (
            clientPurifiers.map((p) => {
              const isAlert = p.filterStatus === 'ALERTA_30_DIAS' || p.filterStatus === 'ALERTA_15_DIAS';
              const isExpired = p.filterStatus === 'VENCIDO';

              return (
                <div key={p.id} className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4 hover:border-cyan-400/50 transition-all">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-[10px] font-bold text-cyan-700 uppercase tracking-wider da-tabular">
                        {p.brand} · {p.voltage}
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{p.model}</h3>
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{p.locationInProperty || 'Ponta d\'Areia, São Luís'}</span>
                      </div>
                    </div>

                    <span className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border ${
                      isExpired
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : isAlert
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}>
                      {p.filterStatus === 'VENCIDO' ? 'Refil Vencido' : isAlert ? 'Troca em 15 Dias' : 'Refil em Dia'}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-2 text-xs">
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Elemento Filtrante Homologado:</span>
                      <span className="font-semibold text-slate-900">{p.refillModel || 'Refil Original 2X Everest Soft'}</span>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Próxima Troca Programada:</span>
                      <span className="font-bold text-cyan-800 da-tabular">{p.nextReplacementDate}</span>
                    </div>
                    <div className="flex justify-between items-center text-slate-600">
                      <span>Ciclo Preventivo de Troca:</span>
                      <span className="font-medium text-slate-800">{p.cycleMonths} meses (Padrão São Luís)</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400 da-tabular">Nº Série: {p.serialNumber}</span>
                    <button
                      onClick={() => {
                        setSelectedPurifierId(p.id);
                        setRequestServiceType('TROCA_REFIL');
                        setIsRequestModalOpen(true);
                      }}
                      className="text-xs font-bold text-cyan-700 hover:text-cyan-800 flex items-center gap-1 cursor-pointer"
                    >
                      <span>Agendar Troca</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 text-center space-y-2 col-span-2">
              <Droplets className="w-8 h-8 text-cyan-600 mx-auto" />
              <div className="text-sm font-bold text-slate-900">Purificador Soft Star 220V</div>
              <p className="text-xs text-slate-500">
                Instalado na Copa / Cozinha · Ponta d'Areia · Próxima troca em 15 dias
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Histórico de Atendimentos & Laudos de Qualidade da Água */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Wrench className="w-4 h-4 text-cyan-600" />
          <span>Histórico de Visitas e Laudos de Água (TDS ppm)</span>
        </h2>

        <div className="divide-y divide-slate-100 text-xs">
          {clientOrders.length > 0 ? (
            clientOrders.map(order => (
              <div key={order.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="da-tabular font-bold text-cyan-800">{order.code}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-900">{order.type.replace('_', ' ')}</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {order.status}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px]">{order.description}</p>
                  <div className="flex items-center gap-3 text-[10px] text-slate-500 pt-0.5">
                    <span>Técnico: {order.assignedTechName || 'Carlos Eduardo Mendes'}</span>
                    <span>·</span>
                    <span>Data: {order.scheduledDate}</span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-slate-900 da-tabular">
                    R$ {order.totalAmount.toFixed(2).replace('.', ',')}
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await downloadTechnicalReportPdf(order);
                        showToast(`Laudo técnico da ${order.code} baixado em PDF!`, 'success');
                      } catch {
                        showToast('Não foi possível gerar o PDF do laudo técnico.', 'error');
                      }
                    }}
                    className="text-[11px] text-cyan-700 hover:underline flex items-center justify-end gap-1 mt-0.5 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Baixar Laudo PDF</span>
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-4 text-center text-slate-400">
              Nenhuma ordem de serviço anterior registrada para este endereço.
            </div>
          )}
        </div>
      </div>

      {/* Meus Orçamentos & Propostas */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#006282]" />
          <span>Meus Orçamentos & Propostas ({clientQuotes.length})</span>
        </h2>

        <div className="divide-y divide-slate-100 text-xs">
          {clientQuotes.length === 0 ? (
            <div className="py-4 text-center text-slate-400">
              Nenhum orçamento enviado para sua conta no momento.
            </div>
          ) : (
            clientQuotes.map((q) => (
              <div key={q.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#006282] da-tabular">{q.code}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800">
                      {q.status}
                    </span>
                  </div>
                  <div className="text-slate-600">
                    {q.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}
                  </div>
                  <div className="text-[10px] text-slate-400 da-tabular">
                    Validade: {q.validUntil} · Total: <strong>R$ {q.totalAmount.toFixed(2)}</strong>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadQuotePdf(q)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-semibold flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" />
                    PDF
                  </button>
                  {(q.status === 'ENVIADO' || q.status === 'EM_NEGOCIACAO') && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateQuoteStatus(q.id, 'APROVADO')}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold"
                      >
                        Aprovar
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQuoteStatus(q.id, 'RECUSADO')}
                        className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg font-semibold"
                      >
                        Recusar
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Faturas e Boletos Disponíveis */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <FileText className="w-4 h-4 text-cyan-600" />
          <span>Faturas & Boletos Disponíveis</span>
        </h2>

        <div className="p-4 bg-slate-50 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1 text-xs">
            <div className="font-bold text-slate-900 flex items-center gap-2">
              <span>Fatura Mensalidade Purificador Soft Star (Novembro/2026)</span>
              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded">Pago via PIX</span>
            </div>
            <div className="text-slate-500 text-[11px]">
              Vencimento: 10/11/2026 · Valor: R$ 180,00 · Doctor Água São Luís
            </div>
          </div>

          <button
            onClick={() => showToast('Recibo de pagamento oficial enviado para seu e-mail cadastrado!', 'success')}
            className="px-3 py-1.5 bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-600" />
            <span>Baixar Recibo PIX</span>
          </button>
        </div>
      </div>

      {/* Modal: Solicitação de Atendimento */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">Solicitar Visita Técnica</h3>
              <button onClick={() => setIsRequestModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSendServiceRequest} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Tipo de Atendimento Desejado</label>
                <select
                  value={requestServiceType}
                  onChange={(e) => setRequestServiceType(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none bg-slate-50 font-bold"
                >
                  <option value="TROCA_REFIL">Troca Preventiva de Refil (Semestral)</option>
                  <option value="HIGIENIZACAO_PREVENTIVA">Higienização Completa e Sanitização</option>
                  <option value="MANUTENCAO_CORRETIVA">Manutenção Corretiva (Água não gela / Vazamento)</option>
                  <option value="TESTE_QUALIDADE_AGUA">Teste Laboratorial / Aferição TDS ppm</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Observações ou Melhor Horário</label>
                <textarea
                  rows={3}
                  value={requestNotes}
                  onChange={(e) => setRequestNotes(e.target.value)}
                  placeholder="Ex: Preferência no turno da manhã no condomínio..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRequestModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-bold bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl shadow-xs cursor-pointer"
                >
                  Confirmar Solicitação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
