import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Info,
  PackageCheck,
  Settings,
  ShoppingCart,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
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
  InventoryForecastItem,
  StockRiskLevel,
} from '../../services/inventoryForecastService';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  KpiCard,
  Modal,
  SearchInput,
  Select,
} from '../ui';

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

export const InventoryForecastPanel: React.FC = () => {
  const {
    inventoryForecastItems,
    inventoryForecastSummary,
    updateStockSupplyConfig,
    purchaseRequests,
    createPurchaseSuggestionRequest,
    reviewPurchaseRequest,
    currentUser,
    hasPermission,
  } = useApp();

  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | StockRiskLevel>('ALL');
  const [configItem, setConfigItem] = useState<InventoryForecastItem | null>(null);
  const [cfgMinStock, setCfgMinStock] = useState<number>(5);
  const [cfgLeadTime, setCfgLeadTime] = useState<number>(7);
  const [cfgSupplier, setCfgSupplier] = useState<string>('');

  const canApprovePurchases =
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'GERENTE' ||
    hasPermission('estoque', 'canApprove');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventoryForecastItems.filter((item) => {
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.supplierName.toLowerCase().includes(q);
      const matchRisk = riskFilter === 'ALL' || item.riskLevel === riskFilter;
      return matchSearch && matchRisk;
    });
  }, [inventoryForecastItems, search, riskFilter]);

  const criticalItems = inventoryForecastItems.filter(
    (i) => i.riskLevel === 'CRITICO' || i.riskLevel === 'ALTO'
  );

  // Dados para gráfico de consumo 30/60/90d vs demanda prevista
  const consumptionChartData = inventoryForecastItems.slice(0, 6).map((item) => ({
    name: item.sku,
    'Consumo 30d': item.consumed30d,
    'Consumo 60d': item.consumed60d,
    'Consumo 90d': item.consumed90d,
    'Demanda Prevista 30d': item.estimatedDemandNext30d,
  }));

  // Dados para comparativo Previsão Anterior vs Consumo Realizado
  const accuracyChartData = inventoryForecastItems.slice(0, 6).map((item) => ({
    name: item.sku,
    'Previsão Anterior': item.previousForecast30d,
    'Consumo Realizado': item.consumed30d,
  }));

  const openConfigModal = (item: InventoryForecastItem) => {
    setConfigItem(item);
    setCfgMinStock(item.safetyStock);
    setCfgLeadTime(item.leadTimeDays);
    setCfgSupplier(item.supplierName);
  };

  const saveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!configItem) return;
    updateStockSupplyConfig(configItem.stockItemId, {
      minStockAlert: Math.max(0, Number(cfgMinStock)),
      leadTimeDays: Math.max(1, Number(cfgLeadTime)),
      supplierName: cfgSupplier.trim() || 'Fornecedor Homologado Doctor Água',
    });
    setConfigItem(null);
  };

  const renderRiskBadge = (risk: StockRiskLevel) => {
    if (risk === 'CRITICO') return <Badge variant="danger" dot>Risco Crítico</Badge>;
    if (risk === 'ALTO') return <Badge variant="warning" dot>Risco Alto</Badge>;
    if (risk === 'MODERADO') return <Badge variant="ocean" dot>Moderado</Badge>;
    return <Badge variant="success" dot>Adequado</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Nota de transparência obrigatória */}
      <div className="p-3.5 rounded-xl bg-[#E6F4F8] border border-[#B3DCE8] flex items-start gap-2.5 text-[13px] text-[#003B4F]">
        <Info className="w-4 h-4 text-[#006282] shrink-0 mt-0.5" />
        <span>
          <strong>Previsão de apoio à decisão:</strong> {inventoryForecastSummary.disclaimer} Saldos físicos não são alterados durante os cálculos e transferências entre loja e técnicos não são contabilizadas em duplicidade.
        </span>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Produtos em Risco (Crítico / Alto)"
          value={`${inventoryForecastSummary.criticalRiskCount} / ${inventoryForecastSummary.highRiskCount}`}
          hint={`${inventoryForecastSummary.insufficientHistoryCount} com histórico insuficiente`}
          icon={<AlertTriangle className="w-4 h-4" />}
          tone={inventoryForecastSummary.criticalRiskCount > 0 ? 'danger' : 'default'}
        />
        <KpiCard
          label="Reservado em Ordens de Serviço"
          value={inventoryForecastSummary.totalReservedUnits}
          hint="Unidades comprometidas em OS ativas"
          icon={<PackageCheck className="w-4 h-4" />}
          tone="ocean"
        />
        <KpiCard
          label="Sugestão de Reposição"
          value={`${inventoryForecastSummary.totalSuggestedReorderUnits} un`}
          hint="Necessidade estimada (demanda + segurança)"
          icon={<ShoppingCart className="w-4 h-4" />}
          tone="warning"
        />
        <KpiCard
          label="Previsão de Custo de Compra"
          value={formatCurrency(inventoryForecastSummary.estimatedTotalPurchaseCost)}
          hint="Estimativa sujeita à aprovação administrativa"
          icon={<DollarSign className="w-4 h-4" />}
          tone="default"
        />
      </div>

      {/* Gráficos Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <CardHeader
            title="Consumo (30 / 60 / 90 dias) vs Demanda Prevista"
            subtitle="Histórico de saídas reais e necessidade projetada para trocas"
            icon={<TrendingUp className="w-4 h-4" />}
          />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={consumptionChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Consumo 30d" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Consumo 90d" fill="#006282" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Demanda Prevista 30d" fill="#D97706" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="space-y-4">
          <CardHeader
            title="Previsão Anterior vs Consumo Realizado (30d)"
            subtitle="Acompanhamento de acurácia das previsões de demanda"
            icon={<Clock className="w-4 h-4" />}
          />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={accuracyChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="Previsão Anterior" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Consumo Realizado" fill="#059669" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Painel de Produtos Críticos */}
      {criticalItems.length > 0 && (
        <Card className="space-y-4">
          <CardHeader
            title="Painel de Produtos Críticos"
            subtitle="Itens com risco de esgotamento diante das trocas previstas e estoque mínimo"
            icon={<AlertTriangle className="w-4 h-4 text-[#DC2626]" />}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {criticalItems.map((item) => (
              <div
                key={item.stockItemId}
                className="p-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/40 space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-[#0F172A]">{item.name}</div>
                    {renderRiskBadge(item.riskLevel)}
                  </div>
                  <div className="text-[12px] text-[#64748B]">
                    SKU {item.sku} · Fornecedor: {item.supplierName} ({item.leadTimeDays}d)
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 text-[12px] da-tabular">
                    <div>
                      <span className="text-[#64748B] block">Disponível</span>
                      <strong className="text-[#0F172A]">{item.netAvailableStock} un</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B] block">Demanda 30d</span>
                      <strong className="text-[#DC2626]">{item.estimatedDemandNext30d} un</strong>
                    </div>
                    <div>
                      <span className="text-[#64748B] block">Repor</span>
                      <strong className="text-[#006282]">{item.suggestedReorderQty} un</strong>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="ocean"
                    className="flex-1"
                    icon={<ShoppingCart className="w-3.5 h-3.5" />}
                    onClick={() => createPurchaseSuggestionRequest(item.stockItemId)}
                  >
                    Solicitar Compra
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Settings className="w-3.5 h-3.5" />}
                    onClick={() => openConfigModal(item)}
                    title="Configurar estoque mínimo e fornecedor"
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Tabela Completa de Previsão por Produto */}
      <Card padding="none" className="overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">
              Análise Preditiva por Produto & Refil
            </h3>
            <p className="text-[12px] text-[#64748B]">
              Loja + Técnicos - Reservado em OS = Saldo Líquido Disponível
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar SKU ou produto..."
              className="w-56"
            />
            <Select
              aria-label="Filtrar por risco"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as 'ALL' | StockRiskLevel)}
            >
              <option value="ALL">Todos os riscos</option>
              <option value="CRITICO">Risco Crítico</option>
              <option value="ALTO">Risco Alto</option>
              <option value="MODERADO">Moderado</option>
              <option value="ADEQUADO">Adequado</option>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[12px] font-semibold uppercase text-[#64748B]">
                <th className="py-3 px-4">Produto / Fornecedor</th>
                <th className="py-3 px-4">Saldos (Loja / Téc / Res.)</th>
                <th className="py-3 px-4">Consumo 30/60/90d</th>
                <th className="py-3 px-4">Demanda Prevista 30d</th>
                <th className="py-3 px-4">Reposição & Custo Est.</th>
                <th className="py-3 px-4">Risco</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filtered.map((item) => (
                <tr key={item.stockItemId} className="hover:bg-[#F8FAFC]">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[#0F172A]">{item.name}</div>
                    <div className="text-[12px] text-[#64748B]">
                      {item.sku} · {item.supplierName} (Prazo {item.leadTimeDays}d)
                    </div>
                    {item.insufficientHistory && (
                      <div className="mt-1">
                        <Badge variant="neutral">Histórico Insuficiente</Badge>
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4 da-tabular">
                    <div className="font-semibold text-[#0F172A]">
                      Líquido: {item.netAvailableStock} un
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      Loja {item.storeStock} · Téc {item.techniciansStock} · Res {item.reservedForWorkOrders}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 da-tabular text-[#0F172A]">
                    {item.consumed30d} / {item.consumed60d} / {item.consumed90d} un
                  </td>
                  <td className="py-3.5 px-4 da-tabular">
                    <div className="font-semibold text-[#006282]">
                      {item.estimatedDemandNext30d} un
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      Trocas previstas: {item.predictedReplacements30d}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 da-tabular">
                    <div className="font-semibold text-[#0F172A]">
                      {item.suggestedReorderQty > 0
                        ? `Sugerido: ${item.suggestedReorderQty} un`
                        : 'Sem necessidade'}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      Est.: {formatCurrency(item.estimatedPurchaseCost)}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">{renderRiskBadge(item.riskLevel)}</td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openConfigModal(item)}
                        icon={<Settings className="w-3.5 h-3.5" />}
                        title="Configurar mínimo e prazo"
                      />
                      <Button
                        size="sm"
                        variant="ocean"
                        disabled={item.suggestedReorderQty <= 0}
                        onClick={() => createPurchaseSuggestionRequest(item.stockItemId)}
                      >
                        Solicitar Compra
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Solicitações de Compra para Aprovação Administrativa */}
      <Card className="space-y-4">
        <CardHeader
          title="Solicitações de Compra para Aprovação Administrativa"
          subtitle="Nenhuma compra é efetivada sem aprovação explícita da administração"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />

        {purchaseRequests.length === 0 ? (
          <div className="py-6 text-center text-sm text-[#64748B]">
            Nenhuma solicitação de compra gerada até o momento. Clique em "Solicitar Compra" em um item acima para enviar à aprovação.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {purchaseRequests.map((req) => (
              <div
                key={req.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#0F172A] text-sm">
                      {req.itemName} ({req.requestedQty} un)
                    </span>
                    <Badge
                      variant={
                        req.status === 'APROVADA'
                          ? 'success'
                          : req.status === 'REJEITADA'
                          ? 'danger'
                          : 'warning'
                      }
                      dot
                    >
                      {req.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="text-[12px] text-[#64748B]">
                    Fornecedor: {req.supplierName} · Custo estimado:{' '}
                    <strong className="text-[#0F172A] da-tabular">
                      {formatCurrency(req.estimatedTotalCost)}
                    </strong>{' '}
                    · Solicitado por {req.requestedBy}
                  </div>
                </div>

                {req.status === 'AGUARDANDO_APROVACAO' && canApprovePurchases && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<ThumbsDown className="w-3.5 h-3.5 text-[#DC2626]" />}
                      onClick={() => reviewPurchaseRequest(req.id, 'REJEITADA')}
                    >
                      Rejeitar
                    </Button>
                    <Button
                      size="sm"
                      variant="ocean"
                      icon={<ThumbsUp className="w-3.5 h-3.5" />}
                      onClick={() => reviewPurchaseRequest(req.id, 'APROVADA')}
                    >
                      Aprovar Compra
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Modal de Configuração de Estoque Mínimo e Prazo do Fornecedor */}
      <Modal
        open={Boolean(configItem)}
        onClose={() => setConfigItem(null)}
        title="Configurar Reposição & Fornecedor"
        subtitle={configItem ? `${configItem.name} (${configItem.sku})` : ''}
        icon={<Settings className="w-4 h-4" />}
      >
        <form onSubmit={saveConfig} className="space-y-4">
          <Input
            label="Estoque Mínimo (Segurança)"
            type="number"
            min={0}
            value={cfgMinStock}
            onChange={(e) => setCfgMinStock(Number(e.target.value))}
          />
          <Input
            label="Prazo Médio de Reposição (dias)"
            type="number"
            min={1}
            value={cfgLeadTime}
            onChange={(e) => setCfgLeadTime(Number(e.target.value))}
          />
          <Input
            label="Fornecedor Principal"
            type="text"
            value={cfgSupplier}
            onChange={(e) => setCfgSupplier(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setConfigItem(null)}>
              Cancelar
            </Button>
            <Button type="submit" variant="ocean">
              Salvar Configuração
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
