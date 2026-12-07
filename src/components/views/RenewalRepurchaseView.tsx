import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  PhoneCall,
  RotateCw,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Badge, Button, Card, KpiCard, PageHeader, SearchInput } from '../ui';

export const RenewalRepurchaseView: React.FC = () => {
  const {
    predictiveRecommendations,
    addCRMOpportunity,
    addSale,
    createPredictiveWorkOrder,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [contactResults, setContactResults] = useState<Record<string, string>>({});

  const opportunities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return predictiveRecommendations.filter((rec) => {
      const matchSearch =
        !q ||
        rec.customerName.toLowerCase().includes(q) ||
        rec.customerDistrict.toLowerCase().includes(q) ||
        rec.refillModel.toLowerCase().includes(q);
      return matchSearch;
    });
  }, [predictiveRecommendations, search]);

  const dueOrOverdue = opportunities.filter((r) => r.daysRemaining <= 30);

  const registerContact = (purifierId: string, customerName: string, outcome: string) => {
    setContactResults((prev) => ({ ...prev, [purifierId]: outcome }));
    showToast(`Contato comercial registrado para ${customerName}: ${outcome}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vendas e Serviços · Retenção & Pós-Venda"
        title="Renovação e Recompra"
        description="Identifique clientes com refis vencidos ou próximos da substituição, registre contatos comerciais, envie para o CRM ou agende a troca."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Oportunidades Ativas (≤ 30d)"
          value={dueOrOverdue.length}
          hint="Vencidos e próximos do vencimento"
          icon={<RotateCw className="w-4 h-4" />}
          tone={dueOrOverdue.length > 0 ? 'warning' : 'success'}
        />
        <KpiCard
          label="Clientes com Atraso Recorrente"
          value={opportunities.filter((r) => r.isFrequentDelayer).length}
          hint="Prioridade para contato ativo"
          icon={<PhoneCall className="w-4 h-4" />}
          tone="danger"
        />
        <KpiCard
          label="Contatos Registrados"
          value={Object.keys(contactResults).length}
          hint="Retornos comerciais na sessão"
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="ocean"
        />
      </div>

      <Card padding="sm">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar cliente, bairro ou modelo de refil..."
        />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {opportunities.map((rec) => (
          <Card key={rec.purifierId} className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-[#0F172A]">{rec.customerName}</div>
                <div className="text-xs text-[#64748B]">
                  {rec.customerDistrict} · {rec.customerPhone}
                </div>
              </div>
              <Badge
                variant={
                  rec.daysRemaining < 0
                    ? 'danger'
                    : rec.daysRemaining <= 30
                    ? 'warning'
                    : 'success'
                }
                dot
              >
                {rec.daysRemaining < 0
                  ? `Vencido há ${Math.abs(rec.daysRemaining)}d`
                  : `Vence em ${rec.daysRemaining}d`}
              </Badge>
            </div>

            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
              <div>
                <strong>Equipamento:</strong> {rec.purifierBrand} {rec.purifierModel}
              </div>
              <div>
                <strong>Refil:</strong> {rec.refillModel} (Ciclo {rec.recommendedCycleMonths}m)
              </div>
              {contactResults[rec.purifierId] && (
                <div className="text-[#059669] font-semibold">
                  Último contato: {contactResults[rec.purifierId]}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                icon={<PhoneCall className="w-3.5 h-3.5 text-[#006282]" />}
                onClick={() =>
                  registerContact(rec.purifierId, rec.customerName, 'Contato realizado - Interessado')
                }
              >
                Registrar Contato
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<TrendingUp className="w-3.5 h-3.5 text-[#006282]" />}
                onClick={() =>
                  addCRMOpportunity({
                    customerName: rec.customerName,
                    phone: rec.customerPhone,
                    district: rec.customerDistrict,
                    expectedValue: 180,
                    stage: 'PROPOSTA',
                    source: 'Renovação e Recompra',
                    purifierModel: `${rec.purifierBrand} ${rec.purifierModel}`,
                  })
                }
              >
                Enviar ao CRM
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<ShoppingBag className="w-3.5 h-3.5 text-[#059669]" />}
                onClick={() =>
                  addSale({
                    customerId: rec.customerId,
                    customerName: rec.customerName,
                    totalAmount: 180,
                    paymentMethod: 'PIX',
                    status: 'CONCLUIDA',
                    notes: `Recompra de refil ${rec.refillModel}`,
                  })
                }
              >
                Venda Recorrente
              </Button>
              <Button
                size="sm"
                variant="ocean"
                icon={<Calendar className="w-3.5 h-3.5" />}
                disabled={rec.hasOpenWorkOrder}
                onClick={() => createPredictiveWorkOrder(rec.purifierId)}
              >
                {rec.hasOpenWorkOrder ? `OS ${rec.openWorkOrderCode}` : 'Agendar Troca'}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
