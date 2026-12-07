import React, { useMemo, useState } from 'react';
import { Target, Plus, History, CheckCircle2, Lock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  canManageCommercialGoals,
  computeSellerPerformance,
  getFortalezaDateKey,
  getFortalezaMonthKey,
} from '../../services/commercialGoalsService';

export const CommercialGoalsAdminPanel: React.FC = () => {
  const {
    users,
    sales,
    commercialGoals,
    createCommercialGoal,
    currentUser,
    hasPermission,
  } = useApp();

  const canManage = canManageCommercialGoals(
    currentUser?.role,
    hasPermission('administracao', 'canEdit')
  );

  const sellers = useMemo(
    () =>
      users.filter(
        (u) =>
          u.active &&
          (u.role === 'ATENDENTE_VENDEDOR' ||
            u.role === 'ATENDENTE' ||
            u.role === 'GERENTE')
      ),
    [users]
  );

  const [sellerId, setSellerId] = useState<string>(sellers[0]?.id || '');
  const [periodMonth, setPeriodMonth] = useState<string>(getFortalezaMonthKey());
  const [dailyTarget, setDailyTarget] = useState<string>('1500');
  const [monthlyTarget, setMonthlyTarget] = useState<string>('30000');
  const [effectiveFrom, setEffectiveFrom] = useState<string>(getFortalezaDateKey());
  const [notes, setNotes] = useState<string>('');

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const seller = sellers.find((s) => s.id === sellerId) || sellers[0];
    if (!seller) return;

    createCommercialGoal({
      sellerId: seller.id,
      sellerName: seller.name,
      sellerEmail: seller.email,
      periodMonth,
      dailyTarget: parseFloat(dailyTarget) || 0,
      monthlyTarget: parseFloat(monthlyTarget) || 0,
      effectiveFrom,
      notes,
    });

    setNotes('');
  };

  // Resultados consolidados e individuais
  const consolidated = useMemo(
    () =>
      computeSellerPerformance({
        sales,
        goals: commercialGoals,
        role: 'ADMIN',
      }),
    [sales, commercialGoals]
  );

  if (!canManage) {
    return (
      <div className="bg-white rounded-xl border border-[#E2E8F0] p-6 text-center space-y-2">
        <Lock className="w-6 h-6 text-[#64748B] mx-auto" />
        <h3 className="text-sm font-semibold text-[#0F172A]">Acesso Restrito</h3>
        <p className="text-xs text-[#64748B]">
          Apenas Administrador ou Gerente expressamente autorizado pode configurar metas comerciais.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Resumo Consolidado */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <div className="text-xs text-[#64748B]">Meta Diária Consolidada</div>
          <div className="text-xl font-bold da-tabular text-[#0F172A] mt-1">
            R$ {consolidated.dailyTarget.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <div className="text-xs text-[#64748B]">Vendido Hoje (Equipe)</div>
          <div className="text-xl font-bold da-tabular text-[#059669] mt-1">
            R$ {consolidated.soldToday.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <div className="text-xs text-[#64748B]">Meta Mensal Consolidada</div>
          <div className="text-xl font-bold da-tabular text-[#006282] mt-1">
            R$ {consolidated.monthlyTarget.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4">
          <div className="text-xs text-[#64748B]">Faturamento Mês (Equipe)</div>
          <div className="text-xl font-bold da-tabular text-[#0F172A] mt-1">
            R$ {consolidated.soldThisMonth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} ({consolidated.monthlyCompletionPercent}%)
          </div>
        </div>
      </div>

      {/* Formulário de Definição / Alteração de Metas */}
      <form
        onSubmit={handleSaveGoal}
        className="bg-white rounded-xl border border-[#E2E8F0] p-5 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-3">
          <Target className="w-4 h-4 text-[#006282]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Definir ou Atualizar Meta Individual por Vendedor
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Vendedor</label>
            <select
              value={sellerId || sellers[0]?.id || ''}
              onChange={(e) => setSellerId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A]"
            >
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Mês Referência</label>
            <input
              type="month"
              value={periodMonth}
              onChange={(e) => setPeriodMonth(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A]"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Meta Diária (R$)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={dailyTarget}
              onChange={(e) => setDailyTarget(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A]"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Meta Mensal (R$)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={monthlyTarget}
              onChange={(e) => setMonthlyTarget(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A]"
              required
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0F172A] mb-1">Vigência a partir de</label>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A]"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Observação / campanha (opcional)"
            className="flex-1 h-9 px-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A]"
          />
          <button
            type="submit"
            className="h-9 px-4 rounded-lg bg-[#006282] hover:bg-[#004E68] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Salvar Meta Comercial</span>
          </button>
        </div>
      </form>

      {/* Resultados Individuais por Vendedor */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#059669]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Desempenho Individual por Vendedor ({consolidated.currentMonthKey})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold uppercase">
                <th className="py-3 px-4">Vendedor</th>
                <th className="py-3 px-4">Meta Diária</th>
                <th className="py-3 px-4">Vendido Hoje</th>
                <th className="py-3 px-4">Meta Mensal</th>
                <th className="py-3 px-4">Vendido no Mês</th>
                <th className="py-3 px-4">Cumprimento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {sellers.map((s) => {
                const perf = computeSellerPerformance({
                  sales,
                  goals: commercialGoals,
                  sellerId: s.id,
                  sellerName: s.name,
                  role: 'ATENDENTE_VENDEDOR',
                });
                return (
                  <tr key={s.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">{s.name}</td>
                    <td className="py-3 px-4 da-tabular">
                      R$ {perf.dailyTarget.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 da-tabular text-[#059669] font-semibold">
                      R$ {perf.soldToday.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 da-tabular">
                      R$ {perf.monthlyTarget.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 da-tabular font-semibold text-[#0F172A]">
                      R$ {perf.soldThisMonth.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 da-tabular">
                      <span className="px-2 py-0.5 rounded-md bg-[#E6F4F8] text-[#006282] font-semibold">
                        {perf.monthlyCompletionPercent}%
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Histórico de Metas */}
      <div className="bg-white rounded-xl border border-[#E2E8F0] overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex items-center gap-2">
          <History className="w-4 h-4 text-[#64748B]" />
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Histórico de Metas Configuradas ({commercialGoals.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] font-semibold uppercase">
                <th className="py-3 px-4">Vendedor</th>
                <th className="py-3 px-4">Mês</th>
                <th className="py-3 px-4">Meta Diária</th>
                <th className="py-3 px-4">Meta Mensal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Definida por</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {commercialGoals.map((g) => (
                <tr key={g.id} className="hover:bg-[#F8FAFC]">
                  <td className="py-3 px-4 font-medium text-[#0F172A]">{g.sellerName}</td>
                  <td className="py-3 px-4 da-tabular">{g.periodMonth}</td>
                  <td className="py-3 px-4 da-tabular">
                    R$ {g.dailyTarget.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-4 da-tabular">
                    R$ {g.monthlyTarget.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                        g.status === 'ATIVA'
                          ? 'bg-[#ECFDF5] text-[#059669]'
                          : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      {g.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#64748B]">{g.createdBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
