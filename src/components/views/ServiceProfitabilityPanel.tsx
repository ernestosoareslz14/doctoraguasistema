import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Download,
  FileText,
  Sliders,
  ShieldAlert,
  DollarSign,
  Wrench,
  Fuel,
  CheckCircle2,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_PROFITABILITY_PARAMETERS,
  ProfitabilityParameters,
  calculateServiceProfitability,
  canAccessProfitability,
} from '../../services/serviceProfitabilityService';
import {
  downloadProfitabilityExcel,
  downloadProfitabilityPdf,
} from '../../utils/profitabilityExport';

export const ServiceProfitabilityPanel: React.FC = () => {
  const {
    currentUser,
    workOrders,
    financialTransactions,
    stock,
    technicians,
    fuelLogs,
    showToast,
  } = useApp();

  const [parameters, setParameters] = useState<ProfitabilityParameters>(() => {
    try {
      const saved = localStorage.getItem('da360_profitability_params');
      return saved ? JSON.parse(saved) : DEFAULT_PROFITABILITY_PARAMETERS;
    } catch {
      return DEFAULT_PROFITABILITY_PARAMETERS;
    }
  });

  const [showParams, setShowParams] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [technicianId, setTechnicianId] = useState('TODOS');
  const [district, setDistrict] = useState('TODOS');
  const [serviceType, setServiceType] = useState('TODOS');
  const [onlyNegative, setOnlyNegative] = useState(false);
  const [chartDimension, setChartDimension] = useState<'TECNICO' | 'BAIRRO' | 'TIPO'>('TECNICO');

  const isAuthorized = canAccessProfitability(currentUser?.role);

  const report = useMemo(
    () =>
      calculateServiceProfitability({
        workOrders,
        financialTransactions,
        stock,
        technicians,
        fuelLogs,
        parameters,
        filters: {
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          technicianId,
          district,
          serviceType,
          onlyNegativeMargin: onlyNegative,
        },
      }),
    [
      workOrders,
      financialTransactions,
      stock,
      technicians,
      fuelLogs,
      parameters,
      startDate,
      endDate,
      technicianId,
      district,
      serviceType,
      onlyNegative,
    ]
  );

  if (!isAuthorized) {
    return (
      <div className="bg-white rounded-lg border border-rose-200 p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-rose-600 mx-auto" />
        <h3 className="text-sm font-bold text-slate-900">Acesso Financeiro Restrito</h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          A análise de rentabilidade e margem de contribuição por Ordem de Serviço é restrita aos perfis Administrador, Gerente e Financeiro.
        </p>
      </div>
    );
  }

  const districts = Array.from(new Set(workOrders.map((w) => w.district).filter(Boolean)));
  const serviceTypes = Array.from(new Set(workOrders.map((w) => w.type).filter(Boolean)));

  const chartData =
    chartDimension === 'TECNICO'
      ? report.byTechnician
      : chartDimension === 'BAIRRO'
      ? report.byDistrict
      : report.byServiceType;

  const saveParameters = (next: ProfitabilityParameters) => {
    const updated = {
      ...next,
      updatedBy: currentUser?.name,
      updatedAt: new Date().toISOString(),
    };
    setParameters(updated);
    localStorage.setItem('da360_profitability_params', JSON.stringify(updated));
    showToast('Parâmetros de mão de obra e deslocamento atualizados.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Barra de Ações, Parâmetros e Exportação */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#006282]" />
            <span>Rentabilidade Inteligente por Ordem de Serviço</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Separa faturamento de recebimento efetivo e distingue custos realizados (materiais) de custos estimados (mão de obra e deslocamento).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowParams((p) => !p)}
            className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Parâmetros de Custo</span>
          </button>
          <button
            type="button"
            onClick={() => downloadProfitabilityExcel(report)}
            className="px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Excel</span>
          </button>
          <button
            type="button"
            onClick={() => downloadProfitabilityPdf(report)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#006282] hover:bg-[#004d66] rounded-lg flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Exportar PDF</span>
          </button>
        </div>
      </div>

      {/* Parâmetros Configuráveis de Mão de Obra e Deslocamento */}
      {showParams && (
        <div className="bg-slate-50 rounded-lg border border-[#DDE3EA] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Mão de Obra (R$/hora)</label>
            <input
              type="number"
              step="0.5"
              value={parameters.laborHourlyRate}
              onChange={(e) => saveParameters({ ...parameters, laborHourlyRate: Number(e.target.value) })}
              className="w-full p-2 bg-white border border-slate-300 rounded-lg da-tabular"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Duração Padrão (min)</label>
            <input
              type="number"
              min="15"
              value={parameters.defaultServiceDurationMinutes}
              onChange={(e) =>
                saveParameters({ ...parameters, defaultServiceDurationMinutes: Number(e.target.value) })
              }
              className="w-full p-2 bg-white border border-slate-300 rounded-lg da-tabular"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Combustível / Desloc. (R$/km)</label>
            <input
              type="number"
              step="0.05"
              value={parameters.fuelCostPerKm}
              onChange={(e) => saveParameters({ ...parameters, fuelCostPerKm: Number(e.target.value) })}
              className="w-full p-2 bg-white border border-slate-300 rounded-lg da-tabular"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Distância Média OS (km)</label>
            <input
              type="number"
              min="1"
              value={parameters.defaultDistanceKm}
              onChange={(e) => saveParameters({ ...parameters, defaultDistanceKm: Number(e.target.value) })}
              className="w-full p-2 bg-white border border-slate-300 rounded-lg da-tabular"
            />
          </div>
        </div>
      )}

      {/* Filtros por Período, Técnico, Bairro, Tipo e Margem Negativa */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 grid grid-cols-2 md:grid-cols-6 gap-3 text-xs">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Início</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full p-2 border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Fim</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full p-2 border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Técnico</label>
          <select
            value={technicianId}
            onChange={(e) => setTechnicianId(e.target.value)}
            className="w-full p-2 border border-slate-300 rounded-lg bg-white"
          >
            <option value="TODOS">Todos os Técnicos</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Bairro</label>
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="w-full p-2 border border-slate-300 rounded-lg bg-white"
          >
            <option value="TODOS">Todos os Bairros</option>
            {districts.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tipo de Serviço</label>
          <select
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
            className="w-full p-2 border border-slate-300 rounded-lg bg-white"
          >
            <option value="TODOS">Todos os Tipos</option>
            {serviceTypes.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 p-2 rounded-lg border border-[#DDE3EA] w-full cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={onlyNegative}
              onChange={(e) => setOnlyNegative(e.target.checked)}
            />
            <span className="font-semibold text-rose-700">Só Margem Negativa</span>
          </label>
        </div>
      </div>

      {/* KPIs Separando Realizado vs Estimado */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">Faturado vs Recebido (Realizado)</span>
            <DollarSign className="w-4 h-4 text-[#006282]" />
          </div>
          <div className="text-xl font-bold text-slate-900 da-tabular">
            R$ {report.summary.billedRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-emerald-700 da-tabular font-semibold">
            Recebido em caixa: R$ {report.summary.receivedRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-amber-700 da-tabular">
            A receber: R$ {report.summary.pendingRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">Materiais (Real) vs MO+Desl (Est.)</span>
            <Wrench className="w-4 h-4 text-sky-700" />
          </div>
          <div className="text-xl font-bold text-slate-900 da-tabular">
            R$ {report.summary.totalOperationalCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-700 da-tabular">
            Materiais (Real): <strong>R$ {report.summary.materialsCost.toFixed(2)}</strong>
          </div>
          <div className="text-[10px] text-slate-500 da-tabular">
            MO (Est.): R$ {report.summary.laborCost.toFixed(2)} · Desl.: R$ {report.summary.travelCost.toFixed(2)}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">Margem Estimada vs Caixa</span>
            {report.summary.estimatedContributionMargin >= 0 ? (
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <div
            className={`text-xl font-bold da-tabular ${
              report.summary.estimatedContributionMargin >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            R$ {report.summary.estimatedContributionMargin.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            <span className="text-xs ml-1.5">({report.summary.estimatedMarginPercent.toFixed(1)}%)</span>
          </div>
          <div className="text-[11px] text-slate-600 da-tabular">
            Margem Caixa (Recebido - Mat.): R$ {report.summary.realizedCashMargin.toFixed(2)}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">Alertas de Margem & Custos</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-rose-600 da-tabular">
            {report.summary.negativeMarginOrdersCount} OS negativa(s)
          </div>
          <div className="text-[11px] text-amber-700">
            {report.summary.unknownCostOrdersCount} OS com custo desconhecido (margem não definitiva)
          </div>
        </div>
      </div>

      {/* Gráfico Recharts Comparativo */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Comparativo de Rentabilidade
            </h3>
            <p className="text-[11px] text-slate-500">
              Faturamento, Recebimento Efetivo, Custo Operacional e Margem de Contribuição Estimada
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg text-xs">
            {(['TECNICO', 'BAIRRO', 'TIPO'] as const).map((dim) => (
              <button
                key={dim}
                type="button"
                onClick={() => setChartDimension(dim)}
                className={`px-2.5 py-1 rounded-md font-semibold ${
                  chartDimension === dim ? 'bg-white text-[#006282] shadow-xs' : 'text-slate-600'
                }`}
              >
                {dim === 'TECNICO' ? 'Por Técnico' : dim === 'BAIRRO' ? 'Por Bairro/Região' : 'Por Serviço'}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          {chartData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              Nenhuma OS concluída encontrada para os filtros selecionados.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="billedRevenue" name="Faturado (R$)" fill="#006282" radius={[4, 4, 0, 0]} />
                <Bar dataKey="receivedRevenue" name="Recebido Caixa (R$)" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="totalOperationalCost" name="Custo Operacional (R$)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="estimatedMargin" name="Margem Estimada (R$)" fill="#003B4F" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Tabela Detalhada de OS Concluídas */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#DDE3EA] flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Detalhamento por Ordem de Serviço ({report.items.length})
          </span>
          <span className="text-[11px] text-slate-500 flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-[#006282]" />
            Lançamentos financeiros originais preservados (somente leitura)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-[#DDE3EA] text-[10px] uppercase text-slate-500 font-bold">
                <th className="py-3 px-4">OS / Cliente</th>
                <th className="py-3 px-4">Técnico / Bairro</th>
                <th className="py-3 px-4 text-right">Faturado</th>
                <th className="py-3 px-4 text-right">Recebido</th>
                <th className="py-3 px-4 text-right">Mat. (Real)</th>
                <th className="py-3 px-4 text-right">MO + Desl (Est.)</th>
                <th className="py-3 px-4 text-right">Margem Est.</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Nenhuma Ordem de Serviço concluída encontrada para o período.
                  </td>
                </tr>
              ) : (
                report.items.map((item) => (
                  <tr key={item.workOrderId} className={item.isNegativeMargin ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'}>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 da-tabular">{item.workOrderCode}</div>
                      <div className="text-[11px] text-slate-600">{item.customerName}</div>
                      <div className="text-[10px] text-slate-400 da-tabular">{item.completedDate} · {item.serviceType}</div>
                    </td>
                    <td className="py-3 px-4 text-[11px]">
                      <div className="font-semibold text-slate-800">{item.technicianName}</div>
                      <div className="text-slate-500">{item.district}</div>
                    </td>
                    <td className="py-3 px-4 text-right da-tabular font-semibold text-slate-900">
                      R$ {item.billedRevenue.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right da-tabular font-semibold text-emerald-700">
                      R$ {item.receivedRevenue.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right da-tabular text-slate-700">
                      R$ {item.materialsCost.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right da-tabular text-slate-600">
                      R$ {(item.laborCost + item.travelCost).toFixed(2)}
                    </td>
                    <td className={`py-3 px-4 text-right da-tabular font-bold ${item.isNegativeMargin ? 'text-rose-600' : 'text-[#006282]'}`}>
                      R$ {item.estimatedContributionMargin.toFixed(2)} ({item.estimatedMarginPercent.toFixed(1)}%)
                    </td>
                    <td className="py-3 px-4 text-center">
                      {item.hasUnknownCosts ? (
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 inline-flex items-center gap-1"
                          title={item.unknownCostReasons.join(' | ')}
                        >
                          <AlertTriangle className="w-2.5 h-2.5" />
                          Est. (Custo Pend.)
                        </span>
                      ) : item.isNegativeMargin ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          Margem Negativa
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          {item.marginClassification === 'CONSOLIDADA' ? 'Consolidada' : 'Estimada'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
