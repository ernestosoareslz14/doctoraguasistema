import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  MessageSquare,
  Plus,
  Send,
  UserCheck,
  ArrowRightLeft,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ServiceTicket } from '../../types';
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
  Tabs,
} from '../ui';

export const ServiceCenterView: React.FC = () => {
  const {
    serviceTickets,
    createServiceTicket,
    assumeServiceTicket,
    transferServiceTicket,
    closeServiceTicket,
    addTicketInteraction,
    customers,
    users,
    setCurrentModule,
  } = useApp();

  const [statusTab, setStatusTab] = useState<'ALL' | ServiceTicket['status']>('ALL');
  const [search, setSearch] = useState('');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [transferUserId, setTransferUserId] = useState('');

  const [newCustomerId, setNewCustomerId] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newChannel, setNewChannel] = useState<ServiceTicket['channel']>('WHATSAPP');
  const [newMessage, setNewMessage] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return serviceTickets.filter((t) => {
      const matchStatus = statusTab === 'ALL' || t.status === statusTab;
      const matchSearch =
        !q ||
        t.code.toLowerCase().includes(q) ||
        t.customerName.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [serviceTickets, statusTab, search]);

  const activeTicket = serviceTickets.find((t) => t.id === selectedTicketId) || null;

  const pendingCount = serviceTickets.filter((t) => t.status === 'PENDENTE').length;
  const inProgressCount = serviceTickets.filter((t) => t.status === 'EM_ANDAMENTO').length;
  const doneCount = serviceTickets.filter((t) => t.status === 'CONCLUIDO').length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === newCustomerId) || customers[0];
    if (!cust || !newSubject.trim()) return;
    const created = createServiceTicket({
      customerId: cust.id,
      customerName: cust.name,
      customerPhone: cust.phone,
      channel: newChannel,
      subject: newSubject.trim(),
      initialMessage: newMessage.trim() || undefined,
      aiHandled: newChannel === 'IA_DOCTORBOT',
    });
    setSelectedTicketId(created.id);
    setNewSubject('');
    setNewMessage('');
    setIsNewModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clientes e Atendimento · Multicanal"
        title="Central de Atendimento"
        description="Atendimentos e solicitações integrados com WhatsApp, CRM e DoctorBot IA, com histórico completo e transferência humana."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<Bot className="w-4 h-4 text-[#006282]" />}
              onClick={() => setCurrentModule('ia_whatsapp')}
            >
              Monitor DoctorBot IA
            </Button>
            <Button
              variant="ocean"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setIsNewModalOpen(true)}
            >
              Iniciar Atendimento
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard
          label="Pendentes / Fila IA"
          value={pendingCount}
          hint="Aguardando atendente humano"
          icon={<MessageSquare className="w-4 h-4" />}
          tone="warning"
        />
        <KpiCard
          label="Em Andamento"
          value={inProgressCount}
          hint="Atendimentos assumidos"
          icon={<UserCheck className="w-4 h-4" />}
          tone="ocean"
        />
        <KpiCard
          label="Concluídos"
          value={doneCount}
          hint="Histórico encerrado"
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="success"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Lista de Atendimentos */}
        <Card padding="none" className="lg:col-span-5 overflow-hidden">
          <div className="p-4 border-b border-[#E2E8F0] space-y-3">
            <Tabs<'ALL' | ServiceTicket['status']>
              value={statusTab}
              onChange={setStatusTab}
              options={[
                { id: 'ALL', label: 'Todos', count: serviceTickets.length },
                { id: 'PENDENTE', label: 'Pendentes', count: pendingCount },
                { id: 'EM_ANDAMENTO', label: 'Em andamento', count: inProgressCount },
                { id: 'CONCLUIDO', label: 'Concluídos', count: doneCount },
              ]}
            />
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Buscar protocolo, cliente ou assunto..."
            />
          </div>

          <div className="divide-y divide-[#E2E8F0] max-h-[480px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B]">
                Nenhum atendimento registrado neste filtro. Clique em "Iniciar Atendimento" para abrir um novo chamado.
              </div>
            ) : (
              filtered.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTicketId(t.id)}
                  className={`w-full text-left p-4 hover:bg-[#F8FAFC] transition-colors cursor-pointer space-y-1.5 ${
                    selectedTicketId === t.id ? 'bg-[#E6F4F8]/60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#006282] da-tabular">{t.code}</span>
                    <Badge
                      variant={
                        t.status === 'CONCLUIDO'
                          ? 'success'
                          : t.status === 'EM_ANDAMENTO'
                          ? 'ocean'
                          : 'warning'
                      }
                      dot
                    >
                      {t.status.replace(/_/g, ' ')}
                    </Badge>
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">{t.customerName}</div>
                  <div className="text-xs text-[#64748B] truncate">{t.subject}</div>
                  <div className="text-[11px] text-[#64748B] flex items-center justify-between">
                    <span>Canal: {t.channel}</span>
                    <span>Resp.: {t.assignedUserName || 'Fila IA'}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Detalhe e Interações */}
        <Card className="lg:col-span-7 flex flex-col justify-between space-y-4">
          {!activeTicket ? (
            <div className="py-16 text-center text-sm text-[#64748B]">
              Selecione um atendimento à esquerda para visualizar o histórico, assumir, transferir ou encerrar.
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <CardHeader
                  title={`${activeTicket.code} — ${activeTicket.customerName}`}
                  subtitle={`${activeTicket.subject} · Canal: ${activeTicket.channel} · Responsável: ${
                    activeTicket.assignedUserName || 'DoctorBot IA'
                  }`}
                  action={
                    <div className="flex flex-wrap gap-2">
                      {activeTicket.status === 'PENDENTE' && (
                        <Button
                          size="sm"
                          variant="ocean"
                          onClick={() => assumeServiceTicket(activeTicket.id)}
                        >
                          Assumir Atendimento
                        </Button>
                      )}
                      {activeTicket.status !== 'CONCLUIDO' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => closeServiceTicket(activeTicket.id)}
                        >
                          Encerrar
                        </Button>
                      )}
                    </div>
                  }
                />

                {/* Transferência entre atendentes */}
                {activeTicket.status !== 'CONCLUIDO' && (
                  <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                    <ArrowRightLeft className="w-4 h-4 text-[#006282]" />
                    <select
                      aria-label="Transferir para atendente"
                      value={transferUserId}
                      onChange={(e) => setTransferUserId(e.target.value)}
                      className="h-8 px-2.5 rounded-lg border border-[#E2E8F0] bg-white text-xs text-[#0F172A]"
                    >
                      <option value="">Selecionar responsável para transferir...</option>
                      {users
                        .filter((u) => u.active && u.role !== 'CLIENTE')
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                    </select>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!transferUserId}
                      onClick={() => {
                        const target = users.find((u) => u.id === transferUserId);
                        if (target) transferServiceTicket(activeTicket.id, target.id, target.name);
                      }}
                    >
                      Transferir
                    </Button>
                  </div>
                )}

                {/* Histórico de Interações */}
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {activeTicket.interactions.map((inter) => (
                    <div
                      key={inter.id}
                      className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F172A]">
                          {inter.authorName} ({inter.authorRole})
                        </span>
                        <span className="text-[11px] text-[#64748B] da-tabular">
                          {new Date(inter.createdAt).toLocaleString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-[#334155]">{inter.message}</p>
                    </div>
                  ))}
                </div>
              </div>

              {activeTicket.status !== 'CONCLUIDO' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addTicketInteraction(activeTicket.id, replyMessage);
                    setReplyMessage('');
                  }}
                  className="flex items-center gap-2 pt-3 border-t border-[#E2E8F0]"
                >
                  <Input
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Registrar interação / resposta ao cliente..."
                  />
                  <Button type="submit" variant="ocean" icon={<Send className="w-4 h-4" />}>
                    Enviar
                  </Button>
                </form>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Modal Novo Atendimento */}
      <Modal
        open={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        title="Novo Atendimento"
        subtitle="Registrar solicitação integrada ao cliente"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Select
            label="Cliente"
            value={newCustomerId || customers[0]?.id || ''}
            onChange={(e) => setNewCustomerId(e.target.value)}
          >
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.district})
              </option>
            ))}
          </Select>

          <Select
            label="Canal de Origem"
            value={newChannel}
            onChange={(e) => setNewChannel(e.target.value as ServiceTicket['channel'])}
          >
            <option value="WHATSAPP">WhatsApp</option>
            <option value="TELEFONE">Telefone</option>
            <option value="PRESENCIAL">Balcão / Presencial</option>
            <option value="CRM">CRM / Pós-venda</option>
            <option value="IA_DOCTORBOT">DoctorBot IA (Triagem)</option>
          </Select>

          <Input
            label="Assunto"
            required
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder="Ex: Dúvida sobre troca de refil / Solicitação de instalação"
          />

          <Input
            label="Mensagem Inicial"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Resumo da solicitação do cliente..."
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="ocean">
              Abrir Atendimento
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
