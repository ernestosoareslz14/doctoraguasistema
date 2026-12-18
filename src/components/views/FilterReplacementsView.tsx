import React, { useMemo, useState } from 'react';
import {
  RotateCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Send,
  Calendar,
  Plus,
  MessageSquare,
  MapPin,
  Droplets,
  DollarSign,
  Eye,
  Wrench,
  History,
  Phone,
  Building2,
  User,
  Layers,
  Info,
  RefreshCw,
  ThumbsUp,
  PauseCircle,
  XCircle,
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
import { hasCustomerChannelConsent } from '../../services/auditLgpdBackupService';
import { FilterStatus } from '../../types';
import {
  PredictivePriority,
  PredictiveRecommendation,
} from '../../utils/predictiveMaintenance';
import {
  PageHeader,
  KpiCard,
  Card,
  CardHeader,
  Badge,
  Button,
  Tabs,
  SearchInput,
  Select,
  DataTable,
  DataTableColumn,
  DropdownMenu,
  Drawer,
  Modal,
} from '../ui';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

export const FilterReplacementsView: React.FC = () => {
  const {
    filterReplacements,
    predictiveRecommendations,
    predictiveSummary,
    reviewPredictiveRecommendation,
    createPredictiveWorkOrder,
    recalculatePredictiveMaintenance,
    purifiers,
    customers,
    workOrders,
    stock,
    triggerWhatsAppReminder,
    generateBatchFilterWorkOrders,
    setIsNewOrderModalOpen,
    searchQuery,
    hasPermission,
    setCurrentModule,
    showToast,
  } = useApp();

  const canCreateOrder = hasPermission('ordens_servico', 'canCreate');
  const canEditFilters = hasPermission('trocas_filtros', 'canEdit');
  const canSendWhatsApp =
    hasPermission('ia_whatsapp', 'canCreate') || canEditFilters;
  const canViewFinancial =
    hasPermission('financeiro', 'canView') || hasPermission('vendas', 'canView');

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FilterStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | PredictivePriority>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('ALL');
  const [refillFilter, setRefillFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'LISTA' | 'CALENDARIO'>('LISTA');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const [selectedForWhatsApp, setSelectedForWhatsApp] = useState<string | null>(null);
  const [detailPurifierId, setDetailPurifierId] = useState<string | null>(null);

  // Clientes elegíveis à campanha de lembretes (vencidos ou <= 30d COM consentimento registrado)
  const campaignEligible = useMemo(() => {
    return predictiveRecommendations.filter((rec) => {
      if (rec.daysRemaining > 30) return false;
      const cust = customers.find((c) => c.id === rec.customerId);
      return cust ? hasCustomerChannelConsent(cust, 'WHATSAPP') : false;
    });
  }, [predictiveRecommendations, customers]);

  const handleTriggerCampaign = () => {
    if (campaignEligible.length === 0) {
      showToast('Nenhum cliente elegível com consentimento registrado para campanha neste momento.', 'info');
      return;
    }
    let dispatched = 0;
    campaignEligible.forEach((rec) => {
      const legacy = filterReplacements.find((f) => f.purifierId === rec.purifierId);
      if (legacy && !legacy.whatsappNotified) {
        triggerWhatsAppReminder(legacy.id);
        dispatched += 1;
      }
    });
    showToast(
      dispatched > 0
        ? `Campanha preparada e disparada para ${dispatched} cliente(s) com consentimento LGPD.`
        : `Todos os ${campaignEligible.length} clientes elegíveis com consentimento já foram notificados.`,
      'success'
    );
  };

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  // Listas únicas para filtros
  const districts = useMemo(
    () =>
      Array.from(
        new Set(predictiveRecommendations.map((f) => f.customerDistrict).filter(Boolean))
      ).sort(),
    [predictiveRecommendations]
  );

  const equipments = useMemo(
    () =>
      Array.from(
        new Set(
          predictiveRecommendations
            .map((f) => `${f.purifierBrand} ${f.purifierModel}`)
            .filter(Boolean)
        )
      ).sort(),
    [predictiveRecommendations]
  );

  const refills = useMemo(
    () =>
      Array.from(
        new Set(predictiveRecommendations.map((f) => f.refillModel).filter(Boolean))
      ).sort(),
    [predictiveRecommendations]
  );

  const vencidos = predictiveRecommendations.filter((f) => f.status === 'VENCIDO');
  const proximos = predictiveRecommendations.filter(
    (f) =>
      f.status === 'ALERTA_7_DIAS' ||
      f.status === 'ALERTA_15_DIAS' ||
      f.status === 'ALERTA_30_DIAS'
  );
  const emDia = predictiveRecommendations.filter((f) => f.status === 'EM_DIA');

  const scheduledReplacementOrders = workOrders.filter(
    (o) =>
      (o.type === 'TROCA_REFIL' ||
        o.type === 'MANUTENCAO_PREVENTIVA' ||
        o.type === 'HIGIENIZACAO_PREVENTIVA') &&
      o.status !== 'CONCLUIDA' &&
      o.status !== 'CANCELADA'
  );

  // Receita potencial estimada com base nos preços reais do estoque
  const estimatedRevenueData = useMemo(() => {
    const refillStockItems = stock.filter((s) => !s.isDeleted && s.category === 'REFIL');
    let totalPotential = 0;
    let matchedCount = 0;

    [...vencidos, ...proximos].forEach((item) => {
      const refLower = item.refillModel.toLowerCase();
      const match = refillStockItems.find(
        (s) =>
          refLower.includes(s.name.toLowerCase()) ||
          s.name.toLowerCase().includes(refLower) ||
          s.compatibleModels.some((m) =>
            item.purifierModel.toLowerCase().includes(m.toLowerCase())
          )
      );
      if (match && match.salePrice > 0) {
        totalPotential += match.salePrice;
        matchedCount += 1;
      }
    });

    return { totalPotential, matchedCount };
  }, [stock, vencidos, proximos]);

  const chartData = [
    { name: 'Vencidos', total: vencidos.length, color: '#DC2626' },
    {
      name: 'Até 7 dias',
      total: predictiveRecommendations.filter((f) => f.status === 'ALERTA_7_DIAS').length,
      color: '#D97706',
    },
    {
      name: 'Até 15 dias',
      total: predictiveRecommendations.filter((f) => f.status === 'ALERTA_15_DIAS').length,
      color: '#06B6D4',
    },
    {
      name: 'Até 30 dias',
      total: predictiveRecommendations.filter((f) => f.status === 'ALERTA_30_DIAS').length,
      color: '#006282',
    },
    { name: 'Em dia', total: emDia.length, color: '#059669' },
  ];

  // Filtragem combinada (cliente, equipamento, bairro, período e prioridade)
  const filtered = useMemo(() => {
    return predictiveRecommendations.filter((item) => {
      const matchesSearch =
        !effectiveSearch ||
        item.customerName.toLowerCase().includes(effectiveSearch) ||
        item.customerDistrict.toLowerCase().includes(effectiveSearch) ||
        item.purifierModel.toLowerCase().includes(effectiveSearch) ||
        item.purifierBrand.toLowerCase().includes(effectiveSearch) ||
        item.refillModel.toLowerCase().includes(effectiveSearch);

      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || item.priority === priorityFilter;
      const matchesDistrict =
        districtFilter === 'ALL' || item.customerDistrict === districtFilter;
      const matchesEquipment =
        equipmentFilter === 'ALL' ||
        `${item.purifierBrand} ${item.purifierModel}` === equipmentFilter;
      const matchesRefill = refillFilter === 'ALL' || item.refillModel === refillFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesDistrict &&
        matchesEquipment &&
        matchesRefill
      );
    });
  }, [
    predictiveRecommendations,
    effectiveSearch,
    statusFilter,
    priorityFilter,
    districtFilter,
    equipmentFilter,
    refillFilter,
  ]);

  const previewItem = filterReplacements.find((f) => f.id === selectedForWhatsApp);
  const detailItem = detailPurifierId
    ? predictiveRecommendations.find((r) => r.purifierId === detailPurifierId) || null
    : null;
  const detailCustomer = detailItem
    ? customers.find((c) => c.id === detailItem.customerId)
    : undefined;
  const detailPurifier = detailItem
    ? purifiers.find((p) => p.id === detailItem.purifierId)
    : undefined;

  const findFilterReplacementId = (purifierId: string) =>
    filterReplacements.find((f) => f.purifierId === purifierId)?.id;

  const renderPriorityBadge = (priority: PredictivePriority) => {
    if (priority === 'CRITICA') return <Badge variant="danger" dot>Crítica</Badge>;
    if (priority === 'ALTA') return <Badge variant="warning" dot>Alta</Badge>;
    if (priority === 'MEDIA') return <Badge variant="ocean" dot>Média</Badge>;
    return <Badge variant="neutral">Baixa</Badge>;
  };

  const renderStatusBadge = (item: PredictiveRecommendation) => {
    if (item.status === 'VENCIDO') {
      return (
        <Badge variant="danger" dot>
          Vencido ({Math.abs(item.daysRemaining)}d atrás)
        </Badge>
      );
    }
    if (item.status === 'ALERTA_7_DIAS') {
      return (
        <Badge variant="warning" dot>
          Vence em {item.daysRemaining}d
        </Badge>
      );
    }
    if (item.status === 'ALERTA_15_DIAS' || item.status === 'ALERTA_30_DIAS') {
      return (
        <Badge variant="turquoise" dot>
          Vence em {item.daysRemaining}d
        </Badge>
      );
    }
    return (
      <Badge variant="success" dot>
        Em dia ({item.daysRemaining}d)
      </Badge>
    );
  };

  const columns: DataTableColumn<PredictiveRecommendation>[] = [
    {
      key: 'customer',
      header: 'Cliente / Bairro',
      render: (item) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[#0F172A]">{item.customerName}</span>
            {item.isFrequentDelayer && (
              <Badge variant="warning">Atraso Recorrente</Badge>
            )}
          </div>
          <div className="text-[12px] text-[#64748B] flex items-center gap-1">
            <MapPin className="w-3 h-3 text-[#006282] shrink-0" />
            <span>
              {item.customerDistrict} · {item.customerPhone}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'equipment',
      header: 'Equipamento & Ciclo Fabricante',
      render: (item) => (
        <div>
          <div className="font-medium text-[#0F172A]">
            {item.purifierBrand} {item.purifierModel}
          </div>
          <div className="text-[12px] text-[#006282] font-medium mt-0.5">
            {item.refillModel} · Ciclo {item.recommendedCycleMonths} meses
          </div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Previsão',
      render: (item) => (
        <div className="da-tabular">
          <div className="text-[13px] font-semibold text-[#0F172A]">
            {item.nextReplacementDate}
          </div>
          <div className="text-[12px] text-[#64748B]">
            Última: {item.lastReplacementDate}
          </div>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Prioridade & Status',
      render: (item) => (
        <div className="flex flex-col items-start gap-1">
          {renderPriorityBadge(item.priority)}
          {renderStatusBadge(item)}
        </div>
      ),
    },
    {
      key: 'suggestion',
      header: 'Sugestão & OS',
      render: (item) => (
        <div className="space-y-1 max-w-[230px]">
          {item.hasOpenWorkOrder ? (
            <Badge variant="ocean" dot>
              OS {item.openWorkOrderCode} aberta
            </Badge>
          ) : (
            <div className="text-[12px] text-[#0F172A] font-medium">
              {item.suggestedContactWindow}
            </div>
          )}
          <div className="text-[11px] text-[#64748B]">
            Revisão: {item.review.status.replace(/_/g, ' ')}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (item) => {
        const legacyId = findFilterReplacementId(item.purifierId);
        return (
          <DropdownMenu
            triggerLabel={`Ações para ${item.customerName}`}
            actions={[
              {
                label: 'Ver detalhes, histórico e revisar',
                icon: <Eye className="w-4 h-4 text-[#006282]" />,
                onClick: () => setDetailPurifierId(item.purifierId),
              },
              ...(canCreateOrder
                ? [
                    {
                      label: item.hasOpenWorkOrder
                        ? `OS ${item.openWorkOrderCode} já aberta`
                        : 'Gerar OS Preditiva',
                      icon: <Wrench className="w-4 h-4 text-[#006282]" />,
                      disabled: item.hasOpenWorkOrder,
                      onClick: () => createPredictiveWorkOrder(item.purifierId),
                    },
                  ]
                : []),
              ...(canSendWhatsApp && legacyId
                ? [
                    {
                      label: 'Sugerir contato DoctorBot',
                      icon: <MessageSquare className="w-4 h-4 text-[#059669]" />,
                      onClick: () => setSelectedForWhatsApp(legacyId),
                    },
                  ]
                : []),
              ...(canEditFilters
                ? [
                    {
                      label: 'Aprovar recomendação',
                      icon: <ThumbsUp className="w-4 h-4 text-[#059669]" />,
                      onClick: () =>
                        reviewPredictiveRecommendation(item.purifierId, 'APROVADA'),
                    },
                    {
                      label: 'Adiar recomendação',
                      icon: <PauseCircle className="w-4 h-4 text-[#D97706]" />,
                      onClick: () =>
                        reviewPredictiveRecommendation(item.purifierId, 'ADIADA'),
                    },
                  ]
                : []),
            ]}
          />
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cabeçalho com título, descrição e ações principais */}
      <PageHeader
        eyebrow="Manutenção Preditiva Inteligente · Fabricantes & Histórico"
        title="Gestão Preditiva de Trocas de Refis"
        description="Previsão automática de substituições baseada na periodicidade recomendada pelos fabricantes e histórico de atendimentos, com revisão humana e prevenção de OS duplicadas."
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              icon={<RefreshCw className="w-4 h-4 text-[#006282]" />}
              onClick={recalculatePredictiveMaintenance}
            >
              Recalcular Previsões
            </Button>
            {canSendWhatsApp && (
              <Button
                variant="secondary"
                size="md"
                icon={<Send className="w-4 h-4 text-[#059669]" />}
                onClick={handleTriggerCampaign}
              >
                Campanha LGPD ({campaignEligible.length})
              </Button>
            )}
            {canCreateOrder && vencidos.length > 0 && (
              <Button
                variant="secondary"
                size="md"
                icon={<Layers className="w-4 h-4 text-[#006282]" />}
                onClick={generateBatchFilterWorkOrders}
              >
                Gerar OS em Lote
              </Button>
            )}
            {canCreateOrder && (
              <Button
                variant="ocean"
                size="md"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setIsNewOrderModalOpen(true)}
              >
                Agendar Nova Troca
              </Button>
            )}
          </>
        }
      />

      {/* Aviso obrigatório de transparência técnica */}
      <div className="p-3.5 rounded-xl bg-[#E6F4F8] border border-[#B3DCE8] flex items-start gap-2.5 text-[13px] text-[#003B4F]">
        <Info className="w-4 h-4 text-[#006282] shrink-0 mt-0.5" />
        <span>
          <strong>Nota técnica:</strong> As previsões abaixo calculam a data estimada com base na periodicidade recomendada por cada fabricante (6, 9 ou 12 meses) e no histórico real de trocas — não substituem a medição física do elemento filtrante (TDS/vazão) em campo.
        </span>
      </div>

      {/* Cards de resumo + Receita Potencial */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Prioridade Crítica / Vencidos"
          value={`${predictiveSummary.criticalCount} / ${vencidos.length}`}
          hint={`${predictiveSummary.frequentDelayersCount} clientes com atraso recorrente`}
          icon={<AlertTriangle className="w-4 h-4" />}
          tone={vencidos.length > 0 ? 'danger' : 'default'}
          onClick={() => {
            setStatusFilter('VENCIDO');
            setPage(1);
          }}
        />
        <KpiCard
          label="Próximas do Vencimento"
          value={proximos.length}
          hint="Janela preventiva de até 30 dias"
          icon={<Clock className="w-4 h-4" />}
          tone="warning"
          onClick={() => {
            setStatusFilter('ALERTA_30_DIAS');
            setPage(1);
          }}
        />
        <KpiCard
          label="Equipamentos Em Dia"
          value={emDia.length}
          hint="Dentro do ciclo do fabricante"
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="success"
          onClick={() => {
            setStatusFilter('EM_DIA');
            setPage(1);
          }}
        />
        <KpiCard
          label="Trocas Agendadas (OS)"
          value={scheduledReplacementOrders.length}
          hint="Duplicidade bloqueada automaticamente"
          icon={<Calendar className="w-4 h-4" />}
          tone="ocean"
          onClick={() => setCurrentModule('ordens_servico')}
        />
        <KpiCard
          label="Receita Potencial"
          value={
            canViewFinancial && estimatedRevenueData.matchedCount > 0
              ? formatCurrency(estimatedRevenueData.totalPotential)
              : '—'
          }
          hint={
            canViewFinancial
              ? estimatedRevenueData.matchedCount > 0
                ? `Baseado em ${estimatedRevenueData.matchedCount} refis catalogados`
                : 'Sem tabela de preços vinculada'
              : 'Restrito ao perfil financeiro'
          }
          icon={<DollarSign className="w-4 h-4" />}
          tone="default"
        />
      </div>

      {/* Gráfico de Previsão por Período */}
      <Card className="space-y-4">
        <CardHeader
          title="Previsão de Substituições por Período"
          subtitle="Distribuição real dos equipamentos conforme periodicidade recomendada pelo fabricante"
          icon={<RotateCw className="w-4 h-4" />}
        />
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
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
                }}
                formatter={(value: unknown) => [`${value} equipamentos`, 'Total']}
              />
              <Bar dataKey="total" radius={[8, 8, 0, 0]} maxBarSize={56}>
                {chartData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Filtros Avançados */}
      <Card padding="sm" className="space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <Tabs<'ALL' | FilterStatus>
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            options={[
              { id: 'ALL', label: 'Todos', count: predictiveRecommendations.length },
              { id: 'VENCIDO', label: 'Vencidos', count: vencidos.length },
              {
                id: 'ALERTA_7_DIAS',
                label: 'Até 7 dias',
                count: predictiveRecommendations.filter((f) => f.status === 'ALERTA_7_DIAS')
                  .length,
              },
              {
                id: 'ALERTA_15_DIAS',
                label: 'Até 15 dias',
                count: predictiveRecommendations.filter((f) => f.status === 'ALERTA_15_DIAS')
                  .length,
              },
              {
                id: 'ALERTA_30_DIAS',
                label: 'Até 30 dias',
                count: predictiveRecommendations.filter((f) => f.status === 'ALERTA_30_DIAS')
                  .length,
              },
              { id: 'EM_DIA', label: 'Em Dia', count: emDia.length },
            ]}
          />

          <div className="flex flex-wrap items-center gap-3">
            <Tabs<'LISTA' | 'CALENDARIO'>
              value={viewMode}
              onChange={setViewMode}
              options={[
                { id: 'LISTA', label: 'Lista' },
                { id: 'CALENDARIO', label: 'Calendário de Trocas' },
              ]}
            />
            <div className="text-[13px] text-[#64748B] da-tabular">
              Exibindo <strong className="text-[#0F172A]">{filtered.length}</strong> previsões
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-[#E2E8F0]">
          <SearchInput
            value={localSearch}
            onChange={(v) => {
              setLocalSearch(v);
              setPage(1);
            }}
            placeholder="Filtrar por cliente..."
          />

          <Select
            aria-label="Filtrar por prioridade"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as 'ALL' | PredictivePriority);
              setPage(1);
            }}
          >
            <option value="ALL">Todas as prioridades</option>
            <option value="CRITICA">Prioridade Crítica</option>
            <option value="ALTA">Prioridade Alta</option>
            <option value="MEDIA">Prioridade Média</option>
            <option value="BAIXA">Prioridade Baixa</option>
          </Select>

          <Select
            aria-label="Filtrar por bairro"
            value={districtFilter}
            onChange={(e) => {
              setDistrictFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Todos os bairros</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filtrar por equipamento"
            value={equipmentFilter}
            onChange={(e) => {
              setEquipmentFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Todos os equipamentos</option>
            {equipments.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filtrar por refil"
            value={refillFilter}
            onChange={(e) => {
              setRefillFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">Todos os refis</option>
            {refills.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {/* Tabela Moderna ou Calendário Mensal de Trocas Previstas */}
      {viewMode === 'CALENDARIO' ? (
        <Card className="space-y-4">
          <CardHeader
            title="Calendário de Trocas Previstas"
            subtitle="Programação mensal das substituições calculadas por equipamento"
            icon={<Calendar className="w-4 h-4" />}
            action={
              <input
                type="month"
                aria-label="Mês do calendário de trocas"
                value={calendarMonth}
                onChange={(e) => setCalendarMonth(e.target.value)}
                className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
              />
            }
          />
          {(() => {
            const monthItems = filtered.filter((item) =>
              item.nextReplacementDate.startsWith(calendarMonth)
            );
            const grouped = monthItems.reduce<Record<string, PredictiveRecommendation[]>>(
              (acc, it) => {
                acc[it.nextReplacementDate] = acc[it.nextReplacementDate] || [];
                acc[it.nextReplacementDate].push(it);
                return acc;
              },
              {}
            );
            const sortedDates = Object.keys(grouped).sort();
            if (sortedDates.length === 0) {
              return (
                <div className="py-10 text-center text-sm text-[#64748B]">
                  Nenhuma troca prevista para {calendarMonth}. Selecione outro mês ou ajuste os filtros.
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {sortedDates.map((dateKey) => (
                  <div
                    key={dateKey}
                    className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-2.5"
                  >
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                      <span className="font-bold text-sm text-[#006282] da-tabular">
                        {dateKey}
                      </span>
                      <Badge variant="ocean">{grouped[dateKey].length} troca(s)</Badge>
                    </div>
                    <div className="space-y-2">
                      {grouped[dateKey].map((rec) => (
                        <button
                          key={rec.purifierId}
                          type="button"
                          onClick={() => setDetailPurifierId(rec.purifierId)}
                          className="w-full text-left p-2.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#006282] transition-colors cursor-pointer"
                        >
                          <div className="font-semibold text-xs text-[#0F172A]">
                            {rec.customerName}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {rec.purifierBrand} {rec.purifierModel} · {rec.customerDistrict}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </Card>
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          keyExtractor={(item) => item.purifierId}
          onRowClick={(item) => setDetailPurifierId(item.purifierId)}
          page={page}
          pageSize={8}
          onPageChange={setPage}
          emptyIcon={<RotateCw className="w-6 h-6" />}
          emptyTitle="Nenhuma previsão encontrada"
          emptyDescription="Não há equipamentos correspondentes aos filtros selecionados."
        />
      )}

      {/* Painel Lateral (Drawer) para Detalhamento, Revisão Humana e Histórico */}
      <Drawer
        open={Boolean(detailItem)}
        onClose={() => setDetailPurifierId(null)}
        title={detailItem ? detailItem.customerName : ''}
        subtitle={
          detailItem
            ? `${detailItem.purifierBrand} ${detailItem.purifierModel} · ${detailItem.customerDistrict}`
            : ''
        }
        footer={
          detailItem && (
            <>
              {canSendWhatsApp && findFilterReplacementId(detailItem.purifierId) && (
                <Button
                  variant="secondary"
                  icon={<MessageSquare className="w-4 h-4 text-[#059669]" />}
                  onClick={() => {
                    const legacyId = findFilterReplacementId(detailItem.purifierId);
                    setDetailPurifierId(null);
                    if (legacyId) setSelectedForWhatsApp(legacyId);
                  }}
                >
                  Disparar DoctorBot
                </Button>
              )}
              {canCreateOrder && (
                <Button
                  variant="ocean"
                  icon={<Wrench className="w-4 h-4" />}
                  disabled={detailItem.hasOpenWorkOrder}
                  onClick={() => {
                    createPredictiveWorkOrder(detailItem.purifierId);
                    setDetailPurifierId(null);
                  }}
                >
                  {detailItem.hasOpenWorkOrder
                    ? `OS ${detailItem.openWorkOrderCode} Ativa`
                    : 'Gerar OS Preditiva'}
                </Button>
              )}
            </>
          )
        }
      >
        {detailItem && (
          <div className="space-y-6">
            {/* Status e Prioridade */}
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {renderPriorityBadge(detailItem.priority)}
                {renderStatusBadge(detailItem)}
              </div>
              <p className="text-[13px] text-[#0F172A] font-medium">
                {detailItem.suggestedActionSummary}
              </p>
              <p className="text-[12px] text-[#64748B]">{detailItem.disclaimer}</p>
            </div>

            {/* Revisão Humana da Recomendação */}
            {canEditFilters && (
              <div className="space-y-2.5">
                <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#64748B]">
                  Revisão Humana da Recomendação
                </h3>
                <div className="p-4 rounded-xl border border-[#E2E8F0] space-y-3">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="text-[#64748B]">Status atual:</span>
                    <Badge
                      variant={
                        detailItem.review.status === 'APROVADA'
                          ? 'success'
                          : detailItem.review.status === 'ADIADA'
                          ? 'warning'
                          : detailItem.review.status === 'DESCARTADA'
                          ? 'danger'
                          : 'neutral'
                      }
                    >
                      {detailItem.review.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<ThumbsUp className="w-3.5 h-3.5 text-[#059669]" />}
                      onClick={() =>
                        reviewPredictiveRecommendation(detailItem.purifierId, 'APROVADA')
                      }
                    >
                      Aprovar
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<PauseCircle className="w-3.5 h-3.5 text-[#D97706]" />}
                      onClick={() =>
                        reviewPredictiveRecommendation(detailItem.purifierId, 'ADIADA')
                      }
                    >
                      Adiar
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<XCircle className="w-3.5 h-3.5 text-[#DC2626]" />}
                      onClick={() =>
                        reviewPredictiveRecommendation(detailItem.purifierId, 'DESCARTADA')
                      }
                    >
                      Descartar
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Dados do Cliente */}
            <div className="space-y-3">
              <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#64748B]">
                Perfil do Cliente & Frequência
              </h3>
              <div className="p-4 rounded-xl border border-[#E2E8F0] space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5 text-[#0F172A] font-semibold">
                    {detailCustomer?.type === 'PESSOA_JURIDICA' ? (
                      <Building2 className="w-4 h-4 text-[#006282]" />
                    ) : (
                      <User className="w-4 h-4 text-[#006282]" />
                    )}
                    <span>{detailItem.customerName}</span>
                  </div>
                  {detailItem.isFrequentDelayer && (
                    <Badge variant="warning">Atraso Recorrente</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2.5 text-[#64748B] text-[13px]">
                  <Phone className="w-4 h-4" />
                  <span>{detailItem.customerPhone}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#64748B] text-[13px]">
                  <MapPin className="w-4 h-4" />
                  <span>
                    {detailPurifier?.addressStreet
                      ? `${detailPurifier.addressStreet}, ${detailItem.customerDistrict}`
                      : detailItem.customerDistrict}
                  </span>
                </div>
              </div>
            </div>

            {/* Dados do Equipamento */}
            <div className="space-y-3">
              <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#64748B]">
                Equipamento & Fabricante
              </h3>
              <div className="p-4 rounded-xl border border-[#E2E8F0] grid grid-cols-2 gap-3 text-[13px]">
                <div>
                  <div className="text-[#64748B]">Equipamento</div>
                  <div className="font-semibold text-[#0F172A] mt-0.5">
                    {detailItem.purifierBrand} {detailItem.purifierModel}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">Refil Homologado</div>
                  <div className="font-semibold text-[#006282] mt-0.5">
                    {detailItem.refillModel}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">Periodicidade Fabricante</div>
                  <div className="font-medium text-[#0F172A] mt-0.5 da-tabular">
                    {detailItem.recommendedCycleMonths} meses
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">Canal Sugerido</div>
                  <div className="font-medium text-[#0F172A] mt-0.5">
                    {detailItem.suggestedContactChannel}
                  </div>
                </div>
              </div>
            </div>

            {/* Histórico de Substituições */}
            <div className="space-y-3">
              <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                <History className="w-4 h-4" />
                <span>Histórico de Substituições</span>
              </h3>

              {detailPurifier?.replacementHistory &&
              detailPurifier.replacementHistory.length > 0 ? (
                <div className="space-y-2.5">
                  {detailPurifier.replacementHistory.map((hist) => (
                    <div
                      key={hist.id}
                      className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-1 text-[13px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F172A]">
                          {hist.refillModel}
                        </span>
                        <span className="text-[12px] text-[#64748B] da-tabular">
                          {hist.date}
                        </span>
                      </div>
                      <div className="text-[12px] text-[#64748B]">
                        Técnico: {hist.technicianName || 'Equipe Doctor Água'}
                        {hist.workOrderCode ? ` · OS ${hist.workOrderCode}` : ''}
                      </div>
                      {hist.observations && (
                        <p className="text-[12px] text-[#475569] pt-1">
                          {hist.observations}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-[#64748B]">
                  Última substituição registrada em{' '}
                  <strong className="text-[#0F172A]">{detailItem.lastReplacementDate}</strong>.
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Modal de Prévia do WhatsApp DoctorBot */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setSelectedForWhatsApp(null)}
        title="Disparo DoctorBot WhatsApp"
        subtitle="Integração oficial WhatsApp Cloud API"
        icon={<MessageSquare className="w-4 h-4" />}
        footer={
          previewItem && (
            <>
              <Button variant="secondary" onClick={() => setSelectedForWhatsApp(null)}>
                Cancelar
              </Button>
              <Button
                variant="ocean"
                icon={<Send className="w-4 h-4" />}
                onClick={() => {
                  triggerWhatsAppReminder(previewItem.id);
                  setSelectedForWhatsApp(null);
                }}
              >
                Confirmar Envio pelo DoctorBot
              </Button>
            </>
          )
        }
      >
        {previewItem && (
          <div className="space-y-4">
            <div className="text-[13px] text-[#64748B] space-y-1">
              <div>
                Destinatário:{' '}
                <strong className="text-[#0F172A]">{previewItem.customerName}</strong> (
                {previewItem.customerPhone})
              </div>
              <div>
                Bairro: <strong className="text-[#0F172A]">{previewItem.customerDistrict}</strong>{' '}
                · Purificador:{' '}
                <strong className="text-[#0F172A]">
                  {previewItem.purifierBrand} {previewItem.purifierModel}
                </strong>
              </div>
            </div>

            <div className="p-4 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl space-y-2 text-[13px] text-[#0F172A] leading-relaxed">
              <div className="font-semibold text-[#065F46] flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-[#006282]" />
                Doctor Água — Saúde e Pureza em São Luís
              </div>
              <p>
                Olá, <strong>{previewItem.customerName}</strong>! Tudo bem?
              </p>
              <p>
                Identificamos que o elemento filtrante do seu purificador{' '}
                <strong>
                  {previewItem.purifierBrand} {previewItem.purifierModel}
                </strong>{' '}
                atingiu o ciclo de validade (Previsão: {previewItem.scheduledDate}).
              </p>
              <p>
                Para garantir água 100% pura no bairro{' '}
                <strong>{previewItem.customerDistrict}</strong>, nosso técnico pode realizar a
                substituição do refil <em>{previewItem.refillModel}</em> com assepsia completa.
              </p>
              <p className="text-[#64748B] italic">
                Responda com o melhor dia e turno (manhã ou tarde) para confirmarmos seu
                agendamento!
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
