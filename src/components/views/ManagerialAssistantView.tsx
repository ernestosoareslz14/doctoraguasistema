import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Send,
  ShieldCheck,
  ShieldAlert,
  Download,
  Calendar,
  CalendarDays,
  Cpu,
  Database,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AI_ASSISTANT_STORAGE_KEY,
  DEFAULT_AI_MONTHLY_QUOTA,
  MANAGERIAL_TOOL_CATALOG,
  ManagerialQueryResponse,
  canAccessManagerialAssistant,
  downloadManagerialAssistantExcel,
  executeManagerialAssistantQuery,
} from '../../services/managerialAssistantService';

const SAMPLE_QUESTIONS = [
  'Quantas trocas de refil vencem na próxima semana no Cohama?',
  'Qual técnico concluiu mais OS em novembro?',
  'Quanto faturamos este mês comparado ao mês passado?',
  'Quais clientes estão há mais de 8 meses sem manutenção?',
  'Quais refis vou precisar comprar para os próximos 30 dias?',
];

export const ManagerialAssistantView: React.FC = () => {
  const {
    currentUser,
    hasPermission,
    customers,
    purifiers,
    filterReplacements,
    workOrders,
    technicians,
    stock,
    stockLocations,
    stockBalances,
    financialTransactions,
    sales,
    addAuditLog,
    aiMonthlySummary,
    aiQuotaConfig,
    registerAiUsageAction,
  } = useApp();

  const [question, setQuestion] = useState('');
  const [unitName, setUnitName] = useState('Matriz São Luís');
  const [history, setHistory] = useState<ManagerialQueryResponse[]>(() => {
    try {
      const saved = localStorage.getItem(AI_ASSISTANT_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const isAuthorized =
    canAccessManagerialAssistant(currentUser?.role) &&
    hasPermission('assistente_gerencial', 'canView');

  const tokensUsedMonth = useMemo(() => {
    const monthPrefix = new Date().toISOString().slice(0, 7);
    return history
      .filter((h) => h.createdAt.startsWith(monthPrefix))
      .reduce((acc, h) => acc + (h.tokensUsed || 0), 0);
  }, [history]);

  if (!isAuthorized) {
    return (
      <div className="bg-white rounded-lg border border-rose-200 p-8 text-center space-y-2 max-w-xl mx-auto mt-6">
        <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
        <h2 className="text-sm font-bold text-slate-900">Acesso Restrito — Assistente Gerencial</h2>
        <p className="text-xs text-slate-600">
          O Assistente Gerencial de IA é exclusivo para os perfis <strong>Administrador</strong> e <strong>Gerente</strong>.
        </p>
      </div>
    );
  }

  const runQuery = (promptText: string) => {
    if (!promptText.trim() || !currentUser) return;
    const response = executeManagerialAssistantQuery({
      question: promptText.trim(),
      user: {
        id: currentUser.id,
        name: currentUser.name,
        role: currentUser.role,
      },
      unitName,
      data: {
        customers,
        purifiers,
        filterReplacements,
        workOrders,
        technicians,
        stock,
        stockLocations,
        stockBalances,
        financialTransactions,
        sales,
      },
    });

    const quotaCheck = registerAiUsageAction({
      channel: 'ASSISTENTE_GERENCIAL',
      tokensUsed: response.tokensUsed,
      interactionsCount: 1,
    });
    if (!quotaCheck.allowed) return;

    const nextHistory = [response, ...history].slice(0, 50);
    setHistory(nextHistory);
    localStorage.setItem(AI_ASSISTANT_STORAGE_KEY, JSON.stringify(nextHistory));

    addAuditLog({
      userId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: 'CREATE',
      entity: 'AIAssistantQuery',
      entityId: response.id,
      newValuesJson: JSON.stringify({
        tool: response.toolName,
        filters: response.appliedFilters,
        tokensUsed: response.tokensUsed,
        rowsCount: response.usedRows.length,
      }),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runQuery(question);
    setQuestion('');
  };

  const quotaPct = Math.min(100, Math.round(aiMonthlySummary.tokenUsagePercent));
  const displayTokensMonth = aiMonthlySummary.totalTokens || tokensUsedMonth;

  return (
    <div className="space-y-5">
      {/* Cabeçalho & Controle de Franquia de Tokens */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#006282]">
            <Sparkles className="w-4 h-4" />
            <span>Inteligência Executiva · Function Calling Seguro (Sem SQL Livre)</span>
          </div>
          <h1 className="da-title-main mt-1">Assistente Gerencial de IA</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Consulte dados reais autorizados em português, confira os filtros e tabelas utilizadas e exporte para Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => runQuery('Resumo do dia')}
            className="px-3 py-2 text-xs font-semibold bg-[#E6F4F8] text-[#006282] border border-[#B3DCE8] rounded-lg hover:bg-cyan-100 flex items-center gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            Resumo do dia
          </button>
          <button
            type="button"
            onClick={() => runQuery('Resumo da semana')}
            className="px-3 py-2 text-xs font-semibold bg-[#006282] text-white rounded-lg hover:bg-[#004d66] flex items-center gap-1.5"
          >
            <CalendarDays className="w-3.5 h-3.5" />
            Resumo da semana
          </button>
        </div>
      </div>

      {/* Barra de Segurança & Consumo de Franquia */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900">Consultas Parametrizadas</div>
            <div className="text-[11px] text-slate-500">
              {MANAGERIAL_TOOL_CATALOG.length} ferramentas fixas · SQL livre bloqueado
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div className="w-full">
            <div className="flex justify-between font-bold text-slate-900">
              <span>Franquia IA (Mês)</span>
              <span className="da-tabular">{displayTokensMonth.toLocaleString('pt-BR')} / {aiQuotaConfig.monthlyTokenLimit.toLocaleString('pt-BR')}</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full mt-1.5 overflow-hidden">
              <div className="h-full bg-[#006282]" style={{ width: `${quotaPct}%` }} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#006282]" />
            <span className="font-semibold text-slate-700">Unidade:</span>
          </div>
          <select
            value={unitName}
            onChange={(e) => setUnitName(e.target.value)}
            className="p-1.5 border border-slate-300 rounded-lg text-xs bg-white font-semibold"
          >
            <option value="Matriz São Luís">Matriz São Luís</option>
            <option value="Todas as Unidades">Todas as Unidades</option>
          </select>
        </div>
      </div>

      {/* Campo de Pergunta & Sugestões */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-3">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Faça uma pergunta gerencial (ex: Quantas trocas de refil vencem na próxima semana no Cohama?)"
            className="flex-1 p-3 border border-slate-300 rounded-lg text-xs"
          />
          <button
            type="submit"
            className="px-5 py-3 bg-[#006282] hover:bg-[#004d66] text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            Consultar IA
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => runQuery(q)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#E6F4F8] text-slate-700 hover:text-[#006282] text-[11px] transition-colors"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Respostas com Dados Usados, Filtros e Exportação Excel */}
      <div className="space-y-4">
        {history.length === 0 ? (
          <div className="bg-white rounded-lg border border-[#DDE3EA] p-8 text-center text-xs text-slate-400">
            Nenhuma consulta executada ainda. Clique em uma pergunta sugerida ou em "Resumo do dia".
          </div>
        ) : (
          history.map((item) => (
            <div key={item.id} className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 da-tabular">
                    {new Date(item.createdAt).toLocaleString('pt-BR')} · {item.userName} · {item.tokensUsed} tokens
                  </div>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">{item.question}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      item.unsupported
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-[#E6F4F8] text-[#006282] border border-[#B3DCE8]'
                    }`}
                  >
                    {item.toolName || 'Sem ferramenta compatível'}
                  </span>
                  {item.usedRows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => downloadManagerialAssistantExcel(item)}
                      className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg font-semibold flex items-center gap-1 hover:bg-emerald-100"
                    >
                      <Download className="w-3 h-3" />
                      Excel
                    </button>
                  )}
                </div>
              </div>

              <div className={`p-3 rounded-lg flex items-start gap-2 ${item.unsupported ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-900'}`}>
                {item.unsupported ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#006282] shrink-0 mt-0.5" />
                )}
                <p className="font-medium leading-relaxed">{item.answer}</p>
              </div>

              {/* Filtros Aplicados */}
              <div className="flex flex-wrap gap-1.5 text-[10px]">
                {Object.entries(item.appliedFilters).map(([k, v]) => (
                  <span key={k} className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 da-tabular">
                    <strong>{k}:</strong> {String(v)}
                  </span>
                ))}
              </div>

              {/* Tabela Resumida dos Dados Usados */}
              {item.usedRows.length > 0 && (
                <div className="overflow-x-auto border border-[#DDE3EA] rounded-lg">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-[#DDE3EA] text-slate-500 font-bold uppercase text-[10px]">
                        {item.columns.map((col) => (
                          <th key={col} className="py-2 px-3">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {item.usedRows.slice(0, 15).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/70">
                          {item.columns.map((col) => (
                            <td key={col} className="py-2 px-3 da-tabular text-slate-700">
                              {String(row[col] ?? '—')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
