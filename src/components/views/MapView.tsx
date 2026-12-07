import React, { useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { 
  Calendar as CalendarIcon, 
  MapPin, 
  Clock, 
  Wrench, 
  AlertTriangle, 
  CheckCircle2, 
  Play, 
  Navigation, 
  RotateCw, 
  ArrowRight,
  Filter, 
  Check, 
  ChevronRight, 
  ChevronLeft,
  User, 
  Plus, 
  Fuel, 
  Gauge, 
  Car, 
  ArrowUp, 
  ArrowDown, 
  Sparkles, 
  ExternalLink,
  ShieldAlert,
  AlertCircle,
  FileText,
  Search,
  Building,
  DollarSign
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { WorkOrder, WorkOrderStatus, WorkOrderType, Motorcycle } from '../../types';
import { RescheduleOrderModal } from '../modals/RescheduleOrderModal';
import { NewMotorcycleModal } from '../modals/NewMotorcycleModal';
import { NewFuelingModal } from '../modals/NewFuelingModal';
import { NewMaintenanceModal } from '../modals/NewMaintenanceModal';
import { WORK_ORDER_TYPE_LABELS, WORK_ORDER_STATUS_LABELS } from '../../utils/workOrderUtils';

// Leaflet custom numbered stop icon
const createNumberedStopIcon = (num: number, status: string) => {
  const isCompleted = status === 'CONCLUIDA';
  const isEnRoute = status === 'EM_DESLOCAMENTO' || status === 'EM_ATENDIMENTO';
  const bg = isCompleted ? '#10b981' : isEnRoute ? '#0284c7' : '#f59e0b';

  return L.divIcon({
    className: 'custom-stop-pin',
    html: `
      <div style="position: relative; display: flex; align-items: center; justify-content: center;">
        ${isEnRoute ? '<span style="position: absolute; width: 38px; height: 38px; background-color: ' + bg + '; opacity: 0.3; border-radius: 50%; animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>' : ''}
        <div style="background-color: ${bg}; color: white; width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.3); border: 2.5px solid white; font-weight: 800; font-family: monospace; font-size: 13px;">
          ${num}
        </div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
};

export const MapView: React.FC = () => {
  const { 
    workOrders, 
    technicians, 
    motorcycles, 
    fuelLogs, 
    maintenanceLogs,
    reorderRouteSequence,
    autoOptimizeRoute,
    setIsNewOrderModalOpen,
    hasPermission,
    currentUser
  } = useApp();

  // Sub-abas principais: 'agenda' | 'rotas' | 'frota'
  const [activeTab, setActiveTab] = useState<'agenda' | 'rotas' | 'frota'>('agenda');

  // Filtros da Agenda Operacional
  const [calendarView, setCalendarView] = useState<'DIARIO' | 'SEMANAL'>('DIARIO');
  const [selectedDate, setSelectedDate] = useState<string>('Hoje');
  const [selectedTechId, setSelectedTechId] = useState<string>('all');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedServiceType, setSelectedServiceType] = useState<string>('all');

  // Filtro de Rota
  const [routeTechId, setRouteTechId] = useState<string>('tech-01'); // Inicia com Carlos Eduardo Mendes (3 paradas de validação)

  // Modais
  const [rescheduleModalOrder, setRescheduleModalOrder] = useState<WorkOrder | null>(null);
  const [isNewMotoModalOpen, setIsNewMotoModalOpen] = useState(false);
  const [motoToEdit, setMotoToEdit] = useState<Motorcycle | null>(null);
  const [isFuelModalOpen, setIsFuelModalOpen] = useState(false);
  const [isMaintenanceModalOpen, setIsMaintenanceModalOpen] = useState(false);
  const [selectedMotoForActions, setSelectedMotoForActions] = useState<string>('');

  // Centro de São Luís–MA
  const centerSaoLuis: [number, number] = [-2.5028, -44.2789];

  // 1. Detecção de Conflitos de Horários na Agenda
  const scheduleConflicts = useMemo(() => {
    const conflicts: { techName: string; timeWindow: string; date: string; orders: WorkOrder[] }[] = [];
    const techGroups: Record<string, WorkOrder[]> = {};

    workOrders.forEach(order => {
      if (order.status === 'CANCELADA' || order.status === 'CONCLUIDA' || !order.assignedTechId) return;
      const key = `${order.assignedTechId}_${order.scheduledDate.toLowerCase()}_${order.scheduledTimeWindow}`;
      if (!techGroups[key]) techGroups[key] = [];
      techGroups[key].push(order);
    });

    Object.entries(techGroups).forEach(([key, orders]) => {
      if (orders.length > 1) {
        conflicts.push({
          techName: orders[0].assignedTechName || 'Técnico',
          timeWindow: orders[0].scheduledTimeWindow,
          date: orders[0].scheduledDate,
          orders,
        });
      }
    });

    return conflicts;
  }, [workOrders]);

  // 2. Filtragem de Atendimentos da Agenda
  const filteredAgendaOrders = useMemo(() => {
    return workOrders.filter(order => {
      const matchesDate = calendarView === 'SEMANAL' || 
        order.scheduledDate.toLowerCase() === selectedDate.toLowerCase();
      const matchesTech = selectedTechId === 'all' || order.assignedTechId === selectedTechId;
      const matchesDistrict = selectedDistrict === 'all' || order.district.toLowerCase() === selectedDistrict.toLowerCase();
      const matchesStatus = selectedStatus === 'all' || order.status === selectedStatus;
      const matchesType = selectedServiceType === 'all' || order.type === selectedServiceType;

      return matchesDate && matchesTech && matchesDistrict && matchesStatus && matchesType;
    });
  }, [workOrders, calendarView, selectedDate, selectedTechId, selectedDistrict, selectedStatus, selectedServiceType]);

  // 3. Paradas Sequenciadas da Rota do Técnico Selecionado
  const activeRouteStops = useMemo(() => {
    return workOrders
      .filter(w => 
        w.assignedTechId === routeTechId && 
        w.scheduledDate === 'Hoje' && 
        w.status !== 'CANCELADA'
      )
      .sort((a, b) => (a.routeSequenceOrder || 99) - (b.routeSequenceOrder || 99));
  }, [workOrders, routeTechId]);

  // Coordenadas da Polyline no mapa
  const polylineCoordinates = useMemo<[number, number][]>(() => {
    return activeRouteStops
      .filter(s => s.latitude && s.longitude)
      .map(s => [s.latitude!, s.longitude!]);
  }, [activeRouteStops]);

  // Técnico e Motocicleta da Rota Ativa
  const activeRouteTech = technicians.find(t => t.id === routeTechId);
  const activeRouteMoto = motorcycles.find(m => m.assignedTechnicianId === routeTechId);

  // Manipulação de Ordem na Rota (Mover para cima / Mover para baixo)
  const handleMoveStop = (index: number, direction: 'UP' | 'DOWN') => {
    if (
      (direction === 'UP' && index === 0) || 
      (direction === 'DOWN' && index === activeRouteStops.length - 1)
    ) return;

    const newStops = [...activeRouteStops];
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    const temp = newStops[index];
    newStops[index] = newStops[targetIndex];
    newStops[targetIndex] = temp;

    const orderedIds = newStops.map(s => s.id);
    reorderRouteSequence(orderedIds);
  };

  // KPIs Rápidos
  const todayOrders = workOrders.filter(w => w.scheduledDate === 'Hoje' && w.status !== 'CANCELADA');
  const enRouteCount = todayOrders.filter(w => w.status === 'EM_DESLOCAMENTO' || w.status === 'EM_ATENDIMENTO').length;
  const completedTodayCount = todayOrders.filter(w => w.status === 'CONCLUIDA').length;
  const pendingOilChangesCount = motorcycles.filter(m => m.currentKm >= m.nextOilChangeKm).length;

  return (
    <div className="space-y-5">
      {/* 1. Header do Módulo com Identidade Doctor Água 360 */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-700 font-semibold uppercase tracking-wider">
            <CalendarIcon className="w-4 h-4 text-cyan-600" />
            Logística & Frota Operacional · São Luís–MA
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 mt-1">
            Agenda Operacional, Rotas & Frota
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Organização centralizada de atendimentos externos, roteirização inteligente e controle rigoroso das motocicletas técnicas.
          </p>
        </div>

        {/* Ações Rápidas no Topo */}
        <div className="flex flex-wrap items-center gap-2">
          {hasPermission('ordens_servico', 'canCreate') && (
            <button
              onClick={() => setIsNewOrderModalOpen(true)}
              className="px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-xl shadow-xs transition-all flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Novo Atendimento</span>
            </button>
          )}

          <button
            onClick={() => {
              setMotoToEdit(null);
              setIsNewMotoModalOpen(true);
            }}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-200 transition-colors flex items-center gap-1.5"
          >
            <Car className="w-3.5 h-3.5 text-cyan-600" />
            <span>+ Cadastrar Moto</span>
          </button>
        </div>
      </div>

      {/* 2. Faixa de Indicadores de Campo e Frota */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Agendados Hoje</span>
            <span className="text-2xl font-black text-slate-900 font-mono">{todayOrders.length}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">{completedTodayCount} concluídos</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Navigation className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Técnicos em Rota</span>
            <span className="text-2xl font-black text-blue-600 font-mono">{enRouteCount}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">Em atendimento externo</span>
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-xs flex items-center gap-3.5 transition-all ${
          scheduleConflicts.length > 0 
            ? 'bg-amber-50/60 border-amber-300' 
            : 'bg-white border-slate-200/90'
        }`}>
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
            scheduleConflicts.length > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-50 text-emerald-600'
          }`}>
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Conflitos de Horário</span>
            <span className={`text-2xl font-black font-mono ${
              scheduleConflicts.length > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}>
              {scheduleConflicts.length}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">
              {scheduleConflicts.length > 0 ? 'Requer atenção imediata' : 'Zero sobreposição'}
            </span>
          </div>
        </div>

        <div className={`p-4 rounded-2xl border shadow-xs flex items-center gap-3.5 transition-all ${
          pendingOilChangesCount > 0 
            ? 'bg-rose-50/60 border-rose-300' 
            : 'bg-white border-slate-200/90'
        }`}>
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
            pendingOilChangesCount > 0 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'
          }`}>
            <Car className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 block">Alertas de Frota</span>
            <span className={`text-2xl font-black font-mono ${
              pendingOilChangesCount > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}>
              {pendingOilChangesCount}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">
              {pendingOilChangesCount > 0 ? 'Revisão/óleo vencido' : 'Frota 100% em dia'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Navegação por Abas Principais: Agenda / Rotas / Frota */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('agenda')}
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2 transition-all shrink-0 ${
            activeTab === 'agenda'
              ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white font-bold shadow-md shadow-cyan-600/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <CalendarIcon className="w-4 h-4" />
          <span>Agenda Operacional</span>
        </button>

        <button
          onClick={() => setActiveTab('rotas')}
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2 transition-all shrink-0 ${
            activeTab === 'rotas'
              ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white font-bold shadow-md shadow-cyan-600/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Navigation className="w-4 h-4" />
          <span>Rotas Inteligentes & Mapa</span>
          <span className="px-1.5 py-0.2 rounded-md bg-white/20 text-white text-[10px] font-mono">
            {activeRouteStops.length} paradas
          </span>
        </button>

        <button
          onClick={() => setActiveTab('frota')}
          className={`px-4 py-2.5 rounded-xl flex items-center gap-2 transition-all shrink-0 ${
            activeTab === 'frota'
              ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white font-bold shadow-md shadow-cyan-600/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Car className="w-4 h-4" />
          <span>Controle de Frota & Motos</span>
          <span className="px-1.5 py-0.2 rounded-md bg-slate-200 text-slate-700 text-[10px] font-mono">
            {motorcycles.length} motos
          </span>
        </button>
      </div>

      {/* ============================================================= */}
      {/* ABA 1: AGENDA OPERACIONAL (CALENDÁRIO DIÁRIO E SEMANAL)        */}
      {/* ============================================================= */}
      {activeTab === 'agenda' && (
        <div className="space-y-4">
          {/* Banner de Conflitos Detectados (Se houver) */}
          {scheduleConflicts.length > 0 && (
            <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-amber-950 animate-in fade-in">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-xs uppercase tracking-wider text-amber-900">
                    Atenção: Conflito de Horários Identificado na Agenda
                  </h4>
                  <p className="text-xs text-amber-800 mt-0.5">
                    {scheduleConflicts[0].techName} possui atendimentos simultâneos marcados no horário <strong>{scheduleConflicts[0].timeWindow}</strong> ({scheduleConflicts[0].date}).
                  </p>
                </div>
              </div>

              <button
                onClick={() => setRescheduleModalOrder(scheduleConflicts[0].orders[1])}
                className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-colors shrink-0 shadow-xs"
              >
                Reagendar Conflito
              </button>
            </div>
          )}

          {/* Barra de Filtros da Agenda */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Alternador Diário / Semanal */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  onClick={() => setCalendarView('DIARIO')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    calendarView === 'DIARIO'
                      ? 'bg-white text-cyan-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Visão Diária
                </button>
                <button
                  onClick={() => setCalendarView('SEMANAL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    calendarView === 'SEMANAL'
                      ? 'bg-white text-cyan-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Visão Semanal
                </button>
              </div>

              {/* Seletor de Data Diária */}
              {calendarView === 'DIARIO' && (
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  {['Ontem', 'Hoje', 'Amanhã', 'Sábado'].map(d => (
                    <button
                      key={d}
                      onClick={() => setSelectedDate(d)}
                      className={`px-3 py-1.5 rounded-xl border transition-all ${
                        selectedDate === d
                          ? 'bg-cyan-50 border-cyan-500 text-cyan-800 font-bold shadow-xs'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Filtros em Grade */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 text-xs">
              {/* Técnico */}
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Filtrar por Técnico
                </label>
                <select
                  value={selectedTechId}
                  onChange={e => setSelectedTechId(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="all">Todos os Técnicos</option>
                  {technicians.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              {/* Bairro / Região de São Luís */}
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Região / Bairro
                </label>
                <select
                  value={selectedDistrict}
                  onChange={e => setSelectedDistrict(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="all">Todas as Regiões</option>
                  <option value="Calhau">Zona Litorânea (Calhau)</option>
                  <option value="Ponta d'Areia">Zona Litorânea (Ponta d'Areia)</option>
                  <option value="Jardim Renascença">Zona Central (Renascença)</option>
                  <option value="Cohama">Zona Oeste (Cohama)</option>
                </select>
              </div>

              {/* Tipo de Atendimento */}
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Tipo de Atendimento
                </label>
                <select
                  value={selectedServiceType}
                  onChange={e => setSelectedServiceType(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="all">Todos os Tipos</option>
                  <option value="TROCA_REFIL">Troca de Refil</option>
                  <option value="HIGIENIZACAO_PREVENTIVA">Higienização e Sanitização</option>
                  <option value="INSTALACAO_PURIFICADOR">Instalação de Purificador</option>
                  <option value="MANUTENCAO_PREVENTIVA">Manutenção Preventiva</option>
                  <option value="TESTE_QUALIDADE_AGUA">Teste TDS e Qualidade</option>
                </select>
              </div>

              {/* Status */}
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Status Operacional
                </label>
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="all">Todos os Status</option>
                  <option value="AGENDADA">Agendada</option>
                  <option value="EM_DESLOCAMENTO">Em Deslocamento</option>
                  <option value="EM_ATENDIMENTO">Em Execução</option>
                  <option value="CONCLUIDA">Concluída</option>
                  <option value="CANCELADA">Cancelada</option>
                </select>
              </div>
            </div>
          </div>

          {/* VISUALIZAÇÃO DIÁRIA (TIMELINE DE HORÁRIOS) */}
          {calendarView === 'DIARIO' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan-600" />
                  <h3 className="font-bold text-slate-900 text-sm">
                    Grade de Agendamentos — {selectedDate} ({filteredAgendaOrders.length} atendimentos)
                  </h3>
                </div>
                <span className="text-[11px] text-slate-500">
                  Horário de atendimento: 08:00 às 19:00
                </span>
              </div>

              {filteredAgendaOrders.length === 0 ? (
                <div className="p-12 text-center text-slate-400 space-y-2">
                  <CalendarIcon className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="font-medium text-xs">Nenhum atendimento encontrado para os filtros selecionados.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAgendaOrders.map(order => {
                    const isConflict = scheduleConflicts.some(c => 
                      c.orders.some(o => o.id === order.id)
                    );

                    return (
                      <div 
                        key={order.id}
                        className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                          isConflict 
                            ? 'bg-amber-50/60 border-amber-300 shadow-xs' 
                            : 'bg-white border-slate-200 hover:border-cyan-300 shadow-xs'
                        }`}
                      >
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-cyan-700 text-xs">
                              {order.code}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                              {WORK_ORDER_TYPE_LABELS[order.type]?.label || order.type}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 text-cyan-800">
                              {order.district}
                            </span>
                            {order.priority === 'URGENTE' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                                URGENTE
                              </span>
                            )}
                            {isConflict && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Conflito de Horário
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-slate-900 text-sm truncate">
                            {order.customerName}
                          </h4>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                              <span className="truncate max-w-xs">{order.address}</span>
                            </span>
                            <span className="flex items-center gap-1 font-mono font-semibold text-slate-800">
                              <Clock className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                              {order.scheduledTimeWindow}
                            </span>
                            <span className="flex items-center gap-1 font-medium text-slate-700">
                              <Wrench className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              Técnico: <strong>{order.assignedTechName || 'Não atribuído'}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Ações da Ordem */}
                        <div className="flex items-center gap-2 shrink-0 w-full md:w-auto justify-end">
                          <button
                            onClick={() => setRescheduleModalOrder(order)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-cyan-50 hover:text-cyan-800 text-slate-700 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 border border-slate-200"
                          >
                            <CalendarIcon className="w-3.5 h-3.5" />
                            <span>Reagendar / Técnico</span>
                          </button>

                          <button
                            onClick={() => {
                              setRouteTechId(order.assignedTechId || 'tech-01');
                              setActiveTab('rotas');
                            }}
                            className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 shadow-xs"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            <span>Ver na Rota</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* VISUALIZAÇÃO SEMANAL (SEGUNDA A SÁBADO) */}
          {calendarView === 'SEMANAL' && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-cyan-600" />
                  <span>Distribuição Semanal dos Atendimentos (Segunda a Sábado)</span>
                </h3>
                <span className="text-xs text-slate-500">
                  Total da semana: {filteredAgendaOrders.length} atendimentos
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-3">
                {['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'].map(day => {
                  const dayOrders = filteredAgendaOrders.filter(o => 
                    o.scheduledDate.toLowerCase() === day.toLowerCase() ||
                    (day === 'Quarta' && o.scheduledDate === 'Hoje') ||
                    (day === 'Quinta' && o.scheduledDate === 'Amanhã') ||
                    (day === 'Terça' && o.scheduledDate === 'Ontem')
                  );

                  return (
                    <div key={day} className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/80">
                        <span className="font-bold text-xs text-slate-800">{day}</span>
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-cyan-100 text-cyan-800 font-bold">
                          {dayOrders.length}
                        </span>
                      </div>

                      <div className="space-y-2 max-h-96 overflow-y-auto">
                        {dayOrders.length === 0 ? (
                          <div className="text-[11px] text-slate-400 italic text-center py-4">
                            Sem visitas
                          </div>
                        ) : (
                          dayOrders.map(o => (
                            <div 
                              key={o.id}
                              onClick={() => setRescheduleModalOrder(o)}
                              className="p-2.5 bg-white rounded-lg border border-slate-200 hover:border-cyan-400 hover:shadow-xs transition-all cursor-pointer space-y-1 text-[11px]"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono font-bold text-cyan-700 text-[10px]">{o.code}</span>
                                <span className="text-[9px] font-mono text-slate-500">{o.scheduledTimeWindow.split(' - ')[0]}</span>
                              </div>
                              <div className="font-semibold text-slate-900 line-clamp-1">{o.customerName}</div>
                              <div className="text-[10px] text-slate-500 flex items-center gap-1">
                                <MapPin className="w-2.5 h-2.5 text-cyan-600" />
                                <span>{o.district}</span>
                              </div>
                              <div className="text-[10px] text-slate-600 font-medium truncate">
                                Tech: {o.assignedTechName?.split(' ')[0] || 'Pendente'}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================= */}
      {/* ABA 2: ROTAS INTELIGENTES & SEQUENCIAMENTO NO MAPA            */}
      {/* ============================================================= */}
      {activeTab === 'rotas' && (
        <div className="space-y-4">
          {/* Seletor do Técnico e Ações de Otimização */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
                Rota do Técnico:
              </label>
              <select
                value={routeTechId}
                onChange={e => setRouteTechId(e.target.value)}
                className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-cyan-500/20"
              >
                {technicians.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name} — Moto: {t.vehicle} ({t.currentDistrict})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => autoOptimizeRoute(routeTechId)}
                className="px-3.5 py-2 text-xs font-bold text-cyan-800 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-cyan-600" />
                <span>Otimizar Rota por Região (IA)</span>
              </button>
            </div>
          </div>

          {/* Grid com Mapa e Lista Lateral de Paradas Sequenciadas */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Mapa Interativo de São Luís (8 colunas) */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Navigation className="w-4 h-4 text-cyan-600" />
                  <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Mapa de Visitas Sequenciadas · São Luís–MA
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-cyan-700 bg-cyan-50 px-2.5 py-0.5 rounded-full border border-cyan-200 font-bold">
                  {activeRouteStops.length} Paradas Conectadas
                </span>
              </div>

              {/* Container do Mapa Leaflet */}
              <div className="h-[480px] rounded-xl overflow-hidden border border-slate-200 relative z-0">
                <MapContainer
                  center={centerSaoLuis}
                  zoom={13}
                  scrollWheelZoom={false}
                  className="w-full h-full"
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  {/* Linha da Rota conectando as paradas em sequência */}
                  {polylineCoordinates.length > 1 && (
                    <Polyline
                      positions={polylineCoordinates}
                      pathOptions={{ color: '#0284c7', weight: 4, dashArray: '6, 8', opacity: 0.8 }}
                    />
                  )}

                  {/* Marcadores numerados das paradas */}
                  {activeRouteStops.map((stop, idx) => {
                    const lat = stop.latitude || -2.5028;
                    const lng = stop.longitude || -44.2789;

                    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
                    const wazeUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;

                    return (
                      <Marker
                        key={stop.id}
                        position={[lat, lng]}
                        icon={createNumberedStopIcon(idx + 1, stop.status)}
                      >
                        <Popup className="custom-popup">
                          <div className="p-2 space-y-2 text-xs font-sans">
                            <div className="flex items-center justify-between gap-2 border-b pb-1">
                              <span className="font-bold text-cyan-800">Parada #{idx + 1}</span>
                              <span className="font-mono text-[10px] text-slate-500">{stop.code}</span>
                            </div>

                            <div>
                              <strong className="text-slate-900 block text-xs">{stop.customerName}</strong>
                              <span className="text-slate-600 text-[11px] block">{stop.district} · {stop.address}</span>
                              <span className="text-cyan-700 font-semibold block text-[11px] mt-0.5">
                                Horário: {stop.scheduledTimeWindow}
                              </span>
                            </div>

                            {/* Links de Navegação Externa */}
                            <div className="pt-1.5 flex items-center gap-1.5 border-t">
                              <a
                                href={googleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 py-1 px-2 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-bold text-center flex items-center justify-center gap-1"
                              >
                                <span>Google Maps</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>

                              <a
                                href={wazeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 py-1 px-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded text-[10px] font-bold text-center flex items-center justify-center gap-1"
                              >
                                <span>Waze</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    );
                  })}
                </MapContainer>
              </div>
            </div>

            {/* Lista Sequencial de Paradas com Reordenação Manual (5 colunas) */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Sequência das Visitas de Hoje
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    {activeRouteTech?.name || 'Técnico'}
                  </span>
                </div>

                {/* Resumo da Motocicleta do Técnico */}
                {activeRouteMoto && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-cyan-600/10 text-cyan-700 flex items-center justify-center font-bold">
                        <Car className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-bold text-slate-900">{activeRouteMoto.model}</span>
                        <span className="font-mono text-[10px] text-slate-500 block">Placa: {activeRouteMoto.plate}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-slate-800">{activeRouteMoto.currentKm} km</span>
                      <span className="text-[10px] text-emerald-600 block">{activeRouteMoto.consumptionAvgKmL} km/L</span>
                    </div>
                  </div>
                )}

                {/* Lista de Paradas com Botões de Subir / Descer e Navegação */}
                <div className="space-y-2.5 max-h-[400px] overflow-y-auto pr-1">
                  {activeRouteStops.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-xs">
                      Nenhum atendimento na rota de hoje para este técnico.
                    </div>
                  ) : (
                    activeRouteStops.map((stop, index) => {
                      const lat = stop.latitude || -2.5028;
                      const lng = stop.longitude || -44.2789;
                      const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
                      const wazeUrl = `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;

                      return (
                        <div 
                          key={stop.id}
                          className="p-3 rounded-xl border border-slate-200 bg-white hover:border-cyan-300 shadow-xs space-y-2 text-xs transition-all"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="w-6 h-6 rounded-lg bg-cyan-600 text-white font-extrabold flex items-center justify-center shrink-0 font-mono text-xs">
                                {index + 1}
                              </span>
                              <div className="min-w-0">
                                <h4 className="font-bold text-slate-900 truncate">{stop.customerName}</h4>
                                <p className="text-[11px] text-slate-500 truncate">{stop.district} · {stop.address}</p>
                              </div>
                            </div>

                            {/* Controles de Reordenação Manual */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => handleMoveStop(index, 'UP')}
                                className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                title="Mover para cima"
                              >
                                <ArrowUp className="w-3.5 h-3.5 text-slate-700" />
                              </button>
                              <button
                                type="button"
                                disabled={index === activeRouteStops.length - 1}
                                onClick={() => handleMoveStop(index, 'DOWN')}
                                className="p-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                                title="Mover para baixo"
                              >
                                <ArrowDown className="w-3.5 h-3.5 text-slate-700" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                            <span className="font-mono font-semibold text-cyan-800 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {stop.scheduledTimeWindow}
                            </span>

                            {/* Links de Navegação Externa */}
                            <div className="flex items-center gap-1.5">
                              <a
                                href={googleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-semibold text-[10px] flex items-center gap-1"
                              >
                                <span>Maps</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>

                              <a
                                href={wazeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 hover:bg-cyan-100 font-semibold text-[10px] flex items-center gap-1"
                              >
                                <span>Waze</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Rodapé da Rota: Estimativa de KM e Tempo */}
              <div className="p-3 bg-gradient-to-r from-slate-900 to-[#0e2238] text-white rounded-xl text-xs flex items-center justify-between">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Resumo da Rota</span>
                  <span className="font-bold text-white text-xs">{activeRouteStops.length} atendimentos programados</span>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-cyan-400">~14.5 km percurso</span>
                  <span className="text-[10px] text-emerald-400 block">Economia de ~25 min</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* ABA 3: GESTÃO DE FROTA & MOTOCICLETAS DOCTOR ÁGUA             */}
      {/* ============================================================= */}
      {activeTab === 'frota' && (
        <div className="space-y-5">
          {/* Top Bar da Frota */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Motocicletas Operacionais da Doctor Água
              </h3>
              <p className="text-xs text-slate-500">
                Cadastro, controle de odômetro, abastecimentos e manutenções preventivas (troca de óleo periódica)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsFuelModalOpen(true)}
                className="px-3.5 py-2 text-xs font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Fuel className="w-3.5 h-3.5 text-amber-600" />
                <span>+ Abastecimento</span>
              </button>

              <button
                onClick={() => setIsMaintenanceModalOpen(true)}
                className="px-3.5 py-2 text-xs font-bold text-cyan-900 bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Wrench className="w-3.5 h-3.5 text-cyan-600" />
                <span>+ Manutenção / Óleo</span>
              </button>

              <button
                onClick={() => {
                  setMotoToEdit(null);
                  setIsNewMotoModalOpen(true);
                }}
                className="px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-xl shadow-xs transition-all flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Nova Moto</span>
              </button>
            </div>
          </div>

          {/* Cards das Motocicletas */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {motorcycles.map(moto => {
              const kmRemainingOil = moto.nextOilChangeKm - moto.currentKm;
              const isOilOverdue = kmRemainingOil <= 0;
              const isOilWarning = kmRemainingOil > 0 && kmRemainingOil <= 250;

              return (
                <div 
                  key={moto.id}
                  className={`bg-white rounded-2xl border p-4 shadow-xs transition-all flex flex-col justify-between space-y-3 ${
                    isOilOverdue 
                      ? 'border-rose-300 ring-2 ring-rose-200' 
                      : isOilWarning 
                      ? 'border-amber-300' 
                      : 'border-slate-200/90'
                  }`}
                >
                  <div className="space-y-2.5">
                    {/* Header da Moto com Placa */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        {/* Placa Mercosul Estilizada */}
                        <div className="inline-flex flex-col border border-slate-800 rounded-md overflow-hidden shadow-xs">
                          <div className="bg-blue-700 text-white text-[8px] font-bold px-1.5 py-0.2 tracking-wider flex items-center justify-between gap-1">
                            <span>BRASIL</span>
                            <span>🇧🇷</span>
                          </div>
                          <div className="bg-white text-slate-900 font-mono font-black text-xs px-2 py-0.5 tracking-wider">
                            {moto.plate}
                          </div>
                        </div>

                        <h4 className="font-bold text-slate-900 text-sm mt-1.5">{moto.model}</h4>
                        <span className="text-[10px] text-slate-500 font-mono">Ano {moto.year}</span>
                      </div>

                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        moto.status === 'EM_ROTA' 
                          ? 'bg-blue-100 text-blue-800' 
                          : moto.status === 'REVISAO_PENDENTE'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {moto.status.replace('_', ' ')}
                      </span>
                    </div>

                    {/* Técnico Vinculado */}
                    <div className="p-2 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Condutor Responsável</span>
                      <span className="font-semibold text-slate-800">
                        {moto.assignedTechnicianName || 'Veículo Reserva na Matriz'}
                      </span>
                    </div>

                    {/* Odômetro e Consumo */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Odômetro</span>
                        <span className="font-mono font-bold text-slate-900 text-xs">{moto.currentKm} km</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Média Consumo</span>
                        <span className="font-mono font-bold text-emerald-700 text-xs">{moto.consumptionAvgKmL} km/L</span>
                      </div>
                    </div>

                    {/* Alerta de Troca de Óleo Periódica (a cada 1.000 km) */}
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-700">Troca de Óleo:</span>
                        <span className={`font-mono font-bold ${
                          isOilOverdue ? 'text-rose-600' : isOilWarning ? 'text-amber-600' : 'text-emerald-600'
                        }`}>
                          {isOilOverdue ? `Vencida há ${Math.abs(kmRemainingOil)} km!` : `Restam ${kmRemainingOil} km`}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full transition-all ${
                            isOilOverdue ? 'bg-rose-600' : isOilWarning ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(10, ((moto.currentKm - moto.lastOilChangeKm) / 1000) * 100))}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Ações Rápidas por Moto */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 text-xs">
                    <button
                      onClick={() => {
                        setMotoToEdit(moto);
                        setIsNewMotoModalOpen(true);
                      }}
                      className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors font-medium text-[11px]"
                    >
                      Editar
                    </button>

                    <button
                      onClick={() => {
                        setSelectedMotoForActions(moto.id);
                        setIsMaintenanceModalOpen(true);
                      }}
                      className="px-2.5 py-1 text-cyan-700 bg-cyan-50 hover:bg-cyan-100 rounded-lg transition-colors font-semibold text-[11px]"
                    >
                      Trocar Óleo
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tabelas de Histórico: Abastecimentos e Manutenções */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            {/* Tabela de Abastecimentos */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Fuel className="w-4 h-4 text-amber-600" />
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Histórico de Abastecimentos
                  </h4>
                </div>
                <span className="text-[11px] font-mono text-slate-500">{fuelLogs.length} registros</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="py-2 px-3">Data</th>
                      <th className="py-2 px-3">Moto</th>
                      <th className="py-2 px-3">Litros</th>
                      <th className="py-2 px-3">KM</th>
                      <th className="py-2 px-3 text-right">Valor Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {fuelLogs.map(log => (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2 px-3 text-slate-700 font-sans">{log.date}</td>
                        <td className="py-2 px-3 font-bold text-slate-900">{log.motorcyclePlate}</td>
                        <td className="py-2 px-3 text-slate-700">{log.liters.toFixed(1)} L</td>
                        <td className="py-2 px-3 text-slate-500">{log.odometerKm} km</td>
                        <td className="py-2 px-3 text-right font-bold text-emerald-700">R$ {log.totalAmount.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tabela de Manutenções e Revisões */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-cyan-600" />
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                    Manutenções & Revisões
                  </h4>
                </div>
                <span className="text-[11px] font-mono text-slate-500">{maintenanceLogs.length} registros</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-100">
                    <tr>
                      <th className="py-2 px-3">Data</th>
                      <th className="py-2 px-3">Moto</th>
                      <th className="py-2 px-3">Serviço</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3 text-right">Custo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px]">
                    {maintenanceLogs.map(maint => (
                      <tr key={maint.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2 px-3 text-slate-600 font-mono">{maint.date}</td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-900">{maint.motorcyclePlate}</td>
                        <td className="py-2 px-3 text-slate-800">
                          <span className="font-semibold block">{maint.type.replace('_', ' ')}</span>
                          <span className="text-[10px] text-slate-400 truncate max-w-[150px] block">{maint.workshop}</span>
                        </td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            maint.isCompleted 
                              ? 'bg-emerald-100 text-emerald-800' 
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {maint.isCompleted ? 'Concluída' : 'Agendada'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                          R$ {maint.cost.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAIS GLOBAIS DO MÓDULO                                       */}
      {/* ============================================================= */}
      <RescheduleOrderModal
        order={rescheduleModalOrder}
        isOpen={!!rescheduleModalOrder}
        onClose={() => setRescheduleModalOrder(null)}
      />

      <NewMotorcycleModal
        isOpen={isNewMotoModalOpen}
        onClose={() => {
          setIsNewMotoModalOpen(false);
          setMotoToEdit(null);
        }}
        motoToEdit={motoToEdit}
      />

      <NewFuelingModal
        isOpen={isFuelModalOpen}
        onClose={() => setIsFuelModalOpen(false)}
        defaultMotoId={selectedMotoForActions}
      />

      <NewMaintenanceModal
        isOpen={isMaintenanceModalOpen}
        onClose={() => setIsMaintenanceModalOpen(false)}
        defaultMotoId={selectedMotoForActions}
      />
    </div>
  );
};
