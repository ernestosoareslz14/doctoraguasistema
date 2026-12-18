import React, { useMemo, useState } from 'react';
import {
  Users,
  Droplets,
  RotateCw,
  ClipboardList,
  Wrench,
  DollarSign,
  TrendingUp,
  ShieldCheck,
  Calendar,
  MapPin,
  Plus,
  ChevronRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Activity,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { Card, CardHeader, KpiCard, Badge, Button, Tabs } from '../ui';

type DashboardPeriod = 'hoje' | '7d' | '30d' | 'all';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

export const DashboardView: React.FC = () => {
  const {
    customers,
    purifiers,
    filterReplacements,
    workOrders,
    technicians,
    financialTransactions,
    sales,
    quotes,
    crmOpportunities,
    predictiveSummary,
    predictiveRecommendations,
    inventoryForecastSummary,
    purchaseRequests,
    currentUser,
    hasPermission,
    setCurrentModule,
    setIsNewCustomerModalOpen,
    setIsNewEquipmentModalOpen,
    setIsNewOrderModalOpen,
    setEquipmentToEdit,
  } = useApp();

  const [period, setPeriod] = useState<DashboardPeriod>('30d');
  const [techFilter, setTechFilter] = useState<string>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [serviceFilter, setServiceFilter] = useState<string>('ALL');
  const [channelFilter, setChannelFilter] = useState<string>('ALL');

  // Permissões RBAC
  const canCreateCustomer = hasPermission('clientes', 'canCreate');
  const canCreateEquipment = hasPermission('equipamentos', 'canCreate');
  const canCreateOrder = hasPermission('ordens_servico', 'canCreate');
  const canViewFinancial = hasPermission('financeiro', 'canView');
  const canViewOrders = hasPermission('ordens_servico', 'canView');
  const canViewSales = hasPermission('vendas', 'canView');
  const canViewCRM = hasPermission('crm', 'canView');
  const canViewTechs = hasPermission('tecnicos', 'canView');
  const canViewStock = hasPermission('estoque', 'canView');

  // Filtro auxiliar por período com base nas datas reais dos registros
  const isWithinPeriod = (dateStr?: string) => {
    if (period === 'all' || !dateStr) return true;
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return true;
    const now = new Date();
    const diffDays = (now.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24);
    if (period === 'hoje') return diffDays <= 1;
    if (period === '7d') return diffDays <= 7;
    return diffDays <= 30;
  };

  // 1. Indicadores de Clientes & Parque
  const totalCustomers = customers.length;
  const pjCount = customers.filter((c) => c.type === 'PESSOA_JURIDICA').length;
  const pfCount = customers.filter((c) => c.type === 'PESSOA_FISICA').length;
  const totalPurifiers = purifiers.length;

  const vencidos = filterReplacements.filter((f) => f.status === 'VENCIDO');
  const alerta7 = filterReplacements.filter((f) => f.status === 'ALERTA_7_DIAS');
  const alerta15 = filterReplacements.filter((f) => f.status === 'ALERTA_15_DIAS');
  const alerta30 = filterReplacements.filter((f) => f.status === 'ALERTA_30_DIAS');
  const emDia = filterReplacements.filter((f) => f.status === 'EM_DIA');

  const pendingReplacementsCount =
    vencidos.length + alerta7.length + alerta15.length + alerta30.length;

  // Taxa de retenção calculada pela saúde real do parque (em dia / total)
  const retentionRate =
    filterReplacements.length > 0
      ? Math.round(
          ((filterReplacements.length - vencidos.length) / filterReplacements.length) * 100
        )
      : 100;

  const districts = useMemo(
    () => Array.from(new Set(customers.map((c) => c.district).filter(Boolean))).sort(),
    [customers]
  );

  // 2. Indicadores de Ordens de Serviço
  const filteredOrders = useMemo(
    () =>
      workOrders.filter((o) => {
        if (!isWithinPeriod(o.scheduledDate || o.createdAt)) return false;
        if (techFilter !== 'ALL' && o.technicianId !== techFilter) return false;
        if (serviceFilter !== 'ALL' && o.type !== serviceFilter) return false;
        if (districtFilter !== 'ALL') {
          const cust = customers.find((c) => c.id === o.customerId);
          if (cust?.district !== districtFilter) return false;
        }
        return true;
      }),
    [workOrders, period, techFilter, districtFilter, serviceFilter, customers]
  );
  const openOrders = filteredOrders.filter(
    (o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA'
  );
  const completedOrders = filteredOrders.filter((o) => o.status === 'CONCLUIDA');

  // 3. Técnicos em Campo
  const activeTechnicians = technicians.filter(
    (t) =>
      t.status === 'EM_ATENDIMENTO' ||
      t.status === 'EM_ROTA' ||
      t.workdayStatus === 'EM_JORNADA' ||
      t.isOnline
  );

  // 4. Indicadores Financeiros e Comerciais Reais
  const revenueTransactions = financialTransactions.filter(
    (t) => t.type === 'RECEITA' && isWithinPeriod(t.dueDate)
  );
  const paidRevenue = revenueTransactions
    .filter((t) => t.status === 'PAGO')
    .reduce((sum, t) => sum + t.amount, 0);

  const recurringRevenue =
    financialTransactions
      .filter(
        (t) =>
          t.type === 'RECEITA' &&
          (t.category === 'LOCACAO' ||
            t.category === 'MENSALIDADE_LOCACAO' ||
            t.category === 'SERVICO_REFIL')
      )
      .reduce((sum, t) => sum + t.amount, 0) +
    quotes
      .filter((q) => q.status === 'APROVADO' && (q.monthlyRentalValue || q.monthlyAmount))
      .reduce((sum, q) => sum + (q.monthlyRentalValue || q.monthlyAmount || 0), 0);

  const salesTotal = sales
    .filter((s) => {
      if (s.status === 'CANCELADO' || !isWithinPeriod(s.createdAt)) return false;
      if (channelFilter !== 'ALL') {
        const saleChannel = s.origin || (s.workOrderId ? 'CAMPO' : 'BALCAO_PDV');
        if (saleChannel !== channelFilter) return false;
      }
      return true;
    })
    .reduce((sum, s) => sum + s.totalAmount, 0);

  const handleExportDashboardCsv = () => {
    const rows = [
      ['Indicador', 'Valor', 'Filtro Período', 'Técnico', 'Bairro', 'Serviço', 'Canal'],
      ['OS Filtradas', String(filteredOrders.length), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['OS Abertas', String(openOrders.length), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['OS Concluídas', String(completedOrders.length), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Receita Paga (BRL)', paidRevenue.toFixed(2), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Vendas no Período (BRL)', salesTotal.toFixed(2), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Refis Vencidos', String(vencidos.length), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Conformidade Refis (%)', String(compliancePct), period, techFilter, districtFilter, serviceFilter, channelFilter],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashboard_executivo_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activePipelineValue = crmOpportunities
    .filter((o) => o.stage !== 'FECHADO_PERDIDO' && o.stage !== 'PERDIDO')
    .reduce((sum, o) => sum + (o.expectedValue || o.estimatedValue || 0), 0);

  // 5. Dados para Gráfico de Saúde de Refis (Recharts)
  const filterChartData = [
    { name: 'Vencidos', total: vencidos.length, color: '#DC2626' },
    { name: 'Até 7 dias', total: alerta7.length, color: '#D97706' },
    { name: 'Até 15 dias', total: alerta15.length, color: '#06B6D4' },
    { name: 'Até 30 dias', total: alerta30.length, color: '#006282' },
    { name: 'Em dia', total: emDia.length, color: '#059669' },
  ];

  // 6. Distribuição Geográfica por Bairro (São Luís)
  const districtStats = useMemo(() => {
    const map = new Map<string, { customers: number; orders: number; overdue: number }>();
    customers.forEach((c) => {
      const key = c.district || 'Outros';
      const curr = map.get(key) || { customers: 0, orders: 0, overdue: 0 };
      curr.customers += 1;
      map.set(key, curr);
    });
    workOrders.forEach((o) => {
      const key = o.district || 'Outros';
      const curr = map.get(key) || { customers: 0, orders: 0, overdue: 0 };
      curr.orders += 1;
      map.set(key, curr);
    });
    vencidos.forEach((v) => {
      const key = v.customerDistrict || 'Outros';
      const curr = map.get(key) || { customers: 0, orders: 0, overdue: 0 };
      curr.overdue += 1;
      map.set(key, curr);
    });
    return Array.from(map.entries())
      .map(([district, stats]) => ({ district, ...stats }))
      .sort((a, b) => b.customers + b.orders - (a.customers + a.orders))
      .slice(0, 6);
  }, [customers, workOrders, vencidos]);

  // 7. Agenda Operacional (próximas OS)
  const upcomingOrders = useMemo(
    () =>
      workOrders
        .filter((o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA')
        .slice(0, 5),
    [workOrders]
  );

  // 8. Distribuição por Fabricante
  const brandDistribution = useMemo(() => {
    const counts = purifiers.reduce<Record<string, number>>((acc, p) => {
      acc[p.brand] = (acc[p.brand] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [purifiers]);

  return (
    <div className="space-y-4">
      {/* Cabeçalho Executivo */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] px-4 py-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#006282]">
              Central de Inteligência Operacional & Comercial
            </div>
            <h1 className="da-title-main">
              Olá, {currentUser?.name?.split(' ')[0] || 'Ernesto'}
            </h1>
            <p className="text-[13px] text-[#64748B]">
              Visão consolidada em tempo real da operação Doctor Água em São Luís–MA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
          <Tabs<DashboardPeriod>
            value={period}
            onChange={setPeriod}
            options={[
              { id: 'hoje', label: 'Hoje' },
              { id: '7d', label: '7 dias' },
              { id: '30d', label: '30 dias' },
              { id: 'all', label: 'Todo período' },
            ]}
          />

          <div className="flex items-center gap-2">
            {canCreateEquipment && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Droplets className="w-4 h-4 text-[#006282]" />}
                onClick={() => {
                  setEquipmentToEdit(null);
                  setIsNewEquipmentModalOpen(true);
                }}
              >
                Equipamento
              </Button>
            )}
            {canCreateCustomer && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setIsNewCustomerModalOpen(true)}
              >
                Cliente
              </Button>
            )}
            {canCreateOrder && (
              <Button
                variant="ocean"
                size="sm"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setIsNewOrderModalOpen(true)}
              >
                Nova OS
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="w-4 h-4" />}
              onClick={handleExportDashboardCsv}
            >
              Exportar CSV
            </Button>
          </div>
        </div>
        </div>
        <div className="mt-3 pt-3 border-t border-[#DDE3EA] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <select
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            className="h-8 text-[12px] bg-white border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Todos os Técnicos</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="h-8 text-[12px] bg-white border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Todos os Bairros / Regiões</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="h-8 text-[12px] bg-white border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Todos os Serviços</option>
            <option value="INSTALACAO">Instalação</option>
            <option value="TROCA_REFIL">Troca de Refil</option>
            <option value="MANUTENCAO">Manutenção</option>
            <option value="HIGIENIZACAO">Higienização</option>
          </select>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="h-8 text-[12px] bg-white border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Todos os Canais de Venda</option>
            <option value="BALCAO_PDV">Balcão / PDV</option>
            <option value="CAMPO">Atendimento em Campo</option>
            <option value="WHATSAPP">WhatsApp / IA</option>
          </select>
        </div>
      </div>

      {/* Grid Principal de KPIs Operacionais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Clientes Ativos"
          value={totalCustomers}
          hint={`${pjCount} Pessoa Jurídica · ${pfCount} Pessoa Física`}
          icon={<Users className="w-4 h-4" />}
          tone="ocean"
          onClick={() => setCurrentModule('clientes')}
        />

        <KpiCard
          label="Equipamentos Instalados"
          value={totalPurifiers}
          hint={`Retenção do parque: ${retentionRate}% em conformidade`}
          icon={<Droplets className="w-4 h-4" />}
          tone="ocean"
          trend={{ value: `${retentionRate}%`, positive: retentionRate >= 70 }}
          onClick={() => setCurrentModule('equipamentos')}
        />

        <KpiCard
          label="Trocas de Refis Pendentes"
          value={pendingReplacementsCount}
          hint={`${vencidos.length} vencidos · ${alerta7.length + alerta15.length + alerta30.length} próximos do vencimento`}
          icon={<RotateCw className="w-4 h-4" />}
          tone={vencidos.length > 0 ? 'danger' : 'success'}
          onClick={() => setCurrentModule('trocas_filtros')}
        />

        {canViewOrders ? (
          <KpiCard
            label="Ordens de Serviço"
            value={`${openOrders.length} / ${completedOrders.length}`}
            hint="Abertas vs. concluídas no período"
            icon={<ClipboardList className="w-4 h-4" />}
            tone="default"
            onClick={() => setCurrentModule('ordens_servico')}
          />
        ) : (
          <KpiCard
            label="Taxa de Retenção"
            value={`${retentionRate}%`}
            hint="Purificadores dentro do ciclo preventivo"
            icon={<ShieldCheck className="w-4 h-4" />}
            tone="success"
          />
        )}
      </div>

      {/* Segunda Faixa: Financeiro, Comercial e Equipe de Campo (respeitando RBAC) */}
      {(canViewFinancial || canViewSales || canViewCRM || canViewTechs) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {canViewFinancial && (
            <>
              <KpiCard
                label="Receita Realizada"
                value={formatCurrency(paidRevenue)}
                hint={`${revenueTransactions.length} lançamentos no período`}
                icon={<DollarSign className="w-4 h-4" />}
                tone="success"
                onClick={() => setCurrentModule('financeiro')}
              />
              <KpiCard
                label="Receita Recorrente"
                value={formatCurrency(recurringRevenue)}
                hint="Locações e manutenção preventiva"
                icon={<Activity className="w-4 h-4" />}
                tone="ocean"
                onClick={() => setCurrentModule('financeiro')}
              />
            </>
          )}

          {(canViewSales || canViewCRM) && (
            <KpiCard
              label="Desempenho Comercial"
              value={formatCurrency(canViewCRM ? activePipelineValue : salesTotal)}
              hint={
                canViewCRM
                  ? `${crmOpportunities.length} oportunidades · ${formatCurrency(salesTotal)} em vendas`
                  : `${sales.length} vendas registradas`
              }
              icon={<TrendingUp className="w-4 h-4" />}
              tone="ocean"
              onClick={() => setCurrentModule(canViewCRM ? 'crm' : 'vendas')}
            />
          )}

          {canViewTechs && (
            <KpiCard
              label="Técnicos em Atendimento"
              value={`${activeTechnicians.length} / ${technicians.length}`}
              hint="Equipe ativa ou em rota em São Luís"
              icon={<Wrench className="w-4 h-4" />}
              tone="default"
              onClick={() => setCurrentModule('tecnicos')}
            />
          )}

          {canViewStock && (
            <KpiCard
              label="Risco de Estoque (Crítico)"
              value={inventoryForecastSummary.criticalRiskCount}
              hint={`${inventoryForecastSummary.totalSuggestedReorderUnits} un sugeridas · ${purchaseRequests.filter((r) => r.status === 'AGUARDANDO_APROVACAO').length} aguardando aprovação`}
              icon={<AlertTriangle className="w-4 h-4" />}
              tone={inventoryForecastSummary.criticalRiskCount > 0 ? 'warning' : 'success'}
              onClick={() => setCurrentModule('estoque')}
            />
          )}
        </div>
      )}

      {/* Bloco de Manutenção Preditiva Inteligente */}
      <Card className="space-y-4">
        <CardHeader
          title="Manutenção Preditiva Inteligente"
          subtitle="Previsões baseadas na periodicidade recomendada pelos fabricantes e histórico de trocas (sujeitas à revisão humana)"
          icon={<RotateCw className="w-4 h-4" />}
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCurrentModule('trocas_filtros')}
            >
              Revisar Recomendações
              <ChevronRight className="w-4 h-4" />
            </Button>
          }
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
            <div className="text-[12px] font-semibold text-[#DC2626]">Prioridade Crítica</div>
            <div className="text-2xl font-bold text-[#991B1B] da-tabular mt-1">
              {predictiveSummary.criticalCount}
            </div>
            <div className="text-[12px] text-[#B91C1C] mt-0.5">Contato imediato</div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
            <div className="text-[12px] font-semibold text-[#D97706]">Prioridade Alta</div>
            <div className="text-2xl font-bold text-[#B45309] da-tabular mt-1">
              {predictiveSummary.highCount}
            </div>
            <div className="text-[12px] text-[#B45309] mt-0.5">Vencidos ou até 7 dias</div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#E6F4F8] border border-[#B3DCE8]">
            <div className="text-[12px] font-semibold text-[#006282]">Atrasos Recorrentes</div>
            <div className="text-2xl font-bold text-[#003B4F] da-tabular mt-1">
              {predictiveSummary.frequentDelayersCount}
            </div>
            <div className="text-[12px] text-[#006282] mt-0.5">Clientes que atrasam ciclos</div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-[12px] font-semibold text-[#64748B]">OS Preventivas Ativas</div>
            <div className="text-2xl font-bold text-[#0F172A] da-tabular mt-1">
              {predictiveSummary.withOpenWorkOrderCount}
            </div>
            <div className="text-[12px] text-[#64748B] mt-0.5">
              {predictiveSummary.pendingReviewCount} aguardando revisão
            </div>
          </div>
        </div>

        {predictiveRecommendations.filter((r) => r.priority === 'CRITICA' || r.priority === 'ALTA').length > 0 && (
          <div className="divide-y divide-[#E2E8F0] pt-1">
            {predictiveRecommendations
              .filter((r) => r.priority === 'CRITICA' || r.priority === 'ALTA')
              .slice(0, 3)
              .map((rec) => (
                <div
                  key={rec.purifierId}
                  onClick={() => setCurrentModule('trocas_filtros')}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer hover:bg-[#F8FAFC] px-2 -mx-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A] truncate">
                      {rec.customerName} — {rec.purifierBrand} {rec.purifierModel}
                    </div>
                    <div className="text-[12px] text-[#64748B] truncate">
                      {rec.suggestedActionSummary}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {rec.isFrequentDelayer && <Badge variant="warning">Atraso Recorrente</Badge>}
                    <Badge variant={rec.priority === 'CRITICA' ? 'danger' : 'warning'} dot>
                      {rec.priority}
                    </Badge>
                  </div>
                </div>
              ))}
          </div>
        )}
      </Card>

      {/* Gráficos e Saúde Preventiva */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Gráfico de Barras Interativo: Previsão de Trocas */}
        <Card className="lg:col-span-7 space-y-5">
          <CardHeader
            title="Saúde e Previsão de Trocas de Refis"
            subtitle="Distribuição real dos elementos filtrantes por janela de vencimento"
            icon={<RotateCw className="w-4 h-4" />}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentModule('trocas_filtros')}
              >
                Ver Central de Trocas
                <ChevronRight className="w-4 h-4" />
              </Button>
            }
          />

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filterChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '10px',
                    fontSize: '13px',
                    boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                  }}
                  formatter={(value: unknown) => [`${value} equipamentos`, 'Quantidade']}
                />
                <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={52}>
                  {filterChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E2E8F0]">
            <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA]">
              <div className="text-[11px] font-semibold uppercase text-[#DC2626]">Vencidos</div>
              <div className="text-xl font-bold text-[#991B1B] da-tabular mt-0.5">
                {vencidos.length}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A]">
              <div className="text-[11px] font-semibold uppercase text-[#D97706]">Até 7 dias</div>
              <div className="text-xl font-bold text-[#B45309] da-tabular mt-0.5">
                {alerta7.length}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#ECFEFF] border border-[#A5F3FC]">
              <div className="text-[11px] font-semibold uppercase text-[#0E7490]">15 a 30 dias</div>
              <div className="text-xl font-bold text-[#006282] da-tabular mt-0.5">
                {alerta15.length + alerta30.length}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0]">
              <div className="text-[11px] font-semibold uppercase text-[#059669]">Em dia</div>
              <div className="text-xl font-bold text-[#065F46] da-tabular mt-0.5">
                {emDia.length}
              </div>
            </div>
          </div>
        </Card>

        {/* Parque por Fabricante & Bairros */}
        <Card className="lg:col-span-5 space-y-5">
          <CardHeader
            title="Cobertura Geográfica & Parque"
            subtitle="Concentração de clientes e atendimentos por bairro"
            icon={<MapPin className="w-4 h-4" />}
          />

          <div className="space-y-3">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B]">
              Principais Bairros (São Luís–MA)
            </div>
            <div className="space-y-2">
              {districtStats.map((d) => (
                <div
                  key={d.district}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]/80 text-[13px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[#006282] shrink-0" />
                    <span className="font-semibold text-[#0F172A] truncate">{d.district}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 da-tabular">
                    <Badge variant="ocean">{d.customers} clientes</Badge>
                    <Badge variant="neutral">{d.orders} OS</Badge>
                    {d.overdue > 0 && <Badge variant="danger">{d.overdue} venc.</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[#E2E8F0]">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B]">
              Fabricantes Instalados
            </div>
            <div className="space-y-2">
              {brandDistribution.slice(0, 4).map(([brand, count]) => {
                const percent = Math.round((count / (totalPurifiers || 1)) * 100);
                return (
                  <div key={brand} className="space-y-1">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#0F172A]">{brand}</span>
                      <span className="text-[#64748B] da-tabular">
                        {count} un ({percent}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#006282] rounded-full"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      {/* Agenda Operacional (OS em aberto) */}
      {canViewOrders && (
        <Card className="space-y-4">
          <CardHeader
            title="Agenda Operacional"
            subtitle="Ordens de serviço abertas ou em execução"
            icon={<Calendar className="w-4 h-4" />}
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentModule('ordens_servico')}
              >
                Abrir Ordens de Serviço
                <ChevronRight className="w-4 h-4" />
              </Button>
            }
          />

          {upcomingOrders.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#64748B] flex flex-col items-center gap-2">
              <CheckCircle2 className="w-6 h-6 text-[#059669]" />
              <span>Nenhuma ordem de serviço pendente na fila atual.</span>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {upcomingOrders.map((order) => (
                <div
                  key={order.id}
                  onClick={() => setCurrentModule('ordens_servico')}
                  className="py-3 px-2 -mx-2 rounded-lg hover:bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-[#E6F4F8] text-[#006282] border border-[#B3DCE8] flex items-center justify-center shrink-0">
                      {order.priority === 'URGENTE' ? (
                        <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                      ) : (
                        <Clock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0F172A] truncate">
                        {order.code} — {order.customerName}
                      </div>
                      <div className="text-[12px] text-[#64748B] truncate">
                        {order.district} · {order.scheduledDate} ({order.scheduledTimeWindow}) ·{' '}
                        {order.assignedTechName || 'Aguardando técnico'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={
                        order.priority === 'URGENTE'
                          ? 'danger'
                          : order.status === 'EM_EXECUCAO' || order.status === 'EM_ATENDIMENTO'
                          ? 'turquoise'
                          : 'ocean'
                      }
                      dot
                    >
                      {order.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
