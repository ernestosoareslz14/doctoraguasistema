import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { 
  Wrench, 
  MapPin, 
  Phone, 
  CheckCircle2, 
  Smartphone, 
  Award, 
  Clock, 
  Calendar,
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  UserCheck,
  UserPlus,
  Play,
  Pause,
  StopCircle,
  Navigation,
  Battery,
  BatteryCharging,
  TrendingUp,
  FileCheck2,
  FileSpreadsheet,
  AlertCircle,
  Car,
  ChevronRight,
  Filter,
  Check,
  X,
  Search,
  Flame,
  CheckSquare
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Technician, OccurrenceType, WorkdayStatus } from '../../types';

// Leaflet custom DivIcons para a equipe técnica
const createActiveTechnicianIcon = (tech: Technician) => {
  const isEnRoute = tech.status === 'EM_ROTA';
  const isServing = tech.status === 'EM_ATENDIMENTO';
  const bg = isServing ? '#0891b2' : isEnRoute ? '#2563eb' : '#10b981';

  return L.divIcon({
    className: 'custom-tech-pin',
    html: `
      <div style="position: relative; display: flex; align-items: center; justify-content: center;">
        <span style="position: absolute; width: 38px; height: 38px; background-color: ${bg}; opacity: 0.25; border-radius: 50%; animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>
        <div style="background-color: ${bg}; color: white; width: 34px; height: 34px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.3); border: 2.5px solid white; z-index: 10;">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.7 2 11.1 2 11.5V16c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>
        </div>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
};

const createCustomerOrderIcon = (status: string) => {
  const bg = status === 'CONCLUIDA' ? '#10b981' : status === 'EM_ATENDIMENTO' ? '#0891b2' : status === 'EM_DESLOCAMENTO' ? '#2563eb' : '#f59e0b';
  return L.divIcon({
    className: 'custom-order-pin',
    html: `
      <div style="background-color: ${bg}; color: white; width: 26px; height: 26px; border-radius: 7px; display: flex; align-items: center; justify-content: center; box-shadow: 0 3px 6px rgba(0,0,0,0.25); border: 2px solid white;">
        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
      </div>
    `,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
};

export const TechniciansView: React.FC = () => {
  const { 
    technicians, 
    addTechnician,
    updateTechnician,
    updateTechnicianLocation,
    workdaySessions, 
    startWorkday,
    pauseWorkday,
    resumeWorkday,
    endWorkday,
    workOrders, 
    customers,
    users,
    technicianOccurrences, 
    addTechnicianOccurrence,
    resolveTechnicianOccurrence,
    technicianActivityLogs,
    setActiveTechnicianId, 
    setTechnicianMode,
    setCurrentModule,
    showToast,
    hasPermission
  } = useApp();

  const [activeTab, setActiveTab] = useState<'mapa' | 'jornadas' | 'checkins' | 'produtividade' | 'ocorrencias' | 'equipe'>('mapa');
  const [selectedTechId, setSelectedTechId] = useState<string>('all');
  const [isNewTechModalOpen, setIsNewTechModalOpen] = useState(false);
  const [isOccurrenceModalOpen, setIsOccurrenceModalOpen] = useState(false);

  // Form State Novo Técnico
  const [newTechName, setNewTechName] = useState('');
  const [newTechPhone, setNewTechPhone] = useState('(98) 988');
  const [newTechCpf, setNewTechCpf] = useState('');
  const [newTechCnh, setNewTechCnh] = useState('');
  const [newTechVehicle, setNewTechVehicle] = useState('Honda CG 160 Cargo — Placa ROA-');
  const [newTechContract, setNewTechContract] = useState<'CLT' | 'PJ'>('CLT');
  const [newTechUserId, setNewTechUserId] = useState('');
  const [newTechDistrict, setNewTechDistrict] = useState('Jardim Renascença');

  // Form State Nova Ocorrência
  const [occTechId, setOccTechId] = useState<string>(technicians[0]?.id || '');
  const [occOrderId, setOccOrderId] = useState<string>('');
  const [occType, setOccType] = useState<OccurrenceType>('TRANSITO_INTENSO');
  const [occDescription, setOccDescription] = useState('');
  const [occDelay, setOccDelay] = useState<number>(15);

  const centerSaoLuis: [number, number] = [-2.5028, -44.2789];

  // Filtro de técnicos ativos em jornada
  // REGRA DE PRIVACIDADE ESTRITA: O mapa SÓ exibe localização ao vivo de quem está em 'EM_JORNADA'!
  const activeTechniciansInWorkday = technicians.filter(t => t.workdayStatus === 'EM_JORNADA');
  const techniciansOffDuty = technicians.filter(t => t.workdayStatus !== 'EM_JORNADA');

  // OS filtradas para exibição no mapa
  const displayedOrders = workOrders.map(order => {
    const cust = customers.find(c => c.id === order.customerId);
    return {
      ...order,
      lat: cust?.latitude || -2.5028,
      lng: cust?.longitude || -44.2789,
    };
  });

  const handleCreateTechnician = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTechName.trim()) {
      showToast('Por favor, informe o nome completo do técnico.', 'alert');
      return;
    }

    const linkedUser = users.find(u => u.id === newTechUserId);

    addTechnician({
      name: newTechName,
      phone: newTechPhone,
      cpf: newTechCpf,
      cnh: newTechCnh,
      contractType: newTechContract,
      vehicle: newTechVehicle,
      userId: linkedUser?.id,
      userEmail: linkedUser?.email,
      currentDistrict: newTechDistrict,
    });

    setIsNewTechModalOpen(false);
    setNewTechName('');
    setNewTechCpf('');
    setNewTechCnh('');
  };

  const handleCreateOccurrence = (e: React.FormEvent) => {
    e.preventDefault();
    const tech = technicians.find(t => t.id === occTechId);
    if (!tech) return;

    const order = workOrders.find(o => o.id === occOrderId);

    addTechnicianOccurrence({
      technicianId: tech.id,
      technicianName: tech.name,
      workOrderId: order?.id,
      workOrderCode: order?.code,
      type: occType,
      description: occDescription || `Ocorrência de campo registrada: ${occType}`,
      delayMinutesEstimated: Number(occDelay),
      district: tech.currentDistrict,
      latitude: tech.latitude,
      longitude: tech.longitude,
    });

    setIsOccurrenceModalOpen(false);
    setOccDescription('');
  };

  // Simulação rápida para demonstração de conformidade da jornada e GPS
  const handleSimulateGpsMove = (techId: string) => {
    const tech = technicians.find(t => t.id === techId);
    if (!tech) return;

    if (tech.workdayStatus !== 'EM_JORNADA') {
      showToast(`Privacidade Ativa: Coleta de GPS bloqueada pois ${tech.name} está ${tech.workdayStatus}.`, 'alert');
      return;
    }

    // Pequeno deslocamento aleatório em São Luís (+/- 0.003 graus)
    const newLat = tech.latitude + (Math.random() - 0.5) * 0.006;
    const newLng = tech.longitude + (Math.random() - 0.5) * 0.006;
    
    updateTechnicianLocation(tech.id, {
      latitude: newLat,
      longitude: newLng,
      district: tech.currentDistrict,
    });
    showToast(`Posição GPS atualizada para ${tech.name} em ${tech.currentDistrict}.`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* 1. Header Executivo com Indicadores de Jornada */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#006282] font-semibold uppercase tracking-wider">
            <Wrench className="w-3.5 h-3.5 text-[#006282]" />
            Controle Operacional & Equipe de Campo · São Luís–MA
          </div>
          <h1 className="da-title-main mt-1">
            Gestão de Técnicos, Jornadas e Rastreamento GPS
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Acompanhamento em tempo real das rotas, registro de ponto com consentimento LGPD, check-ins de ordens de serviço e indicadores de produtividade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsOccurrenceModalOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            <span>Registrar Ocorrência / Atraso</span>
          </button>

          {hasPermission('tecnicos', 'canCreate') && (
            <button
              onClick={() => setIsNewTechModalOpen(true)}
              className="px-4 py-2 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Cadastrar Técnico</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Banner de Conformidade Legal e Privacidade (Regra Obrigatória) */}
      <div className="bg-gradient-to-r from-blue-900 to-cyan-950 text-white rounded-lg p-4 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border border-cyan-800/40">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#006282]/20 border border-cyan-400/30 flex items-center justify-center shrink-0 text-cyan-300">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">Privacidade e Proteção de Dados (LGPD) em Conformidade</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Coleta Restrita à Jornada
              </span>
            </div>
            <p className="text-xs text-cyan-100/90 max-w-3xl mt-0.5 leading-relaxed">
              O rastreamento por GPS é <strong>estritamente interrompido</strong> fora da jornada autorizada e durante pausas intrajornada. A comprovação de atendimento técnico combina obrigatoriamente <strong>check-in GPS, checklist de pureza da água, evidências fotográficas e assinatura digital do cliente</strong>.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-xs">
          <div className="bg-black/25 px-3 py-2 rounded-lg border border-white/10 text-center">
            <div className="text-[10px] text-cyan-300 uppercase da-tabular">Em Jornada Ativa</div>
            <div className="text-lg font-bold da-tabular text-emerald-400">{activeTechniciansInWorkday.length}</div>
          </div>
          <div className="bg-black/25 px-3 py-2 rounded-lg border border-white/10 text-center">
            <div className="text-[10px] text-cyan-300 uppercase da-tabular">Pausa / Fora</div>
            <div className="text-lg font-bold da-tabular text-slate-300">{techniciansOffDuty.length}</div>
          </div>
        </div>
      </div>

      {/* 3. Abas de Navegação */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#DDE3EA] pb-2 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('mapa')}
          className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors ${
            activeTab === 'mapa'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Monitoramento & Mapa ao Vivo</span>
          <span className="ml-1 px-1.5 py-0.2 bg-white/20 rounded-md text-[10px]">{activeTechniciansInWorkday.length} ativos</span>
        </button>

        <button
          onClick={() => setActiveTab('jornadas')}
          className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors ${
            activeTab === 'jornadas'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Controle de Ponto & Jornadas</span>
        </button>

        <button
          onClick={() => setActiveTab('checkins')}
          className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors ${
            activeTab === 'checkins'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileCheck2 className="w-3.5 h-3.5" />
          <span>Check-ins & Trilha de Campo</span>
        </button>

        <button
          onClick={() => setActiveTab('produtividade')}
          className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors ${
            activeTab === 'produtividade'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          <span>Produtividade & Indicadores</span>
        </button>

        <button
          onClick={() => setActiveTab('ocorrencias')}
          className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors ${
            activeTab === 'ocorrencias'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Ocorrências & Atrasos</span>
          {technicianOccurrences.filter(o => o.status !== 'RESOLVIDA').length > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-400"></span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('equipe')}
          className={`px-3.5 py-2 rounded-lg flex items-center gap-2 transition-colors ${
            activeTab === 'equipe'
              ? 'bg-cyan-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>Equipe & Vínculo de Usuários</span>
        </button>
      </div>

      {/* 4. CONTEÚDO DA ABA 1: MAPA AO VIVO & MONITORAMENTO */}
      {activeTab === 'mapa' && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Coluna Esquerda: Status da Equipe e Privacidade (1 col) */}
          <div className="space-y-4">
            <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Técnicos em Campo</h3>
                <span className="text-[10px] text-slate-500 da-tabular">São Luís/MA</span>
              </div>

              <div className="space-y-2.5">
                {technicians.map(tech => {
                  const isInWorkday = tech.workdayStatus === 'EM_JORNADA';
                  const isOnPause = tech.workdayStatus === 'EM_PAUSA';

                  return (
                    <div 
                      key={tech.id} 
                      className={`p-3 rounded-lg border transition-all text-xs space-y-2 ${
                        isInWorkday 
                          ? 'bg-[#E6F4F8]/40 border-[#B3DCE8]' 
                          : isOnPause
                          ? 'bg-amber-50/40 border-amber-200'
                          : 'bg-slate-50 border-[#DDE3EA] opacity-80'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-bold text-slate-900">{tech.name}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Car className="w-3 h-3 text-slate-400" />
                            <span className="truncate max-w-[150px]">{tech.vehicle}</span>
                          </div>
                        </div>

                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                          isInWorkday 
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                            : isOnPause
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-slate-200 text-slate-700'
                        }`}>
                          {(tech.workdayStatus || 'FORA_DE_JORNADA').replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#DDE3EA]/50">
                        <span className="text-slate-600">
                          Bairro: <strong>{tech.currentDistrict}</strong>
                        </span>
                        <div className="flex items-center gap-1 da-tabular text-[10px] text-slate-500">
                          <Battery className="w-3 h-3 text-emerald-600" />
                          <span>{tech.batteryLevel || 85}%</span>
                        </div>
                      </div>

                      {/* Botões de Ação para o Técnico */}
                      <div className="grid grid-cols-2 gap-1.5 pt-1">
                        <button
                          onClick={() => {
                            setActiveTechnicianId(tech.id);
                            setTechnicianMode(true);
                          }}
                          className="py-1 px-2 text-[10px] font-semibold text-[#006282] bg-white hover:bg-cyan-100 border border-[#B3DCE8] rounded-lg flex items-center justify-center gap-1 transition-colors"
                        >
                          <Smartphone className="w-3 h-3" />
                          <span>Abrir App</span>
                        </button>

                        <button
                          onClick={() => handleSimulateGpsMove(tech.id)}
                          className="py-1 px-2 text-[10px] font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-[#DDE3EA] rounded-lg flex items-center justify-center gap-1 transition-colors"
                          title="Simular leitura de GPS"
                        >
                          <Navigation className="w-3 h-3 text-[#006282]" />
                          <span>Simular GPS</span>
                        </button>
                      </div>

                      {/* Notificação de Privacidade se fora de jornada */}
                      {!isInWorkday && (
                        <div className="p-1.5 bg-slate-100 rounded-lg text-[10px] text-slate-600 flex items-center gap-1">
                          <Shield className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>Privacidade ativa: GPS desativado fora de jornada</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Guia de Legenda do Mapa */}
            <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs text-xs space-y-2">
              <div className="font-bold text-slate-800">Legenda de Cores no Mapa</div>
              <div className="space-y-1.5 text-[11px] text-slate-600">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[#006282]"></span>
                  <span>Técnico em Atendimento</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-blue-600"></span>
                  <span>Técnico em Deslocamento (Rota)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-md bg-emerald-500"></span>
                  <span>OS Concluída</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-md bg-amber-500"></span>
                  <span>OS Agendada / Pendente</span>
                </div>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Mapa Leaflet Interativo de São Luís (3 cols) */}
          <div className="lg:col-span-3 space-y-4">
            <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Mapa de Cobertura Geográfica — São Luís / MA</h2>
                  <p className="text-[11px] text-slate-500">Rastreamento restrito a profissionais com jornada aberta e termo aceito</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] da-tabular bg-emerald-50 text-emerald-700 font-semibold px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    OpenStreetMap Ativo
                  </span>
                </div>
              </div>

              <div className="h-[520px] rounded-lg overflow-hidden relative border border-[#DDE3EA]">
                <MapContainer 
                  center={centerSaoLuis} 
                  zoom={13} 
                  scrollWheelZoom={true}
                  style={{ width: '100%', height: '100%' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  {/* Renderizar Técnicos que estão EM JORNADA */}
                  {activeTechniciansInWorkday.map(tech => (
                    <Marker
                      key={tech.id}
                      position={[tech.latitude ?? -2.5028, tech.longitude ?? -44.2789]}
                      icon={createActiveTechnicianIcon(tech)}
                    >
                      <Popup>
                        <div className="p-1 space-y-2 text-xs min-w-[200px]">
                          <div className="border-b border-slate-100 pb-1">
                            <span className="text-[10px] font-bold text-[#006282] uppercase da-tabular">Técnico em Campo</span>
                            <div className="font-bold text-slate-900 text-sm">{tech.name}</div>
                            <div className="text-[11px] text-slate-500">{tech.vehicle}</div>
                          </div>

                          <div className="space-y-1 text-slate-700 text-[11px]">
                            <div>Status: <strong className="text-[#006282]">{(tech.status || 'DISPONIVEL').replace(/_/g, ' ')}</strong></div>
                            <div>Bairro: <strong>{tech.currentDistrict}</strong></div>
                            <div>OS Hoje: <strong>{tech.completedOrdersToday} / {tech.assignedOrdersToday}</strong></div>
                            <div>Bateria: <strong>{tech.batteryLevel || 85}%</strong> · GPS: <em>{tech.lastGpsUpdate}</em></div>
                          </div>

                          <div className="pt-1">
                            <button
                              onClick={() => {
                                setActiveTechnicianId(tech.id);
                                setTechnicianMode(true);
                              }}
                              className="w-full py-1 text-center font-bold text-[#006282] bg-[#E6F4F8] rounded text-[11px] hover:bg-cyan-100"
                            >
                              Ver Terminal Mobile
                            </button>
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}

                  {/* Renderizar Clientes e OS */}
                  {displayedOrders.map(order => (
                    <Marker
                      key={order.id}
                      position={[order.lat, order.lng]}
                      icon={createCustomerOrderIcon(order.status)}
                    >
                      <Popup>
                        <div className="p-1 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
                            <span className="da-tabular font-bold text-cyan-800">{order.code}</span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.2 bg-slate-100 rounded">
                              {order.status}
                            </span>
                          </div>
                          <div className="font-bold text-slate-900">{order.customerName}</div>
                          <div className="text-slate-600 text-[11px]">{order.district} · {order.address}</div>
                          <div className="text-slate-500 text-[11px]">{(order.type || 'SERVICO').replace(/_/g, ' ')}</div>
                          <div className="text-[#006282] font-medium text-[11px]">
                            Técnico: {order.assignedTechName || 'Aguardando despacho'}
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. CONTEÚDO DA ABA 2: CONTROLE DE PONTO & JORNADAS */}
      {activeTab === 'jornadas' && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Registro de Jornadas & Ponto Eletrônico</h2>
              <p className="text-xs text-slate-500 mt-0.5">Histórico de sessões diárias, início, intervalos intrajornada, encerramento e consentimento de GPS</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-[#DDE3EA]">
                <tr>
                  <th className="py-3 px-4">Técnico</th>
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Entrada (Início)</th>
                  <th className="py-3 px-4">Intervalos / Pausas</th>
                  <th className="py-3 px-4">Saída (Fim)</th>
                  <th className="py-3 px-4">Horas Trabalhadas</th>
                  <th className="py-3 px-4">Termo GPS LGPD</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {workdaySessions.map(session => {
                  const tech = technicians.find(t => t.id === session.technicianId);
                  const isCurrentActive = session.status === 'EM_JORNADA';

                  return (
                    <tr key={session.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{session.technicianName}</div>
                        <div className="text-[11px] text-slate-500">{tech?.vehicle || 'Veículo Doctor Água'}</div>
                      </td>
                      <td className="py-3 px-4 da-tabular text-slate-700">{session.date}</td>
                      <td className="py-3 px-4 da-tabular font-bold text-slate-800">
                        {new Date(session.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="py-3 px-4">
                        {session.pauses && session.pauses.length > 0 ? (
                          <div className="space-y-1">
                            {session.pauses.map((p, i) => (
                              <div key={p.id || i} className="text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 inline-block mr-1">
                                {new Date(p.startedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                {p.endedAt ? ` às ${new Date(p.endedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ' (em pausa)'}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Nenhum intervalo</span>
                        )}
                      </td>
                      <td className="py-3 px-4 da-tabular text-slate-700">
                        {session.endedAt ? (
                          new Date(session.endedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                        ) : (
                          <span className="text-[#006282] font-semibold da-tabular">Em andamento</span>
                        )}
                      </td>
                      <td className="py-3 px-4 da-tabular font-bold text-slate-800">
                        {session.totalWorkedMinutes ? (
                          `${Math.floor(session.totalWorkedMinutes / 60)}h ${session.totalWorkedMinutes % 60}m`
                        ) : (
                          'Calculando...'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 text-emerald-700 text-[11px]">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>Consentimento Válido</span>
                        </div>
                        <div className="text-[10px] text-slate-400 da-tabular">
                          {new Date(session.gpsConsentTimestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          session.status === 'EM_JORNADA'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : session.status === 'EM_PAUSA'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {session.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isCurrentActive && (
                          <button
                            onClick={() => endWorkday(session.technicianId)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                          >
                            Encerrar Jornada
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. CONTEÚDO DA ABA 3: CHECK-INS & TRILHA DE CAMPO */}
      {activeTab === 'checkins' && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Trilha de Check-in, Check-out e Atividades</h2>
              <p className="text-xs text-slate-500 mt-0.5">Auditoria cronológica e georreferenciada de cada evento operacional de campo</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-[#DDE3EA]">
                <tr>
                  <th className="py-3 px-4">Horário</th>
                  <th className="py-3 px-4">Técnico</th>
                  <th className="py-3 px-4">Evento / Ação</th>
                  <th className="py-3 px-4">OS / Cliente</th>
                  <th className="py-3 px-4">Bairro / Local</th>
                  <th className="py-3 px-4">Coordenadas GPS</th>
                  <th className="py-3 px-4">Notas & Precisão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {technicianActivityLogs.map(log => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 da-tabular text-slate-700 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">{log.technicianName}</td>
                    <td className="py-3 px-4">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        log.type === 'CHECK_IN_CLIENTE'
                          ? 'bg-cyan-100 text-cyan-800 border border-[#006282]'
                          : log.type === 'CHECK_OUT_CONCLUSAO'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : log.type === 'SAIDA_DESLOCAMENTO'
                          ? 'bg-blue-100 text-blue-800 border border-blue-300'
                          : log.type === 'INICIO_JORNADA'
                          ? 'bg-emerald-50 text-emerald-700'
                          : log.type === 'FIM_JORNADA'
                          ? 'bg-slate-100 text-slate-700'
                          : log.type === 'PAUSA_JORNADA' || log.type === 'PAUSA_SERVICO'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-800'
                      }`}>
                        {log.type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {log.workOrderCode ? (
                        <div>
                          <span className="da-tabular font-bold text-[#006282]">{log.workOrderCode}</span>
                          <div className="text-[11px] text-slate-600 truncate max-w-[180px]">{log.customerName}</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1 font-semibold text-slate-800">
                        <MapPin className="w-3 h-3 text-[#006282] shrink-0" />
                        <span>{log.district || 'São Luís'}</span>
                      </div>
                      {log.address && <div className="text-[10px] text-slate-500 truncate max-w-[160px]">{log.address}</div>}
                    </td>
                    <td className="py-3 px-4 da-tabular text-[11px] text-slate-600">
                      {log.latitude && log.longitude ? (
                        <span>[{log.latitude.toFixed(4)}, {log.longitude.toFixed(4)}]</span>
                      ) : (
                        <span className="text-slate-400">Privacidade (s/ GPS)</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 max-w-xs">
                      <div>{log.notes || 'Registro regular do sistema.'}</div>
                      {log.accuracyMeters && (
                        <span className="text-[10px] text-slate-400 da-tabular">Precisão: ~{log.accuracyMeters}m</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 7. CONTEÚDO DA ABA 4: PRODUTIVIDADE & INDICADORES DE CAMPO */}
      {activeTab === 'produtividade' && (
        <div className="space-y-4">
          {/* Grid de 4 Cards Grandes de Indicadores Globais */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Resolução 1ª Visita (Fix Rate)</span>
                <Award className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold da-tabular text-emerald-700">93.8%</div>
              <p className="text-[11px] text-slate-500">Sem retrabalho ou retorno por falta de peças</p>
            </div>

            <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Tempo Médio Atendimento (TMA)</span>
                <Clock className="w-4 h-4 text-[#006282]" />
              </div>
              <div className="text-2xl font-bold da-tabular text-cyan-800">38 min</div>
              <p className="text-[11px] text-slate-500">Tempo de execução no purificador do cliente</p>
            </div>

            <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>Índice de Pontualidade</span>
                <CheckSquare className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-bold da-tabular text-blue-700">97.8%</div>
              <p className="text-[11px] text-slate-500">Chegadas dentro da janela de horário agendada</p>
            </div>

            <div className="bg-white p-5 rounded-lg border border-[#DDE3EA] shadow-xs space-y-2">
              <div className="flex items-center justify-between text-slate-500 text-xs">
                <span>NPS / Avaliação Média</span>
                <Flame className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold da-tabular text-amber-600">★ 4.92 / 5.0</div>
              <p className="text-[11px] text-slate-500">Baseado em 142 pesquisas pós-serviço em São Luís</p>
            </div>
          </div>

          {/* Tabela de Produtividade Individual por Técnico */}
          <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Desempenho Individual da Equipe</h2>
              <p className="text-xs text-slate-500 mt-0.5">Métricas consolidadas de eficiência, tempo em trânsito e qualidade técnica</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-[#DDE3EA]">
                  <tr>
                    <th className="py-3 px-4">Técnico</th>
                    <th className="py-3 px-4">OS Hoje</th>
                    <th className="py-3 px-4">Resolução 1ª Visita</th>
                    <th className="py-3 px-4">TMA (Serviço)</th>
                    <th className="py-3 px-4">Tempo Trânsito</th>
                    <th className="py-3 px-4">Pontualidade</th>
                    <th className="py-3 px-4">Avaliação</th>
                    <th className="py-3 px-4">Horas Mês</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {technicians.map(tech => (
                    <tr key={tech.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{tech.name}</div>
                        <div className="text-[11px] text-slate-500">{tech.vehicle}</div>
                      </td>
                      <td className="py-3.5 px-4 da-tabular font-bold text-slate-800">
                        {tech.completedOrdersToday} / {tech.assignedOrdersToday}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="da-tabular font-bold text-emerald-700">{tech.firstTimeFixRate || 92}%</span>
                          <div className="w-16 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${tech.firstTimeFixRate || 92}%` }}></div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 da-tabular text-slate-700">
                        {tech.avgServiceTimeMinutes || 38} min
                      </td>
                      <td className="py-3.5 px-4 da-tabular text-slate-700">
                        {tech.avgTransitTimeMinutes || 20} min
                      </td>
                      <td className="py-3.5 px-4 da-tabular font-bold text-blue-700">
                        {tech.punctualityRate || 96}%
                      </td>
                      <td className="py-3.5 px-4 da-tabular font-bold text-amber-600">
                        ★ {(tech.rating ?? 5).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 da-tabular text-slate-800">
                        {tech.totalHoursWorkedMonth || 160}h
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 8. CONTEÚDO DA ABA 5: OCORRÊNCIAS & ATRASOS */}
      {activeTab === 'ocorrencias' && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Ocorrências, Trânsito e Justificativas de Campo</h2>
              <p className="text-xs text-slate-500 mt-0.5">Gestão de atrasos operacionais decorrentes de chuvas, tráfego pesado na Av. dos Holandeses ou ausência do cliente</p>
            </div>

            <button
              onClick={() => setIsOccurrenceModalOpen(true)}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-colors flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Nova Ocorrência</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 text-slate-600 uppercase text-[10px] font-bold tracking-wider border-b border-[#DDE3EA]">
                <tr>
                  <th className="py-3 px-4">Horário</th>
                  <th className="py-3 px-4">Técnico</th>
                  <th className="py-3 px-4">Tipo de Ocorrência</th>
                  <th className="py-3 px-4">OS Relacionada</th>
                  <th className="py-3 px-4">Bairro / Local</th>
                  <th className="py-3 px-4">Atraso Estimado</th>
                  <th className="py-3 px-4">Descrição & Justificativa</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {technicianOccurrences.map(occ => (
                  <tr key={occ.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 da-tabular text-slate-700 whitespace-nowrap">
                      {new Date(occ.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{occ.technicianName}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        {occ.type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 da-tabular font-bold text-[#006282]">
                      {occ.workOrderCode || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">{occ.district || 'São Luís'}</td>
                    <td className="py-3.5 px-4 da-tabular font-bold text-amber-700">
                      +{occ.delayMinutesEstimated || 0} min
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-sm">
                      {occ.description}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        occ.status === 'RESOLVIDA'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {occ.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {occ.status !== 'RESOLVIDA' && (
                        <button
                          onClick={() => resolveTechnicianOccurrence(occ.id)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors"
                        >
                          Resolver
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. CONTEÚDO DA ABA 6: EQUIPE & VÍNCULO DE USUÁRIOS */}
      {activeTab === 'equipe' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {technicians.map(tech => {
            const linkedUser = users.find(u => u.id === tech.userId || u.email === tech.userEmail);

            return (
              <div key={tech.id} className="bg-white rounded-lg border border-[#DDE3EA] p-5 shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-bold text-slate-900 text-base">{tech.name}</h3>
                      <div className="text-xs text-slate-500 da-tabular mt-0.5">{tech.phone}</div>
                    </div>

                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-cyan-100 text-cyan-800">
                      {tech.contractType || 'CLT'}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>CPF:</span>
                      <strong className="da-tabular text-slate-800">{tech.cpf || '812.449.012-33'}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>CNH:</span>
                      <strong className="da-tabular text-slate-800">{tech.cnh || '04882190332'}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Veículo:</span>
                      <strong className="text-slate-800 truncate max-w-[180px]">{tech.vehicle}</strong>
                    </div>
                    <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-[#DDE3EA]/60">
                      <span>Usuário Sistema:</span>
                      <strong className="text-[#006282] truncate max-w-[170px]">
                        {linkedUser ? `${linkedUser.name} (${linkedUser.role})` : 'Não vinculado'}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-center text-xs">
                    <div className="p-2.5 rounded-lg border border-slate-100 bg-white">
                      <span className="text-slate-400 block text-[10px]">OS Hoje</span>
                      <span className="da-tabular font-bold text-slate-800 text-base">
                        {tech.completedOrdersToday} / {tech.assignedOrdersToday}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg border border-slate-100 bg-white">
                      <span className="text-slate-400 block text-[10px]">Avaliação</span>
                      <span className="da-tabular font-bold text-amber-600 text-base">
                        ★ {(tech.rating ?? 5).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setActiveTechnicianId(tech.id);
                    setTechnicianMode(true);
                  }}
                  className="w-full py-2.5 text-xs font-semibold text-[#006282] bg-[#E6F4F8] hover:bg-cyan-100 rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Acessar Aplicativo de Campo</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL: CADASTRAR TÉCNICO & VINCULAR A USUÁRIO */}
      {isNewTechModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-lg w-full p-6 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center">
                  <UserPlus className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Cadastrar Novo Técnico de Campo</h3>
              </div>
              <button onClick={() => setIsNewTechModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTechnician} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Nome Completo do Técnico *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: João Rafael Ferreira"
                  value={newTechName}
                  onChange={e => setNewTechName(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#006282]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">WhatsApp / Telefone *</label>
                  <input
                    type="text"
                    required
                    value={newTechPhone}
                    onChange={e => setNewTechPhone(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Regime Contratual</label>
                  <select
                    value={newTechContract}
                    onChange={e => setNewTechContract(e.target.value as 'CLT' | 'PJ')}
                    className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-[#006282]"
                  >
                    <option value="CLT">CLT (Efetivo)</option>
                    <option value="PJ">PJ (Prestador Homologado)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">CPF</label>
                  <input
                    type="text"
                    placeholder="000.000.000-00"
                    value={newTechCpf}
                    onChange={e => setNewTechCpf(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">CNH (Habilitação)</label>
                  <input
                    type="text"
                    placeholder="00000000000"
                    value={newTechCnh}
                    onChange={e => setNewTechCnh(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Veículo / Placa</label>
                <input
                  type="text"
                  placeholder="Ex: Honda CG 160 Cargo — Placa ROA-9J11"
                  value={newTechVehicle}
                  onChange={e => setNewTechVehicle(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#006282]"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Vincular a Usuário do Sistema (Login)</label>
                <select
                  value={newTechUserId}
                  onChange={e => setNewTechUserId(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-[#006282]"
                >
                  <option value="">Selecione um usuário para login móvel...</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.email} ({u.role})
                    </option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-500 mt-0.5 block">
                  Permite ao técnico autenticar no app mobile e sincronizar as próprias ordens de serviço.
                </span>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewTechModalOpen(false)}
                  className="px-4 py-2 border border-[#DDE3EA] text-slate-700 rounded-lg hover:bg-slate-50 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-cyan-700 hover:bg-cyan-800 text-white rounded-lg font-bold shadow-xs transition-colors"
                >
                  Cadastrar Técnico
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR OCORRÊNCIA / ATRASO */}
      {isOccurrenceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-lg w-full p-6 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900">Registrar Ocorrência / Justificativa</h3>
              </div>
              <button onClick={() => setIsOccurrenceModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOccurrence} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Técnico Envolvido *</label>
                <select
                  value={occTechId}
                  onChange={e => setOccTechId(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-[#006282]"
                >
                  {technicians.map(t => (
                    <option key={t.id} value={t.id}>{t.name} ({t.currentDistrict})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Ordem de Serviço (Opcional)</label>
                <select
                  value={occOrderId}
                  onChange={e => setOccOrderId(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-[#006282]"
                >
                  <option value="">Nenhuma OS específica (deslocamento geral)</option>
                  {workOrders.map(o => (
                    <option key={o.id} value={o.id}>{o.code} — {o.customerName} ({o.district})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tipo de Evento</label>
                  <select
                    value={occType}
                    onChange={e => setOccType(e.target.value as OccurrenceType)}
                    className="w-full p-2.5 border border-slate-300 rounded-lg bg-white focus:ring-1 focus:ring-[#006282]"
                  >
                    <option value="TRANSITO_INTENSO">Trânsito Intenso / Obras</option>
                    <option value="CHUVA_TORRENCIAL">Chuva Torrencial / Alagamento</option>
                    <option value="CLIENTE_AUSENTE">Cliente Ausente no Local</option>
                    <option value="ENDERECO_NAO_ENCONTRADO">Endereço Não Localizado</option>
                    <option value="PROBLEMA_MECANICO">Problema Mecânico no Veículo</option>
                    <option value="AGUARDANDO_APROVACAO">Aguardando Aprovação do Cliente</option>
                    <option value="FALTA_DE_PRESSAO">Falta de Pressão na Rede Hidráulica</option>
                    <option value="OUTRO">Outra Ocorrência</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Atraso Estimado (min)</label>
                  <input
                    type="number"
                    min="5"
                    step="5"
                    value={occDelay}
                    onChange={e => setOccDelay(parseInt(e.target.value))}
                    className="w-full p-2.5 border border-slate-300 rounded-lg da-tabular focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Descrição / Justificativa Técnica *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Ex: Trânsito totalmente retido na rotatória do Calhau devido a reparo de asfalto. Previsão de chegada às 10:45."
                  value={occDescription}
                  onChange={e => setOccDescription(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#006282]"
                ></textarea>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOccurrenceModalOpen(false)}
                  className="px-4 py-2 border border-[#DDE3EA] text-slate-700 rounded-lg hover:bg-slate-50 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold shadow-xs transition-colors"
                >
                  Registrar Ocorrência
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
