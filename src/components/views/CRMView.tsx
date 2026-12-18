import React, { useState, useMemo } from 'react';
import { 
  Users, 
  Plus, 
  ArrowRight, 
  ArrowLeft, 
  DollarSign, 
  TrendingUp, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Sparkles, 
  Phone, 
  MapPin, 
  Trash2, 
  Filter, 
  Search,
  X,
  Building,
  Droplets
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CRMStage, CRMOpportunity } from '../../types';

interface StageColumn {
  id: CRMStage;
  label: string;
  color: string;
  badgeBg: string;
}

const STAGES: StageColumn[] = [
  { id: 'PROSPECCAO', label: 'Prospecção Inicial', color: 'border-slate-300 text-slate-700', badgeBg: 'bg-slate-100 text-slate-700' },
  { id: 'DIAGNOSTICO_AGUA', label: 'Diagnóstico & TDS', color: 'border-blue-300 text-blue-700', badgeBg: 'bg-blue-100 text-blue-700' },
  { id: 'PROPOSTA', label: 'Proposta Comercial', color: 'border-[#006282] text-[#006282]', badgeBg: 'bg-cyan-100 text-cyan-800' },
  { id: 'CONTRATO_LOCACAO', label: 'Contrato & Minuta', color: 'border-purple-300 text-purple-700', badgeBg: 'bg-purple-100 text-purple-800' },
  { id: 'FECHADO_GANHO', label: 'Fechado Ganho 🎉', color: 'border-emerald-300 text-emerald-700', badgeBg: 'bg-emerald-100 text-emerald-800' },
];

