import React, { useState } from 'react';
import { 
  Bot, 
  Send, 
  CheckCircle2, 
  Clock, 
  MessageSquare, 
  User, 
  Sparkles, 
  Calendar, 
  Droplets,
  Plus,
  Phone,
  ShieldCheck,
  Zap,
  Wrench,
  Check,
  BellRing
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'client' | 'agent';
  text: string;
  time: string;
}

export const WhatsAppBotView: React.FC = () => {
  const { 
    filterReplacements, 
    triggerWhatsAppReminder, 
    addWorkOrder, 
    showToast,
    technicians,
    registerAiUsageAction,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'CONVERSAS' | 'ALERTAS_FILTROS'>('CONVERSAS');
  const [selectedChatId, setSelectedChatId] = useState<string>('chat-1');
  const [inputText, setInputText] = useState('');

  const chatList = [
    {
      id: 'chat-1',
      initials: 'AR',
      name: 'Ana Ribeiro',
      district: 'Jardim Renascença',
      phone: '(98) 98844-1234',
      purifier: 'IBBL FR600 Exclusive',
      purifierId: 'pur-01',
      lastMessage: 'Gostaria de agendar a troca do filtro para quarta-feira.',
      time: 'há 5 min',
      unread: true,
      status: 'pending',
    },
    {
      id: 'chat-2',
      initials: 'PS',
      name: 'Condomínio Porto Sol',
      district: 'Ponta d\'Areia',
      phone: '(98) 99122-8765',
      purifier: 'Everest Soft Plus Alto Fluxo',
      purifierId: 'pur-02',
      lastMessage: 'Qual o valor da manutenção preventiva e higienização?',
      time: 'há 18 min',
      unread: true,
      status: 'pending',
    },
    {
      id: 'chat-3',
      initials: 'CM',
      name: 'Carlos Mendes',
      district: 'Calhau',
      phone: '(98) 98765-4321',
      purifier: 'Europa Da Vinci Ice',
      purifierId: 'pur-03',
      lastMessage: 'Meu purificador está com baixa vazão após a manutenção.',
      time: 'há 32 min',
      unread: false,
      status: 'active',
    },
    {
      id: 'chat-4',
      initials: 'ML',
      name: 'Marina Lobão Advocacia',
      district: 'Cohama',
      phone: '(98) 99888-4422',
      purifier: 'IBBL PDF 300',
      purifierId: 'pur-04',
      lastMessage: 'Comprovante do PIX do refil enviado. Obrigado!',
      time: 'há 2h',
      unread: false,
      status: 'finished',
    },
  ];

  const currentChat = chatList.find(c => c.id === selectedChatId) || chatList[0];

  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({
    'chat-1': [
      {
        id: 'm1',
        sender: 'bot',
        text: 'Olá, Ana Ribeiro! Aqui é o assistente inteligente da Doctor Água São Luís. Notamos que o ciclo semestral do seu refil C+3 venceu recentemente.',
        time: '10:14',
      },
      {
        id: 'm2',
        sender: 'client',
        text: 'Olá! Perfeito, notei que a vazão diminuiu um pouco. Gostaria de agendar a troca do filtro para quarta-feira no período da tarde.',
        time: '10:16',
      },
      {
        id: 'm3',
        sender: 'bot',
        text: 'Ótimo! Temos disponibilidade na quarta-feira (14:00 às 16:30) com o técnico Carlos Mendes atendendo no Renascença. Posso confirmar?',
        time: '10:17',
      },
      {
        id: 'm4',
        sender: 'client',
        text: 'Sim, pode confirmar! O pagamento será via PIX.',
        time: '10:20',
      }
    ],
    'chat-2': [
      {
        id: 'm2-1',
        sender: 'client',
        text: 'Boa tarde! Qual o valor da manutenção preventiva e higienização para o purificador Everest aqui do condomínio?',
        time: '09:45',
      },
      {
        id: 'm2-2',
        sender: 'bot',
        text: 'Olá! Para purificadores Everest Soft em condomínios em São Luís, a higienização ozonizada completa com teste de estanqueidade e laudo TDS custa R$ 190,00.',
        time: '09:46',
      }
    ],
    'chat-3': [
      {
        id: 'm3-1',
        sender: 'client',
        text: 'Meu purificador está com baixa vazão após a manutenção do prédio.',
        time: '08:30',
      },
      {
        id: 'm3-2',
        sender: 'bot',
        text: 'Entendido, Sr. Carlos. Isso costuma acontecer quando sedimentos da caixa d\'água saturam o pré-filtro ou fecham a válvula de pressão. Podemos enviar o técnico hoje à tarde.',
        time: '08:32',
      }
    ],
    'chat-4': [
      {
        id: 'm4-1',
        sender: 'client',
        text: 'Comprovante do PIX do refil enviado. Obrigado!',
        time: '08:10',
      },
      {
        id: 'm4-2',
        sender: 'bot',
        text: 'Pagamento confirmado! Emitimos a garantia da Doctor Água para os próximos 6 meses. Tenha um excelente dia!',
        time: '08:12',
      }
    ]
  });

  const handleSendMessage = () => {
    if (!inputText.trim()) return;
    const quota = registerAiUsageAction({
      channel: 'DOCTORBOT',
      tokensUsed: Math.max(90, inputText.trim().length * 3),
      interactionsCount: 1,
    });
    if (!quota.allowed) return;

    const newMsg: ChatMessage = {
      id: `m-${Date.now()}`,
      sender: 'agent',
      text: inputText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => ({
      ...prev,
      [selectedChatId]: [...(prev[selectedChatId] || []), newMsg],
    }));

    setInputText('');
    showToast('Mensagem enviada com sucesso ao cliente pelo WhatsApp!', 'success');
  };

  const handleConvertChatToWorkOrder = () => {
    const orderNumber = `OS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const assignedTech = technicians[0];

    addWorkOrder({
      code: orderNumber,
      customerName: currentChat.name,
      customerPhone: currentChat.phone,
      district: currentChat.district,
      address: `Endereço cadastrado no ${currentChat.district}`,
      purifierInfo: currentChat.purifier,
      purifierId: currentChat.purifierId,
      type: 'TROCA_REFIL',
      status: 'AGENDADA',
      priority: 'NORMAL',
      scheduledDate: 'Hoje',
      scheduledTimeWindow: '14:00 - 16:30',
      assignedTechId: assignedTech?.id || 'tech-01',
      assignedTechName: assignedTech?.name || 'Carlos Eduardo Mendes',
      description: `Atendimento gerado via triagem do DoctorBot IA no WhatsApp. Cliente confirmou horário e refil.`,
      totalAmount: 180.00,
    });

    showToast(`Conversa convertida em Ordem de Serviço ${orderNumber} despachada para a equipe de campo!`, 'success');
  };

  const handleTriggerBulkReminders = () => {
    filterReplacements
      .filter(f => f.status === 'VENCIDO' || f.status === 'ALERTA_30_DIAS' || f.status === 'ALERTA_15_DIAS')
      .forEach(f => {
        triggerWhatsAppReminder(f.id);
      });
    showToast('Disparo em lote via WhatsApp Cloud API executado com sucesso para todos os refis críticos!', 'success');
  };

  return (
    <div className="space-y-4">
      {/* 1. Header do Módulo DoctorBot IA */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs da-tabular font-bold text-emerald-600 uppercase">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Meta WhatsApp Cloud API Oficial · IA Ativa
          </div>
          <h1 className="da-title-main mt-1">
            DoctorBot IA + WhatsApp
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Atendimento automático, triagem inteligente de defeitos e régua de avisos de 30 dias para refis em São Luís
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleTriggerBulkReminders}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Disparar Régua de 30 Dias</span>
          </button>
        </div>
      </div>

      {/* 2. Barra de Abas: Conversas vs Régua de Refis */}
      <div className="flex items-center gap-2 p-1 bg-white border border-[#DDE3EA] rounded-lg w-fit text-xs font-semibold shadow-xs">
        <button
          onClick={() => setActiveTab('CONVERSAS')}
          className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'CONVERSAS' ? 'bg-slate-900 text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Central de Conversas WhatsApp ({chatList.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('ALERTAS_FILTROS')}
          className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'ALERTAS_FILTROS' ? 'bg-slate-900 text-white shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <BellRing className="w-3.5 h-3.5 text-amber-400" />
          <span>Régua Preditiva de Refis ({filterReplacements.filter(f => f.status !== 'EM_DIA').length})</span>
        </button>
      </div>

      {/* 3. Conteúdo Aba CONVERSAS */}
      {activeTab === 'CONVERSAS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[620px]">
          {/* Coluna Esquerda: Lista de Conversas */}
          <div className="lg:col-span-4 bg-white rounded-lg border border-[#DDE3EA] shadow-xs flex flex-col overflow-hidden">
            <div className="p-3.5 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs">Conversas Recentes</span>
              <span className="text-[10px] da-tabular text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-bold">
                Online
              </span>
            </div>

            {/* Lista de Contatos */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {chatList.map(chat => {
                const isSelected = selectedChatId === chat.id;
                return (
                  <div
                    key={chat.id}
                    onClick={() => setSelectedChatId(chat.id)}
                    className={`p-4 flex items-start gap-3 cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#E6F4F8]/70 border-l-4 border-cyan-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-cyan-600 to-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      {chat.initials}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs truncate">{chat.name}</span>
                        <span className="text-[10px] text-slate-400 da-tabular shrink-0">{chat.time}</span>
                      </div>

                      <p className="text-[11px] text-slate-600 truncate mt-0.5">
                        {chat.lastMessage}
                      </p>

                      <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400">
                        <span>{chat.district}</span>
                        {chat.unread && (
                          <span className="w-2 h-2 rounded-full bg-[#006282] inline-block" />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Coluna Direita: Conversa Interativa */}
          <div className="lg:col-span-8 bg-white rounded-lg border border-[#DDE3EA] shadow-xs flex flex-col overflow-hidden">
            {/* Header do Chat Ativo */}
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-cyan-100 text-cyan-800 font-bold text-xs flex items-center justify-center border border-[#B3DCE8]">
                  {currentChat.initials}
                </div>
                <div>
                  <div className="font-bold text-slate-900 text-xs sm:text-sm">{currentChat.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {currentChat.district} · Purificador: <span className="font-semibold text-[#006282]">{currentChat.purifier}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleConvertChatToWorkOrder}
                  className="px-3 py-1.5 text-xs font-bold text-white bg-[#006282] hover:bg-[#004E68] rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Converter em OS</span>
                </button>
              </div>
            </div>

            {/* Área de Mensagens estilo WhatsApp */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f0f4f8]">
              {(messages[selectedChatId] || []).map(msg => (
                <div 
                  key={msg.id} 
                  className={`flex ${msg.sender === 'client' ? 'justify-start' : 'justify-end'}`}
                >
                  <div className={`max-w-[80%] rounded-lg p-3.5 text-xs shadow-2xs space-y-1 ${
                    msg.sender === 'client' 
                      ? 'bg-white text-slate-800 rounded-tl-xs border border-[#DDE3EA]' 
                      : msg.sender === 'bot' 
                      ? 'bg-emerald-50 text-emerald-950 rounded-tr-xs border border-emerald-200' 
                      : 'bg-[#006282] text-white rounded-tr-xs'
                  }`}>
                    {msg.sender === 'bot' && (
                      <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-0.5">
                        <Sparkles className="w-3 h-3" />
                        <span>DoctorBot IA Automatizado</span>
                      </div>
                    )}
                    <p className="leading-relaxed">{msg.text}</p>
                    <div className={`text-[10px] text-right da-tabular ${msg.sender === 'agent' ? 'text-cyan-100' : 'text-slate-400'}`}>
                      {msg.time}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Input de Envio de Mensagem */}
            <div className="p-3 border-t border-[#DDE3EA] bg-white flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Digite a resposta para o cliente ou comando de agendamento..."
                className="flex-1 px-4 py-2.5 text-xs bg-slate-50 border border-[#DDE3EA] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#006282]/20 focus:border-[#006282] transition-all text-slate-800"
              />
              <button
                onClick={handleSendMessage}
                className="p-2.5 bg-[#006282] hover:bg-[#004E68] text-white rounded-lg transition-colors shadow-2xs cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Conteúdo Aba ALERTAS_FILTROS */}
      {activeTab === 'ALERTAS_FILTROS' && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Régua Preditiva de Troca de Refis (São Luís)</h2>
              <p className="text-xs text-slate-400">Notificações enviadas automaticamente pelo DoctorBot via WhatsApp</p>
            </div>

            <button
              onClick={handleTriggerBulkReminders}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Notificar Todos em Alerta</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-medium">
                  <th className="py-3 px-4">Cliente / Contato</th>
                  <th className="py-3 px-4">Bairro</th>
                  <th className="py-3 px-4">Purificador / Refil</th>
                  <th className="py-3 px-4">Data Prevista</th>
                  <th className="py-3 px-4 text-center">Status do Refil</th>
                  <th className="py-3 px-4 text-center">Notificação WhatsApp</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filterReplacements.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{item.customerName}</div>
                      <span className="text-[10px] text-slate-400 da-tabular">{item.customerPhone}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 font-medium">
                      {item.customerDistrict}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800">{item.purifierBrand} {item.purifierModel}</div>
                      <span className="text-[10px] text-[#006282] da-tabular">{item.refillModel}</span>
                    </td>
                    <td className="py-3.5 px-4 da-tabular text-slate-600">
                      {item.scheduledDate}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        item.status === 'VENCIDO' 
                          ? 'bg-rose-100 text-rose-800' 
                          : item.status.includes('ALERTA') 
                          ? 'bg-amber-100 text-amber-800' 
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {item.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {item.whatsappNotified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full">
                          <Check className="w-3 h-3 stroke-[2.5]" />
                          <span>Enviado</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Pendente</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => triggerWhatsAppReminder(item.id)}
                        className="px-2.5 py-1 bg-[#E6F4F8] hover:bg-cyan-100 text-[#006282] font-bold text-[10px] rounded-lg border border-[#B3DCE8] transition-colors inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Disparar WhatsApp</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
