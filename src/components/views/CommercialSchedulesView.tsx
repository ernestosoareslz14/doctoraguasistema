import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Plus, Wrench, XCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkOrder } from '../../types';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  Modal,
  PageHeader,
  Select,
} from '../ui';

const TIME_WINDOWS = ['09:00 - 11:30', '14:00 - 16:30', '16:30 - 18:00'];

export const CommercialSchedulesView: React.FC = () => {
  const {
    workOrders,
    technicians,
    customers,
    purifiers,
    scheduleCommercialOrder,
    rescheduleWorkOrder,
    cancelScheduledService,
    hasPermission,
  } = useApp();

  const canCreate = hasPermission('agendamentos_comerciais', 'canCreate') || hasPermission('ordens_servico', 'canCreate');
  const canEdit = hasPermission('agendamentos_comerciais', 'canEdit') || hasPermission('ordens_servico', 'canEdit');

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [customerId, setCustomerId] = useState('');
  const [purifierId, setPurifierId] = useState('');
  const [orderType, setOrderType] = useState<WorkOrder['type']>('TROCA_REFIL');
  const [techId, setTechId] = useState('');
  const [timeWindow, setTimeWindow] = useState(TIME_WINDOWS[0]);
  const [description, setDescription] = useState('');

  const scheduledOrders = useMemo(
    () =>
      workOrders.filter(
        (o) => o.status !== 'CONCLUIDA' && o.status !== 'CANCELADA'
      ),
    [workOrders]
  );

  const isSlotBusy = (tId: string, date: string, windowStr: string) =>
    scheduledOrders.some(
      (o) =>
        o.assignedTechId === tId &&
        o.scheduledDate === date &&
        o.scheduledTimeWindow === windowStr
    );

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const targetCustId = customerId || customers[0]?.id;
    const targetTechId = techId || technicians[0]?.id;
    if (!targetCustId || !targetTechId) return;

    const res = scheduleCommercialOrder({
      customerId: targetCustId,
      purifierId: purifierId || undefined,
      type: orderType,
      scheduledDate: selectedDate,
      scheduledTimeWindow: timeWindow,
      technicianId: targetTechId,
      description: description.trim() || `Agendamento comercial (${orderType.replace(/_/g, ' ')})`,
    });

    if (res.created) {
      setDescription('');
      setIsModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vendas e Serviços · Agenda Técnica Integrada"
        title="Agendamentos Comerciais"
        description="Consulte a disponibilidade real dos técnicos por data e janela de horário e agende instalações, manutenções ou trocas de refis sem conflitos."
        actions={
          canCreate && (
            <Button
              variant="ocean"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setIsModalOpen(true)}
            >
              Novo Agendamento
            </Button>
          )
        }
      />

      {/* Grade de Disponibilidade Técnica */}
      <Card className="space-y-4">
        <CardHeader
          title="Disponibilidade da Equipe Técnica"
          subtitle="Selecione a data para verificar janelas livres e ocupadas"
          icon={<Calendar className="w-4 h-4" />}
          action={
            <input
              type="date"
              aria-label="Data da agenda"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 px-3 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
            />
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {technicians.map((tech) => (
            <div
              key={tech.id}
              className="p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-3"
            >
              <div>
                <div className="font-semibold text-[#0F172A] text-sm flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#006282]" />
                  <span>{tech.name}</span>
                </div>
                <div className="text-xs text-[#64748B] mt-0.5">{tech.currentDistrict}</div>
              </div>

              <div className="space-y-1.5">
                {TIME_WINDOWS.map((win) => {
                  const busy = isSlotBusy(tech.id, selectedDate, win);
                  return (
                    <div
                      key={win}
                      className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between ${
                        busy
                          ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                          : 'bg-white border-[#E2E8F0] text-[#0F172A]'
                      }`}
                    >
                      <span className="da-tabular font-medium flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        {win}
                      </span>
                      <Badge variant={busy ? 'danger' : 'success'}>
                        {busy ? 'Ocupado' : 'Disponível'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Lista de Agendamentos Ativos */}
      <Card padding="none" className="overflow-hidden">
        <div className="p-4 border-b border-[#E2E8F0]">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Agendamentos e Ordens Vinculadas ({scheduledOrders.length})
          </h3>
        </div>
        <div className="divide-y divide-[#E2E8F0]">
          {scheduledOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64748B]">
              Nenhum agendamento pendente.
            </div>
          ) : (
            scheduledOrders.map((order) => (
              <div
                key={order.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC]"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-xs text-[#006282] da-tabular">{order.code}</span>
                    <span className="font-semibold text-sm text-[#0F172A]">{order.customerName}</span>
                    <Badge variant="ocean" dot>
                      {order.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {order.type.replace(/_/g, ' ')} · {order.scheduledDate} ({order.scheduledTimeWindow}) · Técnico:{' '}
                    {order.assignedTechName || 'Não atribuído'}
                  </div>
                </div>

                {canEdit && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        rescheduleWorkOrder(
                          order.id,
                          selectedDate,
                          TIME_WINDOWS[1],
                          order.assignedTechId,
                          order.assignedTechName
                        )
                      }
                    >
                      Reagendar p/ {selectedDate}
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<XCircle className="w-3.5 h-3.5 text-[#DC2626]" />}
                      onClick={() =>
                        cancelScheduledService(order.id, 'Cancelado no painel comercial')
                      }
                    >
                      Cancelar
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Novo Agendamento Comercial"
        subtitle="Validação automática de conflito de horário por técnico"
      >
        <form onSubmit={handleSchedule} className="space-y-4">
          <Select
            label="Cliente"
            value={customerId || customers[0]?.id || ''}
            onChange={(e) => setCustomerId(e.target.value)}
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.district})
              </option>
            ))}
          </Select>

          <Select
            label="Equipamento (Opcional)"
            value={purifierId}
            onChange={(e) => setPurifierId(e.target.value)}
          >
            <option value="">Sem equipamento específico</option>
            {purifiers
              .filter((p) => p.customerId === (customerId || customers[0]?.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} {p.model} ({p.serialNumber})
                </option>
              ))}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Tipo de Serviço"
              value={orderType}
              onChange={(e) => setOrderType(e.target.value as WorkOrder['type'])}
            >
              <option value="INSTALACAO_PURIFICADOR">Instalação de Purificador</option>
              <option value="TROCA_REFIL">Troca de Refil</option>
              <option value="MANUTENCAO_PREVENTIVA">Manutenção Preventiva</option>
              <option value="MANUTENCAO_CORRETIVA">Manutenção Corretiva</option>
            </Select>

            <Select
              label="Técnico"
              value={techId || technicians[0]?.id || ''}
              onChange={(e) => setTechId(e.target.value)}
            >
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Data"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
            <Select
              label="Janela de Horário"
              value={timeWindow}
              onChange={(e) => setTimeWindow(e.target.value)}
            >
              {TIME_WINDOWS.map((w) => (
                <option key={w} value={w}>
                  {w} {isSlotBusy(techId || technicians[0]?.id || '', selectedDate, w) ? '(Ocupado)' : '(Livre)'}
                </option>
              ))}
            </Select>
          </div>

          <Input
            label="Observações do Agendamento"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex: Confirmado com o cliente via WhatsApp"
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="ocean" icon={<CheckCircle2 className="w-4 h-4" />}>
              Confirmar Agendamento
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