export const CRMView: React.FC = () => {
  const { 
    crmOpportunities, 
    addCRMOpportunity, 
    updateCRMOpportunityStage, 
    deleteCRMOpportunity,
    predictiveRecommendations,
    setCurrentModule, 
    showToast,
    hasPermission 
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [isNewOppModalOpen, setIsNewOppModalOpen] = useState(false);
  const [lossModalOpp, setLossModalOpp] = useState<CRMOpportunity | null>(null);
  const [lossReason, setLossReason] = useState<NonNullable<CRMOpportunity['lossReason']>>('PRECO');
  const [lossNotes, setLossNotes] = useState('');
  const [lossReasonsMap, setLossReasonsMap] = useState<Record<string, { reason: string; notes: string }>>(() => {
    try {
      const raw = localStorage.getItem('da360_crm_loss_reasons');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  // Form State
  const [formData, setFormData] = useState({
    customerName: '',
    contactPerson: '',
    phone: '',
    email: '',
    district: 'Jardim Renascença',
    stage: 'PROSPECCAO' as CRMStage,
    expectedValue: '1500.00',
    monthlyRecurringValue: '120.00',
    source: 'WHATSAPP' as 'WHATSAPP' | 'INDICACAO' | 'SITE' | 'INSTAGRAM' | 'BALCAO',
    waterQualityIssue: 'Gosto residual de cloro e turbidez na água de rede',
    suggestedModel: 'Soft Star Refrigerado',
    priority: 'MEDIA' as 'ALTA' | 'MEDIA' | 'BAIXA',
    notes: '',
  });

  const canCreate = hasPermission('crm', 'canCreate');
  const canEdit = hasPermission('crm', 'canEdit');
  const canDelete = hasPermission('crm', 'canDelete');

  // KPI Metrics
  const metrics = useMemo(() => {
    const totalPipelineValue = crmOpportunities.reduce((acc, curr) => acc + (curr.expectedValue || curr.estimatedValue || 0), 0);
    const totalMRR = crmOpportunities.reduce((acc, curr) => acc + (curr.monthlyRecurringValue || curr.monthlyRentalValue || 0), 0);
    const wonCount = crmOpportunities.filter(c => c.stage === 'FECHADO_GANHO').length;
    const activeCount = crmOpportunities.filter(c => c.stage !== 'FECHADO_GANHO' && c.stage !== 'FECHADO_PERDIDO').length;
    const winRate = crmOpportunities.length > 0 ? (wonCount / crmOpportunities.length) * 100 : 0;

    return {
      totalPipelineValue,
      totalMRR,
      wonCount,
      activeCount,
      winRate,
    };
  }, [crmOpportunities]);

  // Stage Advancement
  const advanceStage = (id: string, currentStage: CRMStage) => {
    const stageIndex = STAGES.findIndex(s => s.id === currentStage);
    if (stageIndex < STAGES.length - 1) {
      const nextStage = STAGES[stageIndex + 1].id;
      updateCRMOpportunityStage(id, nextStage);
    }
  };

  const regressedStage = (id: string, currentStage: CRMStage) => {
    const stageIndex = STAGES.findIndex(s => s.id === currentStage);
    if (stageIndex > 0) {
      const prevStage = STAGES[stageIndex - 1].id;
      updateCRMOpportunityStage(id, prevStage);
    }
  };

  // Handle Form Submit
  const handleSaveOpportunity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.customerName.trim()) {
      showToast('Informe o nome do lead / cliente.', 'alert');
      return;
    }

    addCRMOpportunity({
      customerName: formData.customerName,
      contactPerson: formData.contactPerson || formData.customerName,
      phone: formData.phone || '(98) 98800-0000',
      email: formData.email,
      district: formData.district,
      stage: formData.stage,
      expectedValue: parseFloat(formData.expectedValue) || 1500,
      monthlyRecurringValue: parseFloat(formData.monthlyRecurringValue) || 120,
      source: formData.source,
      waterQualityIssue: formData.waterQualityIssue,
      suggestedModel: formData.suggestedModel,
      priority: formData.priority,
      notes: formData.notes,
    });

    setIsNewOppModalOpen(false);
    setFormData({
      customerName: '',
      contactPerson: '',
      phone: '',
      email: '',
      district: 'Jardim Renascença',
      stage: 'PROSPECCAO',
      expectedValue: '1500.00',
      monthlyRecurringValue: '120.00',
      source: 'WHATSAPP',
      waterQualityIssue: 'Gosto residual de cloro e turbidez na água de rede',
      suggestedModel: 'Soft Star Refrigerado',
      priority: 'MEDIA',
      notes: '',
    });
  };

  // Filtered Opportunities
  const filteredOpps = useMemo(() => {
    return crmOpportunities.filter(opp => {
      if (!searchTerm.trim()) return true;
      const term = searchTerm.toLowerCase();
      const matchName = opp.customerName.toLowerCase().includes(term);
      const matchDistrict = opp.district.toLowerCase().includes(term);
      const matchModel = (opp.suggestedModel || opp.purifierModel || '').toLowerCase().includes(term);
      return matchName || matchDistrict || matchModel;
    });
  }, [crmOpportunities, searchTerm]);

  return (
    <div className="space-y-4">
      {/* 1. Header do Módulo CRM */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#006282]" />
            <span className="text-xs da-tabular font-bold text-slate-500 uppercase">Pipeline Comercial & Conversão de Locações</span>
          </div>
          <h1 className="da-title-main mt-1">
            Funil Comercial & Pós-Venda
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Acompanhamento de leads, diagnóstico de qualidade da água e esteira de contratação em São Luís
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              onClick={() => setIsNewOppModalOpen(true)}
              className="px-3.5 py-2 text-xs font-bold text-white bg-[#006282] hover:bg-[#004E68] rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Nova Oportunidade</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Strip de 4 KPIs do Funil */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pipeline Total */}
        <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium">Valor Total em Pipeline</span>
            <div className="w-8 h-8 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center font-bold">
              $
            </div>
          </div>
          <div className="text-2xl font-bold da-tabular text-slate-900">
            R$ {metrics.totalPipelineValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-400">
            {metrics.activeCount} negociações em andamento
          </div>
        </div>

        {/* MRR Potencial */}
        <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium">Receita Recorrente (MRR)</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold da-tabular text-emerald-700">
            R$ {metrics.totalMRR.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/mês
          </div>
          <div className="text-[11px] text-slate-400">
            Potencial de contratos de locação
          </div>
        </div>

        {/* Contratos Fechados */}
        <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium">Contratos Ganhos</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold da-tabular text-purple-700">
            {metrics.wonCount} clientes
          </div>
          <div className="text-[11px] text-slate-400">
            Convertidos para a base ativa
          </div>
        </div>

        {/* Taxa de Conversão */}
        <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium">Taxa de Conversão</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold text-xs">
              %
            </div>
          </div>
          <div className="text-2xl font-bold da-tabular text-amber-700">
            {metrics.winRate.toFixed(1)}%
          </div>
          <div className="text-[11px] text-slate-400">
            Do primeiro contato até instalação
          </div>
        </div>
      </div>

      {/* 3. Barra de Busca */}
      <div className="bg-white p-3 rounded-lg border border-[#DDE3EA] shadow-xs flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400 ml-2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Buscar no funil por empresa, bairro ou modelo do purificador..."
          className="w-full text-xs bg-transparent focus:outline-none text-slate-800"
        />
      </div>

      {/* Sugestões Preditivas de Pós-Venda & Renovação */}
      {predictiveRecommendations.filter(r => r.priority === 'CRITICA' || r.priority === 'ALTA' || r.priority === 'MEDIA').length > 0 && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Contatos Sugeridos pela Manutenção Preditiva
              </h2>
              <p className="text-xs text-[#64748B]">
                Clientes com troca de refil vencida ou próxima do ciclo recomendado — converta em atendimento ou renovação.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('trocas_filtros')}
              className="text-xs font-semibold text-[#006282] hover:underline self-start sm:self-auto cursor-pointer"
            >
              Abrir Central Preditiva →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {predictiveRecommendations
              .filter(r => r.priority === 'CRITICA' || r.priority === 'ALTA' || r.priority === 'MEDIA')
              .slice(0, 3)
              .map(rec => (
                <div
                  key={rec.purifierId}
                  className="p-3 rounded-lg border border-[#DDE3EA] bg-[#F8FAFC] flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F172A] truncate">
                        {rec.customerName}
                      </span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                        rec.priority === 'CRITICA'
                          ? 'bg-[#FEF2F2] text-[#DC2626]'
                          : rec.priority === 'ALTA'
                          ? 'bg-[#FFFBEB] text-[#D97706]'
                          : 'bg-[#E6F4F8] text-[#006282]'
                      }`}>
                        {rec.priority}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#64748B] mt-0.5">
                      {rec.purifierBrand} {rec.purifierModel} · {rec.customerDistrict}
                    </div>
                    <div className="text-[11px] text-[#0F172A] mt-1">
                      {rec.suggestedContactWindow}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      addCRMOpportunity({
                        customerName: rec.customerName,
                        phone: rec.customerPhone,
                        district: rec.customerDistrict,
                        expectedValue: 180,
                        stage: 'PROPOSTA',
                        source: 'Manutenção Preditiva',
                        purifierModel: `${rec.purifierBrand} ${rec.purifierModel}`,
                        notes: rec.suggestedActionSummary,
                      })
                    }
                    className="w-full py-1.5 px-2.5 rounded-lg bg-[#006282] hover:bg-[#004E68] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    + Enviar para o Funil
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 4. Kanban Pipeline com 5 Estágios */}
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 items-start overflow-x-auto pb-4">
        {STAGES.map((stage, colIndex) => {
          const stageOpps = filteredOpps.filter(o => o.stage === stage.id);
          const stageValue = stageOpps.reduce((acc, curr) => acc + (curr.expectedValue || curr.estimatedValue || 0), 0);

          return (
            <div 
              key={stage.id} 
              className="bg-slate-50/80 rounded-lg border border-[#DDE3EA] p-3.5 space-y-3 min-w-[240px]"
            >
              {/* Header da Coluna */}
              <div className="flex items-center justify-between pb-2 border-b border-[#DDE3EA]">
                <div>
                  <h3 className="font-bold text-slate-900 text-xs">{stage.label}</h3>
                  <span className="text-[10px] da-tabular text-slate-500">
                    R$ {stageValue.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                  </span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${stage.badgeBg}`}>
                  {stageOpps.length}
                </span>
              </div>

              {/* Cards de Oportunidades */}
              <div className="space-y-3">
                {stageOpps.length > 0 ? (
                  stageOpps.map(opp => (
                    <div 
                      key={opp.id}
                      className="bg-white rounded-lg border border-[#DDE3EA] p-3.5 shadow-2xs space-y-2 hover:border-cyan-400/60 transition-all text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-slate-900 leading-snug">{opp.customerName}</div>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                          opp.priority === 'ALTA' ? 'bg-rose-100 text-rose-800' : opp.priority === 'MEDIA' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {opp.priority}
                        </span>
                      </div>

                      <div className="space-y-1 text-[11px] text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{opp.district}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Droplets className="w-3 h-3 text-[#006282] shrink-0" />
                          <span className="truncate font-medium text-slate-800">{opp.suggestedModel}</span>
                        </div>
                      </div>

                      {opp.waterQualityIssue && (
                        <div className="p-1.5 bg-slate-50 rounded-lg text-[10px] text-slate-500 line-clamp-2 leading-relaxed border border-slate-100">
                          {opp.waterQualityIssue}
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between border-t border-slate-100">
                        <div className="da-tabular text-xs font-bold text-cyan-900">
                          R$ {(opp.expectedValue || opp.estimatedValue || 0).toFixed(0)}
                          {opp.monthlyRecurringValue && (
                            <span className="text-[10px] font-normal text-slate-400"> (R$ {opp.monthlyRecurringValue}/mês)</span>
                          )}
                        </div>

                        {canDelete && (
                          <button
                            onClick={() => deleteCRMOpportunity(opp.id)}
                            className="p-1 text-slate-300 hover:text-rose-600 rounded transition-colors cursor-pointer"
                            title="Remover oportunidade"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Botões de Avanço / Retrocesso de Etapa */}
                      {canEdit && (
                        <div className="flex items-center justify-between pt-1 gap-1">
                          {colIndex > 0 ? (
                            <button
                              onClick={() => regressedStage(opp.id, opp.stage)}
                              className="px-2 py-1 text-[10px] font-semibold text-slate-500 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                              title="Voltar etapa"
                            >
                              <ArrowLeft className="w-3 h-3" />
                              <span>Voltar</span>
                            </button>
                          ) : <div />}

                          {colIndex < STAGES.length - 1 && (
                            <button
                              onClick={() => advanceStage(opp.id, opp.stage)}
                              className="px-2 py-1 text-[10px] font-bold text-[#006282] hover:text-cyan-800 bg-[#E6F4F8] hover:bg-cyan-100 rounded-lg transition-colors flex items-center gap-1 cursor-pointer ml-auto"
                              title="Avançar para próxima etapa"
                            >
                              <span>Avançar</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          {opp.stage !== 'FECHADO_PERDIDO' && opp.stage !== 'FECHADO_GANHO' && (
                            <button
                              type="button"
                              onClick={() => setLossModalOpp(opp)}
                              className="px-2 py-1 text-[10px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg cursor-pointer"
                              title="Registrar perda da oportunidade"
                            >
                              Perdido
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="p-4 text-center text-slate-400 text-[11px] border border-dashed border-[#DDE3EA] rounded-lg">
                    Sem leads nesta etapa
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Resumo de Motivos de Perda */}
      {Object.keys(lossReasonsMap).length > 0 && (
        <div className="bg-white rounded-lg border border-rose-200 p-4 text-xs space-y-2">
          <div className="font-bold text-rose-900">Motivos de Perda Registrados no Funil</div>
          <div className="flex flex-wrap gap-2">
            {Object.entries(
              Object.values(lossReasonsMap).reduce((acc: Record<string, number>, item) => {
                acc[item.reason] = (acc[item.reason] || 0) + 1;
                return acc;
              }, {})
            ).map(([reason, count]) => (
              <span key={reason} className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-200 font-semibold da-tabular">
                {reason}: {count}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Modal: Motivo da Perda */}
      {lossModalOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateCRMOpportunityStage(lossModalOpp.id, 'FECHADO_PERDIDO');
              const nextMap = {
                ...lossReasonsMap,
                [lossModalOpp.id]: { reason: lossReason, notes: lossNotes },
              };
              setLossReasonsMap(nextMap);
              localStorage.setItem('da360_crm_loss_reasons', JSON.stringify(nextMap));
              setLossModalOpp(null);
              setLossNotes('');
              showToast(`Oportunidade marcada como perdida (${lossReason}).`, 'info');
            }}
            className="bg-white rounded-lg border border-[#DDE3EA] p-5 w-full max-w-md space-y-3 text-xs shadow-lg"
          >
            <h3 className="text-sm font-bold text-rose-700">
              Registrar Motivo da Perda — {lossModalOpp.customerName}
            </h3>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Motivo Principal *</label>
              <select
                value={lossReason}
                onChange={(e) => setLossReason(e.target.value as NonNullable<CRMOpportunity['lossReason']>)}
                className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
              >
                <option value="PRECO">Preço / Orçamento</option>
                <option value="CONCORRENCIA">Fechou com Concorrência</option>
                <option value="PRAZO">Prazo de Atendimento</option>
                <option value="SEM_RETORNO">Sem Retorno do Cliente</option>
                <option value="FORA_DE_AREA">Fora da Área de Atendimento</option>
                <option value="DESISTENCIA">Desistência do Cliente</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Observações</label>
              <textarea
                rows={2}
                value={lossNotes}
                onChange={(e) => setLossNotes(e.target.value)}
                placeholder="Detalhes adicionais para análise comercial..."
                className="w-full p-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setLossModalOpp(null)} className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">
                Confirmar Perda
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Nova Oportunidade */}
      {isNewOppModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-[#DDE3EA] max-w-lg w-full p-5 space-y-3.5 shadow-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center font-bold">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Nova Oportunidade Comercial</h3>
                  <p className="text-[11px] text-slate-400">Doctor Água 360 · CRM de Prospecção</p>
                </div>
              </div>
              <button onClick={() => setIsNewOppModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOpportunity} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Nome do Lead / Empresa *</label>
                <input
                  type="text"
                  required
                  value={formData.customerName}
                  onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                  placeholder="Ex: Condomínio Atlântico ou Ana Paula"
                  className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Pessoa de Contato</label>
                  <input
                    type="text"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    placeholder="Nome do responsável"
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Telefone / WhatsApp</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="(98) 98800-0000"
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none da-tabular"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Bairro em São Luís</label>
                  <select
                    value={formData.district}
                    onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none bg-slate-50"
                  >
                    <option value="Jardim Renascença">Jardim Renascença</option>
                    <option value="Calhau">Calhau</option>
                    <option value="Ponta d'Areia">Ponta d'Areia</option>
                    <option value="Cohama">Cohama</option>
                    <option value="São Francisco">São Francisco</option>
                    <option value="Olho d'Água">Olho d'Água</option>
                    <option value="Centro Histórico">Centro Histórico</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Canal de Origem</label>
                  <select
                    value={formData.source}
                    onChange={(e) => setFormData({ ...formData, source: e.target.value as any })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none bg-slate-50"
                  >
                    <option value="WHATSAPP">WhatsApp Direto</option>
                    <option value="INSTAGRAM">Instagram Direct</option>
                    <option value="INDICACAO">Indicação de Cliente</option>
                    <option value="SITE">Site Doctor Água</option>
                    <option value="BALCAO">Balcão Matriz</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Modelo Sugerido</label>
                  <input
                    type="text"
                    value={formData.suggestedModel}
                    onChange={(e) => setFormData({ ...formData, suggestedModel: e.target.value })}
                    placeholder="Soft Star 220V"
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Prioridade</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value as any })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none bg-slate-50 font-bold"
                  >
                    <option value="ALTA">Alta (Urgência)</option>
                    <option value="MEDIA">Média</option>
                    <option value="BAIXA">Baixa</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Valor Estimado Contrato (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.expectedValue}
                    onChange={(e) => setFormData({ ...formData, expectedValue: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none da-tabular font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-slate-700">Locação Mensal / MRR (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.monthlyRecurringValue}
                    onChange={(e) => setFormData({ ...formData, monthlyRecurringValue: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none da-tabular"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700">Diagnóstico / Problema na Água</label>
                <textarea
                  rows={2}
                  value={formData.waterQualityIssue}
                  onChange={(e) => setFormData({ ...formData, waterQualityIssue: e.target.value })}
                  placeholder="Ex: Cloro perceptível, gosto ferroso ou saturação de pré-filtro..."
                  className="w-full px-3 py-2 border border-[#DDE3EA] rounded-lg focus:outline-none"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewOppModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 font-bold bg-[#006282] hover:bg-[#004E68] text-white rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Cadastrar no Funil
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
