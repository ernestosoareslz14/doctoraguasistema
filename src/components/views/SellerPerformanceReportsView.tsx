import React, { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, FileDown, MessageSquare, Target, TrendingUp } from 'lucide-react';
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
import { computeSellerPerformance } from '../../services/commercialGoalsService';
import { downloadSellerPerformanceReportPdf } from '../../utils/commercialPdf';
import { Button, Card, CardHeader, KpiCard, PageHeader, Tabs } from '../ui';

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

export const SellerPerformanceReportsView: React.FC = () => {
  const {
    sales,
    quotes,
    crmOpportunities,
    commercialGoals,
    serviceTickets,
    currentUser,
    showToast,
  } = useApp();

  const [period, setPeriod] = useState<'diario' | 'semanal' | 'mensal'>('mensal');

  const perf = useMemo(
    () =>
      computeSellerPerformance({
        sales,
        goals: commercialGoals,
        sellerId: currentUser?.id,
        sellerName: currentUser?.name,
        role: currentUser?.role,
      }),
    [sales, commercialGoals, currentUser]
  );

  const approvedQuotesCount = quotes.filter((q) => q.status === 'APROVADO').length;
  const conversionRate =
    quotes.length > 0 ? Math.round((approvedQuotesCount / quotes.length) * 100) : 0;
  const wonCrmCount = crmOpportunities.filter((o) => o.stage === 'FECHADO_GANHO').length;

  const weeklyTotal = perf.dailySeries.reduce((s, d) => s + d.vendido, 0);

  const periodRevenue =
    period === 'diario'
      ? perf.soldToday
      : period === 'semanal'
      ? weeklyTotal
      : perf.soldThisMonth;

  const handleExportPdf = () => {
    try {
      downloadSellerPerformanceReportPdf({
        sellerName: currentUser?.name || 'Vendedor',
        periodLabel: period === 'diario' ? 'Diário' : period === 'semanal' ? 'Semanal (7d)' : `Mensal (${perf.currentMonthKey})`,
        dailyTarget: perf.dailyTarget,
        soldToday: perf.soldToday,
        monthlyTarget: perf.monthlyTarget,
        soldThisMonth: perf.soldThisMonth,
        completedSalesCount: perf.completedSalesCount,
        averageTicket: perf.averageTicket,
        conversionRate,
        ticketsCount: serviceTickets.length,
      });
      showToast('Relatório de Desempenho exportado em PDF!', 'success');
    } catch {
      showToast('Não foi possível exportar o relatório em PDF.', 'alert');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Painel Comercial · Análise de Produtividade"
        title="Relatórios de Desempenho"
        description="Acompanhe vendas diárias, semanais e mensais, metas atingidas, conversão de orçamentos e atendimentos realizados."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Tabs<'diario' | 'semanal' | 'mensal'>
              value={period}
              onChange={setPeriod}
              options={[
                { id: 'diario', label: 'Diário' },
                { id: 'semanal', label: 'Semanal' },
                { id: 'mensal', label: 'Mensal' },
              ]}
            />
            <Button
              variant="ocean"
              icon={<FileDown className="w-4 h-4" />}
              onClick={handleExportPdf}
            >
              Exportar PDF
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={`Vendas (${period === 'diario' ? 'Hoje' : period === 'semanal' ? '7 dias' : 'Mês'})`}
          value={formatCurrency(periodRevenue)}
          hint={`${perf.completedSalesCount} vendas válidas no mês`}
          icon={<TrendingUp className="w-4 h-4" />}
          tone="ocean"
        />
        <KpiCard
          label="Atingimento da Meta Mensal"
          value={`${perf.monthlyCompletionPercent}%`}
          hint={`Meta: ${formatCurrency(perf.monthlyTarget)} · Falta ${formatCurrency(perf.monthlyRemaining)}`}
          icon={<Target className="w-4 h-4" />}
          tone={perf.monthlyCompletionPercent >= 100 ? 'success' : 'default'}
        />
        <KpiCard
          label="Conversão de Orçamentos"
          value={`${conversionRate}%`}
          hint={`${approvedQuotesCount} de ${quotes.length} propostas aprovadas`}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="success"
        />
        <KpiCard
          label="Atendimentos & CRM"
          value={`${serviceTickets.length} / ${wonCrmCount}`}
          hint="Atendimentos realizados / Oportunidades ganhas"
          icon={<MessageSquare className="w-4 h-4" />}
          tone="default"
        />
      </div>

      <Card className="space-y-4">
        <CardHeader
          title="Desempenho de Vendas Diário"
          subtitle="Baseado exclusivamente em vendas válidas (America/Fortaleza)"
          icon={<BarChart3 className="w-4 h-4" />}
        />
        <div className="h-64 w-full">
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
    </div>
  );
};
