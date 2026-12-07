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
import { FilterReplacementItem, FilterStatus } from '../../types';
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
  } = useApp();

  const canCreateOrder = hasPermission('ordens_servico', 'canCreate');
  const canSendWhatsApp =
    hasPermission('ia_whatsapp', 'canCreate') ||
    hasPermission('trocas_filtros', 'canEdit');
  const canViewFinancial = hasPermission('financeiro', 'canView') || hasPermission('vendas', 'canView');

  const [localSearch, setLocalSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FilterStatus>('ALL');
  const [districtFilter, setDistrictFilter] = useState<string>('ALL');
  const [equipmentFilter, setEquipmentFilter] = useState<string>('ALL');
  const [refillFilter, setRefillFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  const [selectedForWhatsApp, setSelectedForWhatsApp] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<FilterReplacementItem | null>(null);

  const effectiveSearch = (localSearch || searchQuery).trim().toLowerCase();

  // Listas únicas para filtros
  const districts = useMemo(
    () => Array.from(new Set(filterReplacements.map((f) => f.customerDistrict).filter(Boolean))).sort(),
    [filterReplacements]
  );

  const equipments = useMemo(
    () =>
      Array.from(
        new Set(filterReplacements.map((f) => `${f.purifierBrand} ${f.purifierModel}`).filter(Boolean))
      ).sort(),
    [filterReplacements]
  );

  const refills = useMemo(
    () => Array.from(new Set(filterReplacements.map((f) => f.refillModel).filter(Boolean))).sort(),
    [filterReplacements]
  );

  // Contagens reais por status
  const vencidos = filterReplacements.filter((f) => f.status === 'VENCIDO');
  const proximos = filterReplacements.filter(
    (f) =>
      f.status === 'ALERTA_7_DIAS' ||
      f.status === 'ALERTA_15_DIAS' ||
      f.status === 'ALERTA_30_DIAS'
  );
  const emDia = filterReplacements.filter((f) => f.status === 'EM_DIA');

  // OS abertas de troca/manutenção preventiva (agendadas)
  const scheduledReplacementOrders = workOrders.filter(
    (o) =>
      (o.type === 'TROCA_REFIL' || o.type === 'MANUTENCAO_PREVENTIVA') &&
      o.status !== 'CONCLUIDA' &&
      o.status !== 'CANCELADA'
  );

  // Receita potencial estimada a partir do estoque real de refis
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
          s.compatibleModels.some((m) => item.purifierModel.toLowerCase().includes(m.toLowerCase()))
      );
      if (match && match.salePrice > 0) {
        totalPotential += match.salePrice;
        matchedCount += 1;
      }
    });

    return { totalPotential, matchedCount };
  }, [stock, vencidos, proximos]);

  // Gráfico de previsão por janela de vencimento
  const chartData = [
    { name: 'Vencidos', total: vencidos.length, color: '#DC2626' },
    {
      name: 'Até 7 dias',
      total: filterReplacements.filter((f) => f.status === 'ALERTA_7_DIAS').length,
      color: '#D97706',
    },
    {
      name: 'Até 15 dias',
      total: filterReplacements.filter((f) => f.status === 'ALERTA_15_DIAS').length,
      color: '#06B6D4',
    },
    {
      name: 'Até 30 dias',
      total: filterReplacements.filter((f) => f.status === 'ALERTA_30_DIAS').length,
      color: '#0369A1',
    },
    { name: 'Em dia', total: emDia.length, color: '#059669' },
  ];

  // Filtragem
  const filtered = useMemo(() => {
    return filterReplacements.filter((item) => {
      const matchesSearch =
        !effectiveSearch ||
        item.customerName.toLowerCase().includes(effectiveSearch) ||
        item.customerDistrict.toLowerCase().includes(effectiveSearch) ||
        item.purifierModel.toLowerCase().includes(effectiveSearch) ||
        item.purifierBrand.toLowerCase().includes(effectiveSearch) ||
        item.refillModel.toLowerCase().includes(effectiveSearch);

      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchesDistrict = districtFilter === 'ALL' || item.customerDistrict === districtFilter;
      const matchesEquipment =
        equipmentFilter === 'ALL' ||
        `${item.purifierBrand} ${item.purifierModel}` === equipmentFilter;
      const matchesRefill = refillFilter === 'ALL' || item.refillModel === refillFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesDistrict &&
        matchesEquipment &&
        matchesRefill
      );
    });
  }, [
    filterReplacements,
    effectiveSearch,
    statusFilter,
    districtFilter,
    equipmentFilter,
    refillFilter,
  ]);

  const previewItem = filterReplacements.find((f) => f.id === selectedForWhatsApp);

  // Dados completos para o Drawer lateral
  const detailCustomer = detailItem
    ? customers.find((c) => c.id === detailItem.customerId)
    : undefined;
  const detailPurifier = detailItem
    ? purifiers.find((p) => p.id === detailItem.purifierId)
    : undefined;

  const renderStatusBadge = (item: FilterReplacementItem) => {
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

  const columns: DataTableColumn<FilterReplacementItem>[] = [
    {
      key: 'customer',
      header: 'Cliente / Bairro',
      render: (item) => (
        <div>
          <div className="font-semibold text-[#0F172A]">{item.customerName}</div>
          <div className="text-[12px] text-[#64748B] flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3 text-[#0369A1] shrink-0" />
            <span>
              {item.customerDistrict} · {item.customerPhone}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: 'equipment',
      header: 'Purificador & Refil',
      render: (item) => (
        <div>
          <div className="font-medium text-[#0F172A]">
            {item.purifierBrand} {item.purifierModel}
          </div>
          <div className="text-[12px] text-[#0369A1] font-medium mt-0.5">
            {item.refillModel}
          </div>
        </div>
      ),
    },
    {
      key: 'dates',
      header: 'Ciclo de Troca',
      render: (item) => (
        <div className="da-tabular">
          <div className="text-[13px] font-semibold text-[#0F172A]">
            Próx: {item.scheduledDate}
          </div>
          <div className="text-[12px] text-[#64748B]">
            Última: {item.lastChangedDate}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => renderStatusBadge(item),
    },
    {
      key: 'bot',
      header: 'DoctorBot WhatsApp',
      render: (item) =>
        item.whatsappNotified ? (
          <Badge variant="success">Notificado</Badge>
        ) : canSendWhatsApp ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedForWhatsApp(item.id);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0369A1] hover:text-[#0284C7] hover:underline cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Disparar aviso</span>
          </button>
        ) : (
          <Badge variant="neutral">Pendente</Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Ações',
      align: 'right',
      render: (item) => (
        <DropdownMenu
          triggerLabel={`Ações para ${item.customerName}`}
          actions={[
            {
              label: 'Ver detalhes e histórico',
              icon: <Eye className="w-4 h-4 text-[#0369A1]" />,
              onClick: () => setDetailItem(item),
            },
            ...(canSendWhatsApp
              ? [
                  {
                    label: item.whatsappNotified ? 'Reenviar aviso DoctorBot' : 'Disparar DoctorBot',
                    icon: <MessageSquare className="w-4 h-4 text-[#059669]" />,
                    onClick: () => setSelectedForWhatsApp(item.id),
                  },
                ]
              : []),
            ...(canCreateOrder
              ? [
                  {
                    label: 'Despachar Ordem de Serviço',
                    icon: <Wrench className="w-4 h-4 text-[#0369A1]" />,
                    onClick: () => setIsNewOrderModalOpen(true),
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cabeçalho com título, descrição e ações principais */}
      <PageHeader
        eyebrow="Gestão Preditiva · Ciclos de 6 a 12 meses"
        title="Gestão de Trocas de Refis"
        description="Central operacional para monitoramento da vida útil dos elementos filtrantes, prevenção de vencimentos e geração automática de ordens de serviço."
        actions={
          <>
            {canCreateOrder && vencidos.length > 0 && (
              <Button
                variant="secondary"
                size="md"
                icon={<Layers className="w-4 h-4 text-[#0369A1]" />}
                onClick={generateBatchFilterWorkOrders}
              >
                Gerar OS em Lote ({vencidos.length})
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

      {/* Cards de resumo + Receita Potencial */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label="Trocas Vencidas"
          value={vencidos.length}
          hint="Prioridade imediata de contato"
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
          hint="Elementos filtrantes dentro do ciclo"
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
          hint="Ordens de troca/preventiva abertas"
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
          subtitle="Visão consolidada do parque instalado conforme janela de vencimento"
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
              { id: 'ALL', label: 'Todos', count: filterReplacements.length },
              { id: 'VENCIDO', label: 'Vencidos', count: vencidos.length },
              {
                id: 'ALERTA_7_DIAS',
                label: 'Até 7 dias',
                count: filterReplacements.filter((f) => f.status === 'ALERTA_7_DIAS').length,
              },
              {
                id: 'ALERTA_30_DIAS',
                label: 'Até 30 dias',
                count: filterReplacements.filter((f) => f.status === 'ALERTA_30_DIAS').length,
              },
              { id: 'EM_DIA', label: 'Em Dia', count: emDia.length },
            ]}
          />

          <div className="text-[13px] text-[#64748B] da-tabular">
            Exibindo <strong className="text-[#0F172A]">{filtered.length}</strong> registros
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#E2E8F0]">
          <SearchInput
            value={localSearch}
            onChange={(v) => {
              setLocalSearch(v);
              setPage(1);
            }}
            placeholder="Filtrar por cliente..."
          />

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

      {/* Tabela Moderna */}
      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(item) => item.id}
        onRowClick={(item) => setDetailItem(item)}
        page={page}
        pageSize={8}
        onPageChange={setPage}
        emptyIcon={<RotateCw className="w-6 h-6" />}
        emptyTitle="Nenhuma troca encontrada"
        emptyDescription="Não há equipamentos correspondentes aos filtros selecionados."
      />

      {/* Painel Lateral (Drawer) para Detalhamento do Cliente, Equipamento e Histórico */}
      <Drawer
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem ? detailItem.customerName : ''}
        subtitle={
          detailItem
            ? `${detailItem.purifierBrand} ${detailItem.purifierModel} · ${detailItem.customerDistrict}`
            : ''
        }
        footer={
          detailItem && (
            <>
              {canSendWhatsApp && (
                <Button
                  variant="secondary"
                  icon={<MessageSquare className="w-4 h-4 text-[#059669]" />}
                  onClick={() => {
                    const id = detailItem.id;
                    setDetailItem(null);
                    setSelectedForWhatsApp(id);
                  }}
                >
                  Disparar DoctorBot
                </Button>
              )}
              {canCreateOrder && (
                <Button
                  variant="ocean"
                  icon={<Wrench className="w-4 h-4" />}
                  onClick={() => {
                    setDetailItem(null);
                    setIsNewOrderModalOpen(true);
                  }}
                >
                  Despachar OS
                </Button>
              )}
            </>
          )
        }
      >
        {detailItem && (
          <div className="space-y-6">
            {/* Status */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div>
                <div className="text-[12px] font-medium text-[#64748B]">Status do Elemento Filtrante</div>
                <div className="text-sm font-semibold text-[#0F172A] mt-0.5">
                  Próxima troca prevista: {detailItem.scheduledDate}
                </div>
              </div>
              {renderStatusBadge(detailItem)}
            </div>

            {/* Dados do Cliente */}
            <div className="space-y-3">
              <h3 className="text-[13px] font-semibold uppercase tracking-wider text-[#64748B]">
                Dados do Cliente
              </h3>
              <div className="p-4 rounded-xl border border-[#E2E8F0] space-y-2.5 text-sm">
                <div className="flex items-center gap-2.5 text-[#0F172A] font-semibold">
                  {detailCustomer?.type === 'PESSOA_JURIDICA' ? (
                    <Building2 className="w-4 h-4 text-[#0369A1]" />
                  ) : (
                    <User className="w-4 h-4 text-[#0369A1]" />
                  )}
                  <span>{detailItem.customerName}</span>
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
                Equipamento & Refil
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
                  <div className="font-semibold text-[#0369A1] mt-0.5">
                    {detailItem.refillModel}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">Número de Série</div>
                  <div className="font-medium text-[#0F172A] mt-0.5 da-tabular">
                    {detailPurifier?.serialNumber || '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">Ciclo de Troca</div>
                  <div className="font-medium text-[#0F172A] mt-0.5 da-tabular">
                    {detailPurifier?.cycleMonths ? `${detailPurifier.cycleMonths} meses` : '6 meses'}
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

              {detailPurifier?.replacementHistory && detailPurifier.replacementHistory.length > 0 ? (
                <div className="space-y-2.5">
                  {detailPurifier.replacementHistory.map((hist) => (
                    <div
                      key={hist.id}
                      className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-1 text-[13px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F172A]">{hist.refillModel}</span>
                        <span className="text-[12px] text-[#64748B] da-tabular">{hist.date}</span>
                      </div>
                      <div className="text-[12px] text-[#64748B]">
                        Técnico: {hist.technicianName || 'Equipe Doctor Água'}
                        {hist.workOrderCode ? ` · OS ${hist.workOrderCode}` : ''}
                      </div>
                      {hist.observations && (
                        <p className="text-[12px] text-[#475569] pt-1">{hist.observations}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[13px] text-[#64748B]">
                  Última substituição registrada em <strong className="text-[#0F172A]">{detailItem.lastChangedDate}</strong>.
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
                Bairro: <strong className="text-[#0F172A]">{previewItem.customerDistrict}</strong> ·
                Purificador:{' '}
                <strong className="text-[#0F172A]">
                  {previewItem.purifierBrand} {previewItem.purifierModel}
                </strong>
              </div>
            </div>

            <div className="p-4 bg-[#ECFDF5] border border-[#A7F3D0] rounded-xl space-y-2 text-[13px] text-[#0F172A] leading-relaxed">
              <div className="font-semibold text-[#065F46] flex items-center gap-1.5">
                <Droplets className="w-4 h-4 text-[#0369A1]" />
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
                Responda com o melhor dia e turno (manhã ou tarde) para confirmarmos seu agendamento!
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
