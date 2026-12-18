import React, { useMemo, useState } from 'react';
import {
  Users,
  Droplets,
  RotateCw,
  ClipboardList,
  Wrench,
  DollarSign,
  TrendingUp,
  Calendar,
  MapPin,
  Plus,
  ChevronRight,
  AlertTriangle,
  Activity,
  Download,
  ShoppingBag,
  FileText,
  Boxes,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card, CardHeader, KpiCard, Badge, Button, Tabs, EmptyState } from '../ui';

type DashboardPeriod = 'hoje' | '7d' | '30d' | 'all';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

const getOrderStatusBadge = (status: string) => {
  if (status === 'CONCLUIDA') return <Badge variant="success" dot>Concluída</Badge>;
  if (status === 'CANCELADA') return <Badge variant="neutral">Cancelada</Badge>;
  if (status === 'EM_EXECUCAO' || status === 'EM_ATENDIMENTO') {
    return <Badge variant="turquoise" dot>Em atendimento</Badge>;
  }
  if (status === 'EM_DESLOCAMENTO') return <Badge variant="info" dot>Em deslocamento</Badge>;
  if (status === 'AGENDADA') return <Badge variant="ocean" dot>Agendada</Badge>;
  return <Badge variant="warning" dot>{status.replace(/_/g, ' ')}</Badge>;
};

