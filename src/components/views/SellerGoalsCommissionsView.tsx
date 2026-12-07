import React, { useMemo, useState } from 'react';
import { Award, DollarSign, Percent, Target, TrendingUp, Lock } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  canManageCommercialGoals,
  computeSellerPerformance,
  filterSalesForSeller,
} from '../../services/commercialGoalsService';
import { Badge, Button, Card, CardHeader, Input, KpiCard, PageHeader } from '../ui';

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

export const SellerGoalsCommissionsView: React.FC = () => {
  const {
    sales,
    commercialGoals,
    commissionRule,
    updateCommissionRule,
    currentUser,
    hasPermission,
  } = useApp();

  const canEditRules = canManageCommercialGoals(
    currentUser?.role,
    hasPermission('administracao', 'canEdit')
  );

  const [basePercent, setBasePercent] = useState(commissionRule.basePercent);
  const [bonusPercent, setBonusPercent] = useState(commissionRule.goalBonusPercent);
  const [maxDiscount, setMaxDiscount] = useState(commissionRule.maxSellerDiscountPercent);

  const perf = useMemo(
    () =>
      computeSellerPerformance({
        sales,
        goals: commercialGoals,
        sellerId: currentUser?.id,
        sellerName: currentUser?.name,
        role: currentUser?.role === 'ADMIN' || currentUser?.role === 'GERENTE'
          ? 'ATENDENTE_VENDEDOR'
          : currentUser?.role,
      }),
    [sales, commercialGoals, currentUser]
  );

  const myValidSales = useMemo(
    () =>
      filterSalesForSeller(sales, {
        userId: currentUser?.id,
        userName: currentUser?.name,
        role: 'ATENDENTE_VENDEDOR',
      }),
    [sales, currentUser]
  );

  // Meta semanal derivada (5 dias úteis da meta diária) e vendas dos últimos 7 dias
  const weeklyTarget = perf.dailyTarget * 5;
  const soldLast7Days = perf.dailySeries.reduce((sum, d) => sum + d.vendido, 0);
  const weeklyPercent =
    weeklyTarget > 0 ? Math.min(999, Math.round((soldLast7Days / weeklyTarget) * 100)) : 0;

  // Cálculo de comissões conforme regra definida pelo administrador
  const baseCommission = (perf.soldThisMonth * commissionRule.basePercent) / 100;
  const goalReached = perf.monthlyCompletionPercent >= 100;
  const bonusCommission = goalReached
    ? (perf.soldThisMonth * commissionRule.goalBonusPercent) / 100
    : 0;
  const totalCommission = baseCommission + bonusCommission;

  const myGoalHistory = commercialGoals.filter(
    (g) =>
      (currentUser?.id && g.sellerId === currentUser.id) ||
      (currentUser?.name && g.sellerName === currentUser.name)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Painel Comercial · Metas & Remuneração Variável"
        title="Minhas Metas e Comissões"
        description="Acompanhamento individual de metas diárias, semanais e mensais, vendas válidas acumuladas e projeção de comissões."
        meta={
          <Badge variant={goalReached ? 'success' : 'ocean'} dot>
            {goalReached ? 'Meta Mensal Atingida' : `${perf.monthlyCompletionPercent}% da Meta Mensal`}
          </Badge>
        }
      />

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Meta Diária"
          value={formatCurrency(perf.dailyTarget)}
          hint={`Vendido hoje: ${formatCurrency(perf.soldToday)} (${perf.dailyCompletionPercent}%)`}
          icon={<Target className="w-4 h-4" />}
          tone="ocean"
        />
        <KpiCard
          label="Meta Semanal (7 dias)"
          value={formatCurrency(weeklyTarget)}
          hint={`Acumulado semana: ${formatCurrency(soldLast7Days)} (${weeklyPercent}%)`}
          icon={<TrendingUp className="w-4 h-4" />}
          tone="ocean"
        />
        <KpiCard
          label="Meta Mensal"
          value={formatCurrency(perf.monthlyTarget)}
          hint={`Realizado: ${formatCurrency(perf.soldThisMonth)} (${perf.monthlyCompletionPercent}%)`}
          icon={<Award className="w-4 h-4" />}
          tone={goalReached ? 'success' : 'default'}
        />
        <KpiCard
          label="Comissão Acumulada (Mês)"
          value={formatCurrency(totalCommission)}
          hint={`Base ${commissionRule.basePercent}%${goalReached ? ` + Bônus ${commissionRule.goalBonusPercent}%` : ''}`}
          icon={<DollarSign className="w-4 h-4" />}
          tone="success"
        />
      </div>

      {/* Evolução Diária */}
      <Card className="space-y-4">
        <CardHeader
          title="Evolução Comercial (Últimos 7 dias)"
          subtitle="Vendas válidas atribuídas ao vendedor (vendas canceladas excluídas)"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={perf.dailySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} />
              <YAxis tick={{ fill: '#64748B', fontSize: 12 }} />
              <Tooltip
                formatter={(v: unknown) => [formatCurrency(Number(v)), 'Vendido']}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="vendido" fill="#006282" radius={[6, 6, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Regras de Comissão (editáveis apenas por Admin/Gerente autorizado) */}
      <Card className="space-y-4">
        <CardHeader
          title="Regras de Comissão & Desconto"
          subtitle="Definidas exclusivamente pela Administração"
          icon={<Percent className="w-4 h-4" />}
        />
        {canEditRules ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateCommissionRule({
                basePercent: Number(basePercent),
                goalBonusPercent: Number(bonusPercent),
                maxSellerDiscountPercent: Number(maxDiscount),
              });
            }}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <Input
              label="Comissão Base (%)"
              type="number"
              step="0.5"
              min={0}
              value={basePercent}
              onChange={(e) => setBasePercent(Number(e.target.value))}
            />
            <Input
              label="Bônus Meta 100% (%)"
              type="number"
              step="0.5"
              min={0}
              value={bonusPercent}
              onChange={(e) => setBonusPercent(Number(e.target.value))}
            />
            <Input
              label="Desconto Máx. Vendedor (%)"
              type="number"
              step="1"
              min={0}
              value={maxDiscount}
              onChange={(e) => setMaxDiscount(Number(e.target.value))}
            />
            <Button type="submit" variant="ocean">
              Salvar Regras
            </Button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-sm text-[#64748B]">
            <div className="flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-[#006282]" />
              <span>
                Comissão Base: <strong className="text-[#0F172A]">{commissionRule.basePercent}%</strong>
              </span>
            </div>
            <span>·</span>
            <span>
              Bônus ao atingir meta: <strong className="text-[#059669]">+{commissionRule.goalBonusPercent}%</strong>
            </span>
            <span>·</span>
            <span>
              Limite de desconto: <strong className="text-[#0F172A]">{commissionRule.maxSellerDiscountPercent}%</strong>
            </span>
          </div>
        )}
      </Card>

      {/* Histórico de Metas e Vendas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <CardHeader title="Histórico de Metas" subtitle="Metas individuais configuradas" />
          {myGoalHistory.length === 0 ? (
            <p className="text-sm text-[#64748B]">Nenhuma meta individual registrada até o momento.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] text-sm">
              {myGoalHistory.map((g) => (
                <div key={g.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[#0F172A]">Competência {g.periodMonth}</div>
                    <div className="text-xs text-[#64748B] da-tabular">
                      Diária: {formatCurrency(g.dailyTarget)} · Mensal: {formatCurrency(g.monthlyTarget)}
                    </div>
                  </div>
                  <Badge variant={g.status === 'ATIVA' ? 'success' : 'neutral'}>{g.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-3">
          <CardHeader title="Vendas Comissionáveis" subtitle={`${myValidSales.length} venda(s) válida(s)`} />
          {myValidSales.length === 0 ? (
            <p className="text-sm text-[#64748B]">Nenhuma venda concluída vinculada ao seu usuário ainda.</p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] text-sm">
              {myValidSales.slice(0, 6).map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-[#0F172A]">
                      {s.code} — {s.customerName}
                    </div>
                    <div className="text-xs text-[#64748B] da-tabular">{s.date}</div>
                  </div>
                  <div className="text-right da-tabular">
                    <div className="font-semibold text-[#0F172A]">{formatCurrency(s.totalAmount)}</div>
                    <div className="text-xs text-[#059669]">
                      Comissão: {formatCurrency((s.totalAmount * commissionRule.basePercent) / 100)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
