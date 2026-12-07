import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, MapPin, Plus, Users } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  KpiCard,
  Modal,
  PageHeader,
  SearchInput,
  Select,
} from '../ui';

const formatCurrency = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

export const CustomerPortfolioView: React.FC = () => {
  const {
    customers,
    sales,
    workOrders,
    predictiveRecommendations,
    customerReminders,
    addCustomerReminder,
    toggleCustomerReminder,
  } = useApp();

  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [situationFilter, setSituationFilter] = useState<'ALL' | 'ATIVO' | 'INATIVO' | 'RECOMPRA'>('ALL');
  const [reminderModalCustomer, setReminderModalCustomer] = useState<{ id: string; name: string } | null>(null);
  const [reminderDate, setReminderDate] = useState(new Date().toISOString().split('T')[0]);
  const [reminderNote, setReminderNote] = useState('');

  const districts = useMemo(
    () => Array.from(new Set(customers.map((c) => c.district).filter(Boolean))).sort(),
    [customers]
  );

  const portfolio = useMemo(() => {
    return customers.map((c) => {
      const custSales = sales.filter((s) => s.customerId === c.id && s.status !== 'CANCELADO');
      const custOrders = workOrders.filter((o) => o.customerId === c.id);
      const custRecs = predictiveRecommendations.filter((r) => r.customerId === c.id);
      const hasRepurchaseOpp = custRecs.some((r) => r.daysRemaining <= 30);
      const totalSpent = custSales.reduce((sum, s) => sum + s.totalAmount, 0);
      const lastPurchase = custSales[0]?.date || null;

      const situation: 'ATIVO' | 'INATIVO' | 'RECOMPRA' = hasRepurchaseOpp
        ? 'RECOMPRA'
        : custSales.length > 0 || custOrders.length > 0
        ? 'ATIVO'
        : 'INATIVO';

      return {
        customer: c,
        salesCount: custSales.length,
        ordersCount: custOrders.length,
        totalSpent,
        lastPurchase,
        situation,
      };
    });
  }, [customers, sales, workOrders, predictiveRecommendations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return portfolio.filter((item) => {
      const matchSearch =
        !q ||
        item.customer.name.toLowerCase().includes(q) ||
        item.customer.district.toLowerCase().includes(q) ||
        item.customer.phone.includes(q);
      const matchRegion = regionFilter === 'ALL' || item.customer.district === regionFilter;
      const matchSit = situationFilter === 'ALL' || item.situation === situationFilter;
      return matchSearch && matchRegion && matchSit;
    });
  }, [portfolio, search, regionFilter, situationFilter]);

  const handleSaveReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderModalCustomer || !reminderNote.trim()) return;
    addCustomerReminder({
      customerId: reminderModalCustomer.id,
      customerName: reminderModalCustomer.name,
      dueDate: reminderDate,
      note: reminderNote.trim(),
    });
    setReminderNote('');
    setReminderModalCustomer(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clientes e Atendimento · Carteira Comercial"
        title="Carteira de Clientes"
        description="Acompanhe clientes ativos, inativos e oportunidades de recompra com histórico de compras, serviços e lembretes comerciais."
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Clientes na Carteira"
          value={portfolio.length}
          hint="Base integrada ao cadastro central"
          icon={<Users className="w-4 h-4" />}
          tone="ocean"
        />
        <KpiCard
          label="Oportunidades de Recompra"
          value={portfolio.filter((p) => p.situation === 'RECOMPRA').length}
          hint="Refis vencidos ou próximos de 30d"
          icon={<Bell className="w-4 h-4" />}
          tone="warning"
        />
        <KpiCard
          label="Lembretes Pendentes"
          value={customerReminders.filter((r) => !r.completed).length}
          hint="Follow-ups agendados"
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="default"
        />
      </div>

      <Card padding="sm" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar cliente, bairro ou telefone..."
        />
        <Select
          aria-label="Filtrar por região"
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
        >
          <option value="ALL">Todas as regiões / bairros</option>
          {districts.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Filtrar por situação"
          value={situationFilter}
          onChange={(e) => setSituationFilter(e.target.value as 'ALL' | 'ATIVO' | 'INATIVO' | 'RECOMPRA')}
        >
          <option value="ALL">Todas as situações</option>
          <option value="ATIVO">Ativos</option>
          <option value="RECOMPRA">Oportunidade de Recompra</option>
          <option value="INATIVO">Inativos</option>
        </Select>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card padding="none" className="lg:col-span-8 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[12px] font-semibold uppercase text-[#64748B]">
                  <th className="py-3 px-4">Cliente / Região</th>
                  <th className="py-3 px-4">Histórico</th>
                  <th className="py-3 px-4">Situação</th>
                  <th className="py-3 px-4 text-right">Acompanhamento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((item) => (
                  <tr key={item.customer.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[#0F172A]">{item.customer.name}</div>
                      <div className="text-xs text-[#64748B] flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-[#006282]" />
                        {item.customer.district} · {item.customer.phone}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 da-tabular text-xs">
                      <div>
                        <strong>{item.salesCount}</strong> compras ({formatCurrency(item.totalSpent)}) ·{' '}
                        <strong>{item.ordersCount}</strong> OS
                      </div>
                      <div className="text-[#64748B]">
                        Última compra: {item.lastPurchase || 'Sem compras registradas'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          item.situation === 'RECOMPRA'
                            ? 'warning'
                            : item.situation === 'ATIVO'
                            ? 'success'
                            : 'neutral'
                        }
                        dot
                      >
                        {item.situation === 'RECOMPRA' ? 'Oportunidade Recompra' : item.situation}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() =>
                          setReminderModalCustomer({
                            id: item.customer.id,
                            name: item.customer.name,
                          })
                        }
                      >
                        Lembrete
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Lembretes de Acompanhamento Comercial */}
        <Card className="lg:col-span-4 space-y-3">
          <CardHeader title="Lembretes Comerciais" subtitle="Retornos agendados" />
          {customerReminders.length === 0 ? (
            <p className="text-xs text-[#64748B]">Nenhum lembrete criado ainda.</p>
          ) : (
            <div className="space-y-2">
              {customerReminders.map((rem) => (
                <div
                  key={rem.id}
                  onClick={() => toggleCustomerReminder(rem.id)}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors text-xs ${
                    rem.completed
                      ? 'bg-[#F8FAFC] border-[#E2E8F0] opacity-60 line-through'
                      : 'bg-white border-[#E2E8F0] hover:border-[#006282]'
                  }`}
                >
                  <div className="font-semibold text-[#0F172A] flex justify-between">
                    <span>{rem.customerName}</span>
                    <span className="da-tabular text-[#006282]">{rem.dueDate}</span>
                  </div>
                  <p className="text-[#64748B] mt-1">{rem.note}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={Boolean(reminderModalCustomer)}
        onClose={() => setReminderModalCustomer(null)}
        title="Novo Lembrete Comercial"
        subtitle={reminderModalCustomer?.name}
      >
        <form onSubmit={handleSaveReminder} className="space-y-4">
          <Input
            label="Data do Acompanhamento"
            type="date"
            value={reminderDate}
            onChange={(e) => setReminderDate(e.target.value)}
            required
          />
          <Input
            label="Observação / Ação"
            value={reminderNote}
            onChange={(e) => setReminderNote(e.target.value)}
            placeholder="Ex: Ligar para confirmar troca de refil / proposta"
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReminderModalCustomer(null)}>
              Cancelar
            </Button>
            <Button type="submit" variant="ocean">
              Salvar Lembrete
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