export const DashboardView: React.FC = () => {
  const {
    customers,
    purifiers,
    filterReplacements,
    workOrders,
    technicians,
    stock,
    financialTransactions,
    sales,
    quotes,
    crmOpportunities,
    predictiveSummary,
    inventoryForecastSummary,
    purchaseRequests,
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
  const canViewAgenda = hasPermission('agenda_rotas', 'canView');
  const canViewCommercialSchedules = hasPermission('agendamentos_comerciais', 'canView');
  const canViewSales = hasPermission('vendas', 'canView');
  const canViewPdv = hasPermission('pdv', 'canView');
  const canViewQuotes = hasPermission('orcamentos_propostas', 'canView');
  const canViewCRM = hasPermission('crm', 'canView');
  const canViewTechs = hasPermission('tecnicos', 'canView');
  const canViewStock = hasPermission('estoque', 'canView');
  const canViewFilters = hasPermission('trocas_filtros', 'canView');

  const todayIso = new Date().toISOString().slice(0, 10);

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

  const vencidos = filterReplacements.filter((f) => f.status === 'VENCIDO');
  const alerta7 = filterReplacements.filter((f) => f.status === 'ALERTA_7_DIAS');
  const alerta15 = filterReplacements.filter((f) => f.status === 'ALERTA_15_DIAS');
  const alerta30 = filterReplacements.filter((f) => f.status === 'ALERTA_30_DIAS');
  const emDia = filterReplacements.filter((f) => f.status === 'EM_DIA');

  const upcomingRefillsCount = alerta7.length + alerta15.length + alerta30.length;
  const pendingReplacementsCount = vencidos.length + upcomingRefillsCount;
  const retentionRate =
    filterReplacements.length > 0
      ? Math.round(((filterReplacements.length - vencidos.length) / filterReplacements.length) * 100)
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
        if (techFilter !== 'ALL' && o.technicianId !== techFilter && o.assignedTechId !== techFilter) return false;
        if (serviceFilter !== 'ALL' && o.type !== serviceFilter) return false;
        if (districtFilter !== 'ALL') {
          const cust = customers.find((c) => c.id === o.customerId);
          if ((cust?.district || o.district) !== districtFilter) return false;
        }
        return true;
      }),
    [workOrders, period, techFilter, districtFilter, serviceFilter, customers]
  );

  const openOrders = filteredOrders.filter(
    (o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA'
  );
  const completedOrders = filteredOrders.filter((o) => o.status === 'CONCLUIDA');

  const overdueOrdersCount = useMemo(
    () =>
      workOrders.filter(
        (o) =>
          o.status !== 'CONCLUIDA' &&
          o.status !== 'CANCELADA' &&
          Boolean(o.scheduledDate) &&
          o.scheduledDate.slice(0, 10) < todayIso
      ).length,
    [workOrders, todayIso]
  );

  const awaitingServiceCount = useMemo(
    () => workOrders.filter((o) => o.status === 'ABERTA' || o.status === 'AGENDADA').length,
    [workOrders]
  );

  // 3. Técnicos em Campo
  const activeTechnicians = technicians.filter(
    (t) =>
      t.status === 'EM_ATENDIMENTO' ||
      t.status === 'EM_ROTA' ||
      t.workdayStatus === 'EM_JORNADA' ||
      t.isOnline
  );

  // 4. Estoque Crítico
  const criticalStockItems = useMemo(
    () => stock.filter((s) => !s.isDeleted && s.currentStock <= s.minStock),
    [stock]
  );

  // 5. Indicadores Financeiros e Comerciais Reais
  const revenueTransactions = financialTransactions.filter(
    (t) => t.type === 'RECEITA' && isWithinPeriod(t.dueDate)
  );
  const paidRevenue = revenueTransactions
    .filter((t) => t.status === 'PAGO')
    .reduce((sum, t) => sum + t.amount, 0);

  const pendingReceivable = financialTransactions
    .filter((t) => t.type === 'RECEITA' && t.status === 'PENDENTE')
    .reduce((sum, t) => sum + t.amount, 0);

  const pendingPayable = financialTransactions
    .filter((t) => t.type === 'DESPESA' && t.status === 'PENDENTE')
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

  const filteredSales = sales.filter((s) => {
    if (s.status === 'CANCELADO' || !isWithinPeriod(s.createdAt)) return false;
    if (channelFilter !== 'ALL') {
      const saleChannel = s.origin || (s.workOrderId ? 'CAMPO' : 'BALCAO_PDV');
      if (saleChannel !== channelFilter) return false;
    }
    return true;
  });

  const salesTotal = filteredSales.reduce((sum, s) => sum + s.totalAmount, 0);

  const activePipelineValue = crmOpportunities
    .filter((o) => o.stage !== 'FECHADO_PERDIDO' && o.stage !== 'PERDIDO')
    .reduce((sum, o) => sum + (o.expectedValue || o.estimatedValue || 0), 0);

  const handleExportDashboardCsv = () => {
    const rows = [
      ['Indicador', 'Valor', 'Período', 'Técnico', 'Bairro', 'Serviço', 'Canal'],
      ['OS Abertas', String(openOrders.length), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['OS Concluídas', String(completedOrders.length), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Trocas Pendentes', String(pendingReplacementsCount), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Refis Vencidos', String(vencidos.length), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Receita Realizada (BRL)', paidRevenue.toFixed(2), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Vendas no Período (BRL)', salesTotal.toFixed(2), period, techFilter, districtFilter, serviceFilter, channelFilter],
      ['Conformidade Refis (%)', String(retentionRate), period, techFilter, districtFilter, serviceFilter, channelFilter],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `visao_geral_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 6. Agenda Operacional (próximos atendimentos reais ordenados por data/horário)
  const upcomingAgenda = useMemo(
    () =>
      filteredOrders
        .filter((o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA')
        .slice()
        .sort((a, b) => (a.scheduledDate || '').localeCompare(b.scheduledDate || ''))
        .slice(0, 6),
    [filteredOrders]
  );

  // 7. Ordens de Serviço Recentes
  const recentOrders = useMemo(
    () =>
      filteredOrders
        .slice()
        .sort((a, b) => (b.createdAt || b.scheduledDate || '').localeCompare(a.createdAt || a.scheduledDate || ''))
        .slice(0, 8),
    [filteredOrders]
  );

  // Acesso Rápido filtrado por RBAC
  const quickActions = [
    canCreateOrder && {
      id: 'nova_os',
      label: 'Nova ordem de serviço',
      icon: <ClipboardList className="w-3.5 h-3.5 text-[#006282]" />,
      onClick: () => setIsNewOrderModalOpen(true),
    },
    canCreateCustomer && {
      id: 'novo_cliente',
      label: 'Novo cliente',
      icon: <Users className="w-3.5 h-3.5 text-[#006282]" />,
      onClick: () => setIsNewCustomerModalOpen(true),
    },
    (canViewAgenda || canViewCommercialSchedules) && {
      id: 'agendar',
      label: 'Agendar serviço',
      icon: <Calendar className="w-3.5 h-3.5 text-[#006282]" />,
      onClick: () => setCurrentModule(canViewAgenda ? 'agenda_rotas' : 'agendamentos_comerciais'),
    },
    canCreateEquipment && {
      id: 'novo_equipamento',
      label: 'Cadastrar equipamento',
      icon: <Droplets className="w-3.5 h-3.5 text-[#006282]" />,
      onClick: () => {
        setEquipmentToEdit(null);
        setIsNewEquipmentModalOpen(true);
      },
    },
    (canViewPdv || canViewSales) && {
      id: 'nova_venda',
      label: 'Nova venda',
      icon: <ShoppingBag className="w-3.5 h-3.5 text-[#006282]" />,
      onClick: () => setCurrentModule(canViewPdv ? 'pdv' : 'vendas'),
    },
    (canViewQuotes || canViewSales) && {
      id: 'novo_orcamento',
      label: 'Gerar orçamento',
      icon: <FileText className="w-3.5 h-3.5 text-[#006282]" />,
      onClick: () => setCurrentModule(canViewQuotes ? 'orcamentos_propostas' : 'vendas'),
    },
  ].filter(Boolean) as Array<{ id: string; label: string; icon: React.ReactNode; onClick: () => void }>;

  // Pendências Operacionais reais
  const operationalAlerts = [
    canViewFilters && {
      id: 'refis_vencidos',
      label: 'Refis vencidos',
      count: vencidos.length,
      description: 'Clientes com troca atrasada',
      tone: vencidos.length > 0 ? 'danger' : 'neutral',
      target: 'trocas_filtros' as const,
    },
    canViewFilters && {
      id: 'refis_proximos',
      label: 'Refis próximos do vencimento',
      count: upcomingRefillsCount,
      description: 'Janela de 7 a 30 dias',
      tone: upcomingRefillsCount > 0 ? 'warning' : 'neutral',
      target: 'trocas_filtros' as const,
    },
    canViewOrders && {
      id: 'os_atrasadas',
      label: 'Ordens de serviço atrasadas',
      count: overdueOrdersCount,
      description: 'Data agendada anterior a hoje',
      tone: overdueOrdersCount > 0 ? 'danger' : 'neutral',
      target: 'ordens_servico' as const,
    },
    canViewOrders && {
      id: 'os_aguardando',
      label: 'Serviços aguardando atendimento',
      count: awaitingServiceCount,
      description: 'OS abertas ou agendadas',
      tone: awaitingServiceCount > 0 ? 'info' : 'neutral',
      target: 'ordens_servico' as const,
    },
    canViewStock && {
      id: 'estoque_critico',
      label: 'Estoque crítico',
      count: criticalStockItems.length,
      description: `${inventoryForecastSummary.totalSuggestedReorderUnits} un sugeridas`,
      tone: criticalStockItems.length > 0 ? 'warning' : 'neutral',
      target: 'estoque' as const,
    },
    canViewFilters && {
      id: 'manutencoes_previstas',
      label: 'Manutenções previstas',
      count: predictiveSummary.criticalCount + predictiveSummary.highCount,
      description: 'Prioridade crítica e alta',
      tone: predictiveSummary.criticalCount > 0 ? 'warning' : 'neutral',
      target: 'trocas_filtros' as const,
    },
  ].filter(Boolean) as Array<{
    id: string;
    label: string;
    count: number;
    description: string;
    tone: 'danger' | 'warning' | 'info' | 'neutral';
    target: 'trocas_filtros' | 'ordens_servico' | 'estoque';
  }>;

  return (
    <div className="space-y-4">
      {/* 1. CABEÇALHO DA PÁGINA */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] px-4 py-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="da-title-main">Visão geral</h1>
            <Badge variant="ocean" dot>
              <MapPin className="w-3 h-3" />
              São Luís – MA (Matriz)
            </Badge>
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
            <Button
              variant="secondary"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportDashboardCsv}
            >
              Exportar CSV
            </Button>
            {canCreateOrder && (
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setIsNewOrderModalOpen(true)}
              >
                Nova ordem de serviço
              </Button>
            )}
          </div>
        </div>

        {/* Filtros operacionais compactos */}
        <div className="mt-2.5 pt-2.5 border-t border-[#DDE3EA] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <select
            value={techFilter}
            onChange={(e) => setTechFilter(e.target.value)}
            className="h-8 text-[12px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Técnico: Todos</option>
            {technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="h-8 text-[12px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Bairro: Todos</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="h-8 text-[12px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Serviço: Todos</option>
            <option value="INSTALACAO">Instalação</option>
            <option value="TROCA_REFIL">Troca de Refil</option>
            <option value="MANUTENCAO">Manutenção</option>
            <option value="HIGIENIZACAO">Higienização</option>
          </select>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="h-8 text-[12px] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md px-2.5 text-[#0F172A] focus:outline-none focus:border-[#006282]"
          >
            <option value="ALL">Canal: Todos</option>
            <option value="BALCAO_PDV">Balcão / PDV</option>
            <option value="CAMPO">Atendimento em Campo</option>
            <option value="WHATSAPP">WhatsApp / IA</option>
          </select>
        </div>
      </div>

      {/* 2. INDICADORES PRIORITÁRIOS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {canViewOrders ? (
          <KpiCard
            label="Ordens de serviço abertas"
            value={openOrders.length}
            hint={`${completedOrders.length} concluídas no período`}
            icon={<ClipboardList className="w-4 h-4" />}
            tone={overdueOrdersCount > 0 ? 'warning' : 'ocean'}
            onClick={() => setCurrentModule('ordens_servico')}
          />
        ) : (
          <KpiCard
            label="Equipamentos ativos"
            value={purifiers.length}
            hint={`${retentionRate}% em conformidade`}
            icon={<Droplets className="w-4 h-4" />}
            tone="ocean"
            onClick={() => setCurrentModule('equipamentos')}
          />
        )}

        <KpiCard
          label="Trocas de refis pendentes"
          value={pendingReplacementsCount}
          hint={`${vencidos.length} vencidos · ${upcomingRefillsCount} próximos`}
          icon={<RotateCw className="w-4 h-4" />}
          tone={vencidos.length > 0 ? 'danger' : 'success'}
          onClick={() => setCurrentModule('trocas_filtros')}
        />

        {canViewTechs ? (
          <KpiCard
            label="Técnicos em atendimento"
            value={`${activeTechnicians.length} / ${technicians.length}`}
            hint="Em rota ou jornada ativa"
            icon={<Wrench className="w-4 h-4" />}
            tone="default"
            onClick={() => setCurrentModule('tecnicos')}
          />
        ) : (
          <KpiCard
            label="Conformidade do parque"
            value={`${retentionRate}%`}
            hint={`${emDia.length} equipamentos em dia`}
            icon={<Droplets className="w-4 h-4" />}
            tone="ocean"
            onClick={() => setCurrentModule('equipamentos')}
          />
        )}

        <KpiCard
          label="Clientes ativos"
          value={totalCustomers}
          hint={`${pjCount} PJ · ${pfCount} PF`}
          icon={<Users className="w-4 h-4" />}
          tone="ocean"
          onClick={() => setCurrentModule('clientes')}
        />
      </div>

      {/* 3. ACESSO RÁPIDO */}
      {quickActions.length > 0 && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] px-3.5 py-2.5 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#64748B] mr-1">
            Acesso rápido
          </span>
          {quickActions.map((act) => (
            <button
              key={act.id}
              type="button"
              onClick={act.onClick}
              className="h-7.5 px-2.5 rounded-md border border-[#DDE3EA] bg-[#F8FAFC] hover:bg-[#E6F4F8] hover:border-[#B3DCE8] text-[12px] font-medium text-[#0F172A] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {act.icon}
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* 4. PENDÊNCIAS OPERACIONAIS + 5. AGENDA OPERACIONAL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Pendências Operacionais */}
        <Card className="lg:col-span-5 space-y-3" padding="md">
          <CardHeader
            title="Pendências operacionais"
            subtitle="Itens que exigem ação ou acompanhamento"
            icon={<AlertTriangle className="w-4 h-4" />}
          />

          {operationalAlerts.length === 0 ? (
            <EmptyState
              title="Sem pendências disponíveis para este perfil"
              description="As pendências são exibidas conforme suas permissões de acesso."
            />
          ) : (
            <div className="divide-y divide-[#DDE3EA]">
              {operationalAlerts.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCurrentModule(item.target)}
                  className="w-full py-2.5 px-2 -mx-2 rounded-md hover:bg-[#F8FAFC] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#0F172A] truncate">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">{item.description}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={
                        item.count === 0
                          ? 'neutral'
                          : item.tone === 'danger'
                          ? 'danger'
                          : item.tone === 'warning'
                          ? 'warning'
                          : 'info'
                      }
                      dot={item.count > 0}
                    >
                      <span className="da-tabular">{item.count}</span>
                    </Badge>
                    <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Agenda Operacional */}
        <Card className="lg:col-span-7 space-y-3" padding="md">
          <CardHeader
            title="Agenda operacional"
            subtitle="Próximos atendimentos agendados"
            icon={<Calendar className="w-4 h-4" />}
            action={
              (canViewAgenda || canViewOrders) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCurrentModule(canViewAgenda ? 'agenda_rotas' : 'ordens_servico')}
                >
                  Agenda completa
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              )
            }
          />

          {!canViewOrders ? (
            <EmptyState
              title="Agenda restrita ao perfil"
              description="Seu perfil não possui acesso à listagem de atendimentos operacionais."
            />
          ) : upcomingAgenda.length === 0 ? (
            <EmptyState
              icon={<Calendar className="w-5 h-5" />}
              title="Nenhum atendimento pendente na agenda"
              description="Não há ordens de serviço abertas ou agendadas para os filtros aplicados."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-[#DDE3EA] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#64748B]">
                    <th className="py-2 pr-3">Horário</th>
                    <th className="py-2 pr-3">Cliente</th>
                    <th className="py-2 pr-3">Serviço</th>
                    <th className="py-2 pr-3">Técnico</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE3EA]/70">
                  {upcomingAgenda.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => setCurrentModule('ordens_servico')}
                      className="hover:bg-[#E6F4F8]/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap font-medium text-[#0F172A] da-tabular">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#64748B]" />
                          <span>{order.scheduledTimeWindow || 'Horário comercial'}</span>
                        </div>
                        <div className="text-[11px] text-[#64748B]">{order.scheduledDate || '—'}</div>
                      </td>
                      <td className="py-2 pr-3 font-semibold text-[#0F172A] max-w-[180px] truncate">
                        {order.customerName}
                      </td>
                      <td className="py-2 pr-3 text-[#475569] whitespace-nowrap">
                        {order.type.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2 pr-3 text-[#475569] whitespace-nowrap">
                        {order.assignedTechName || 'A atribuir'}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        {getOrderStatusBadge(order.status)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* 6. ORDENS DE SERVIÇO RECENTES */}
      {canViewOrders && (
        <Card className="space-y-3" padding="md">
          <CardHeader
            title="Ordens de serviço recentes"
            subtitle="Últimas movimentações operacionais no período selecionado"
            icon={<ClipboardList className="w-4 h-4" />}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentModule('ordens_servico')}
              >
                Ver todas as OS
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            }
          />

          {recentOrders.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="w-5 h-5" />}
              title="Nenhuma ordem de serviço encontrada"
              description="Ajuste o período ou os filtros acima para visualizar ordens de serviço."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#F8FAFC] border-y border-[#DDE3EA] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#64748B]">
                    <th className="py-2 px-3">Número da OS</th>
                    <th className="py-2 px-3">Cliente</th>
                    <th className="py-2 px-3">Serviço</th>
                    <th className="py-2 px-3">Técnico</th>
                    <th className="py-2 px-3">Data</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DDE3EA]/70">
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2 px-3 font-semibold text-[#006282] da-tabular whitespace-nowrap">
                        {order.code}
                      </td>
                      <td className="py-2 px-3 font-medium text-[#0F172A] max-w-[220px] truncate">
                        {order.customerName}
                      </td>
                      <td className="py-2 px-3 text-[#475569] whitespace-nowrap">
                        {order.type.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2 px-3 text-[#475569] whitespace-nowrap">
                        {order.assignedTechName || 'Não atribuído'}
                      </td>
                      <td className="py-2 px-3 text-[#64748B] da-tabular whitespace-nowrap">
                        {(order.scheduledDate || order.createdAt || '—').slice(0, 10)}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {getOrderStatusBadge(order.status)}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setCurrentModule('ordens_servico')}
                          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#006282] hover:text-[#004E68] cursor-pointer"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* 7. RESUMO FINANCEIRO E COMERCIAL */}
      {(canViewFinancial || canViewSales || canViewCRM) && (
        <Card className="space-y-3" padding="md">
          <CardHeader
            title="Resumo financeiro e comercial"
            subtitle="Indicadores reais de faturamento, recorrência e desempenho de vendas"
            icon={<DollarSign className="w-4 h-4" />}
            action={
              <div className="flex items-center gap-2">
                {canViewFinancial && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setCurrentModule('financeiro')}
                  >
                    Abrir Financeiro
                  </Button>
                )}
                {(canViewSales || canViewCRM) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setCurrentModule(canViewCRM ? 'crm' : 'vendas')}
                  >
                    Comercial
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>
            }
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {canViewFinancial && (
              <>
                <KpiCard
                  label="Receita realizada"
                  value={formatCurrency(paidRevenue)}
                  hint={`${revenueTransactions.length} lançamentos no período`}
                  icon={<DollarSign className="w-4 h-4" />}
                  tone="success"
                  onClick={() => setCurrentModule('financeiro')}
                />
                <KpiCard
                  label="Receita recorrente"
                  value={formatCurrency(recurringRevenue)}
                  hint="Locações e planos preventivos"
                  icon={<Activity className="w-4 h-4" />}
                  tone="ocean"
                  onClick={() => setCurrentModule('financeiro')}
                />
                <KpiCard
                  label="Contas a receber / pagar"
                  value={formatCurrency(pendingReceivable)}
                  hint={`A pagar em aberto: ${formatCurrency(pendingPayable)}`}
                  icon={<Boxes className="w-4 h-4" />}
                  tone="default"
                  onClick={() => setCurrentModule('financeiro')}
                />
              </>
            )}

            {(canViewSales || canViewCRM) && (
              <KpiCard
                label="Desempenho comercial"
                value={formatCurrency(salesTotal)}
                hint={
                  canViewCRM
                    ? `${filteredSales.length} vendas · Pipeline ativo: ${formatCurrency(activePipelineValue)}`
                    : `${filteredSales.length} vendas registradas`
                }
                icon={<TrendingUp className="w-4 h-4" />}
                tone="ocean"
                onClick={() => setCurrentModule(canViewCRM ? 'crm' : 'vendas')}
              />
            )}
          </div>

          {canViewStock && purchaseRequests.filter((r) => r.status === 'AGUARDANDO_APROVACAO').length > 0 && (
            <div className="pt-2 border-t border-[#DDE3EA] flex items-center justify-between text-[12px]">
              <span className="text-[#475569]">
                Solicitações de compra aguardando aprovação administrativa:{' '}
                <strong className="text-[#0F172A] da-tabular">
                  {purchaseRequests.filter((r) => r.status === 'AGUARDANDO_APROVACAO').length}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setCurrentModule('estoque')}
                className="font-semibold text-[#006282] hover:underline cursor-pointer"
              >
                Revisar reposição
              </button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
};
