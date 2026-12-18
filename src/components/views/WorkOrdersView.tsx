import React, { useState, useRef, useEffect } from 'react';
import { 
  ClipboardList, 
  Plus, 
  MapPin, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Wrench, 
  FileText, 
  Search,
  Filter,
  DollarSign,
  Droplet,
  Smartphone,
  Eye,
  CheckSquare,
  Square,
  Package,
  Camera,
  PenTool,
  History,
  Star,
  Printer,
  X,
  Trash2,
  Upload,
  ArrowRight,
  ShieldCheck,
  Building,
  UserCheck,
  Layers,
  ChevronRight,
  Download,
  FileDown
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_CONFERENCE_CONFIG,
  evaluateWorkOrderEvidence,
} from '../../services/workOrderAuditService';
import BrandLogo from '../BrandLogo';
import logoColorida from '../../assets/brand/logo-doctor-agua-colorida.png';
import {
  downloadTechnicalReportPdf,
  printTechnicalReport,
} from '../../utils/technicalReportPdf';
import { 
  WorkOrderStatus, 
  WorkOrderType, 
  WorkOrderPriority, 
  WorkOrder, 
  WorkOrderChecklistItem,
  WorkOrderPhoto,
  WorkOrderMaterialItem,
  WorkOrderSatisfactionSurvey
} from '../../types';
import { 
  WORK_ORDER_TYPE_LABELS, 
  WORK_ORDER_STATUS_LABELS, 
  calculateTdsReductionPercent,
  getDefaultChecklistForType
} from '../../utils/workOrderUtils';

export const WorkOrdersView: React.FC = () => {
  const { 
    workOrders, 
    updateWorkOrderStatus, 
    completeWorkOrderWithFullData,
    toggleChecklistItem,
    addMaterialToOrder,
    removeMaterialFromOrder,
    addPhotoToOrder,
    removePhotoFromOrder,
    deleteWorkOrder,
    setIsNewOrderModalOpen,
    searchQuery,
    setTechnicianMode,
    currentUser,
    hasPermission,
    technicians,
    stock,
    customers,
    purifiers,
    reviewWorkOrderConferenceAction,
    showToast
  } = useApp();

  // Filtros
  const [statusFilter, setStatusFilter] = useState<'ALL' | WorkOrderStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | WorkOrderPriority>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | WorkOrderType>('ALL');
  const [techFilter, setTechFilter] = useState<string>('ALL');
  const [localSearch, setLocalSearch] = useState('');
  const [onlyForConference, setOnlyForConference] = useState(false);
  const [maxConferenceDistance, setMaxConferenceDistance] = useState<number>(DEFAULT_CONFERENCE_CONFIG.maxCheckInDistanceMeters);
  const [conferenceNotesInput, setConferenceNotesInput] = useState('');

  // OS selecionada para visualização/edição
  const [activeOrder, setActiveOrder] = useState<WorkOrder | null>(null);
  const [activeTab, setActiveTab] = useState<
    'chamado' | 'checklist' | 'laudo' | 'materiais' | 'fotos' | 'assinatura' | 'conferencia' | 'historico' | 'satisfacao'
  >('chamado');

  // Modal de Impressão / PDF
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // Estados locais para edição na OS ativa
  const [waterPressure, setWaterPressure] = useState<number>(2.5);
  const [tdsInput, setTdsInput] = useState<number>(195);
  const [tdsOutput, setTdsOutput] = useState<number>(18);
  const [leakPassed, setLeakPassed] = useState<boolean>(true);
  const [sanitizationDone, setSanitizationDone] = useState<boolean>(true);
  const [completionNotes, setCompletionNotes] = useState<string>('');
  const [signerName, setSignerName] = useState<string>('');

  // Material picker local na OS ativa
  const [selectedStockId, setSelectedStockId] = useState<string>('');
  const [materialQuantity, setMaterialQuantity] = useState<number>(1);

  // Upload simulado de foto
  const [photoType, setPhotoType] = useState<'ANTES' | 'DEPOIS' | 'COMPROVANTE' | 'OUTRO'>('ANTES');
  const [photoCaption, setPhotoCaption] = useState<string>('');

  // Pesquisa de Satisfação local
  const [npsScore, setNpsScore] = useState<number>(10);
  const [starRating, setStarRating] = useState<number>(5);
  const [surveyComment, setSurveyComment] = useState<string>('');

  // Canvas para assinatura digital
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [signatureSaved, setSignatureSaved] = useState<string | null>(null);

  // Sincronizar estado local quando a OS ativa mudar
  useEffect(() => {
    if (activeOrder) {
      setWaterPressure(activeOrder.waterPressureBar ?? 2.4);
      setTdsInput(activeOrder.tdsPpmInput ?? 190);
      setTdsOutput(activeOrder.tdsPpmOutput ?? 18);
      setLeakPassed(activeOrder.leakCheckPassed ?? true);
      setSanitizationDone(activeOrder.sanitizationDone ?? true);
      setCompletionNotes(activeOrder.completionNotes ?? '');
      setSignerName(activeOrder.clientSignerName ?? activeOrder.customerName);
      setSignatureSaved(activeOrder.clientSignature ?? null);
      if (activeOrder.satisfactionSurvey) {
        setNpsScore(activeOrder.satisfactionSurvey.npsScore);
        setStarRating(activeOrder.satisfactionSurvey.rating || activeOrder.satisfactionSurvey.ratingStars || 5);
        setSurveyComment(activeOrder.satisfactionSurvey.comment || activeOrder.satisfactionSurvey.feedbackComment || '');
      }
    }
  }, [activeOrder?.id]);

  // Manter activeOrder sincronizado com o store do AppContext
  useEffect(() => {
    if (activeOrder) {
      const updated = workOrders.find(w => w.id === activeOrder.id);
      if (updated) {
        setActiveOrder(updated);
      }
    }
  }, [workOrders]);

  const isTechnician = currentUser?.role === 'TECNICO';

  // Filtragem completa
  const filteredOrders = workOrders.filter(order => {
    if (isTechnician) {
      const isMyOrder = order.assignedTechId === currentUser?.technicianId ||
                        (order.assignedTechName && order.assignedTechName.toLowerCase().includes('carlos'));
      if (!isMyOrder) return false;
    }

    if (currentUser?.role === 'CLIENTE') {
      const isMyCustomerOrder = (currentUser.customerId && order.customerId === currentUser.customerId) ||
                                (currentUser.name && order.customerName.toLowerCase().includes(currentUser.name.toLowerCase().split(' ')[0]));
      if (!isMyCustomerOrder) return false;
    }

    const query = (localSearch || searchQuery).toLowerCase();
    const matchesSearch = 
      order.code.toLowerCase().includes(query) ||
      order.customerName.toLowerCase().includes(query) ||
      order.district.toLowerCase().includes(query) ||
      (order.assignedTechName && order.assignedTechName.toLowerCase().includes(query)) ||
      (order.purifierInfo && order.purifierInfo.toLowerCase().includes(query));

    const matchesStatus = statusFilter === 'ALL' || order.status === statusFilter;
    const matchesPriority = priorityFilter === 'ALL' || order.priority === priorityFilter;
    const matchesType = typeFilter === 'ALL' || order.type === typeFilter;
    const matchesTech = techFilter === 'ALL' || order.assignedTechId === techFilter;
    const matchesConference =
      !onlyForConference ||
      (order.status === 'CONCLUIDA' &&
        (!order.conferenceStatus || order.conferenceStatus === 'PENDENTE_CONFERENCIA' || order.conferenceStatus === 'CONTESTADA'));

    return matchesSearch && matchesStatus && matchesPriority && matchesType && matchesTech && matchesConference;
  });

  // Métricas rápidas de contagem
  const totalCount = workOrders.length;
  const countAberta = workOrders.filter(w => w.status === 'ABERTA').length;
  const countAgendada = workOrders.filter(w => w.status === 'AGENDADA').length;
  const countDeslocamento = workOrders.filter(w => w.status === 'EM_DESLOCAMENTO').length;
  const countExecucao = workOrders.filter(w => w.status === 'EM_EXECUCAO' || w.status === 'EM_ATENDIMENTO').length;
  const countConcluida = workOrders.filter(w => w.status === 'CONCLUIDA').length;

  // Lógica do Canvas de Assinatura
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#004E68';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = 'touches' in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = 'touches' in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureSaved(null);
  };

  const saveCanvasSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas || !activeOrder) return;
    const dataUrl = canvas.toDataURL('image/png');
    setSignatureSaved(dataUrl);
    completeWorkOrderWithFullData(activeOrder.id, {
      signature: dataUrl,
      signerName: signerName || activeOrder.customerName,
    });
  };

  // Upload simulado de foto para demonstração
  const handleSimulatePhotoUpload = () => {
    if (!activeOrder) return;
    const samplePhotos = {
      ANTES: 'https://images.unsplash.com/photo-1585687174574-09249e327318?auto=format&fit=crop&w=400&q=80',
      DEPOIS: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?auto=format&fit=crop&w=400&q=80',
      COMPROVANTE: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?auto=format&fit=crop&w=400&q=80',
      OUTRO: 'https://images.unsplash.com/photo-1584727638096-042c45049ebe?auto=format&fit=crop&w=400&q=80'
    };

    addPhotoToOrder(activeOrder.id, {
      url: samplePhotos[photoType],
      type: photoType,
      caption: photoCaption || `Registro técnico fotográfico (${photoType}) realizado em campo em São Luís.`,
    });

    setPhotoCaption('');
  };

  // Adicionar peça do estoque à OS
  const handleAddMaterialToActiveOrder = () => {
    if (!activeOrder || !selectedStockId) return;
    const stockItem = stock.find(s => s.id === selectedStockId);
    if (!stockItem) return;

    addMaterialToOrder(activeOrder.id, {
      stockItemId: stockItem.id,
      name: stockItem.name,
      partCode: stockItem.sku,
      quantity: materialQuantity,
      unitPrice: stockItem.salePrice,
    });

    setSelectedStockId('');
    setMaterialQuantity(1);
  };

  // Concluir formalmente a OS com todos os dados
  const handleFinalizeWorkOrder = () => {
    if (!activeOrder) return;

    completeWorkOrderWithFullData(activeOrder.id, {
      waterPressureBar: Number(waterPressure),
      tdsPpmInput: Number(tdsInput),
      tdsPpmOutput: Number(tdsOutput),
      leakCheckPassed: leakPassed,
      sanitizationDone: sanitizationDone,
      signature: signatureSaved || undefined,
      signerName: signerName || activeOrder.customerName,
      completionNotes: completionNotes || 'Atendimento técnico concluído com satisfação do cliente.',
      satisfactionSurvey: {
        npsScore: Number(npsScore),
        rating: Number(starRating),
        ratingStars: Number(starRating),
        comment: surveyComment,
        feedbackComment: surveyComment,
        answeredAt: new Date().toISOString(),
        collectedAt: new Date().toISOString(),
      }
    });
  };

  // Checklist da OS ativa
  const currentChecklist: WorkOrderChecklistItem[] = 
    activeOrder?.checklist && activeOrder.checklist.length > 0
      ? activeOrder.checklist
      : activeOrder ? getDefaultChecklistForType(activeOrder.type) : [];

  const completedChecklistCount = currentChecklist.filter(c => c.checked).length;
  const checklistProgressPercent = currentChecklist.length > 0 
    ? Math.round((completedChecklistCount / currentChecklist.length) * 100) 
    : 0;

  const tdsReduction = calculateTdsReductionPercent(Number(tdsInput) || 0, Number(tdsOutput) || 0);

  return (
    <div className="space-y-6">
      {/* Top Banner do Módulo */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-cyan-700 font-semibold uppercase tracking-wider">
            <ClipboardList className="w-4 h-4 text-cyan-600" />
            Operação de Campo Doctor Água 360 · São Luís–MA
          </div>
          <h1 className="da-title-main mt-1">
            Gestão de Ordens de Serviço (OS)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl mt-0.5">
            Central de despacho, checklists configuráveis, laudos técnicos de pureza (TDS), baixa automática de estoque e assinatura digital do cliente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setTechnicianMode(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors flex items-center gap-2"
          >
            <Smartphone className="w-3.5 h-3.5 text-slate-500" />
            <span>Visão Mobile do Técnico</span>
          </button>

          <button
            type="button"
            onClick={() => setOnlyForConference((p) => !p)}
            className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-all flex items-center gap-1.5 ${
              onlyForConference
                ? 'bg-amber-500 text-white border-amber-600'
                : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              OS para Conferir ({workOrders.filter((w) => w.status === 'CONCLUIDA' && (!w.conferenceStatus || w.conferenceStatus === 'PENDENTE_CONFERENCIA')).length})
            </span>
          </button>

          {hasPermission('ordens_servico', 'canCreate') && (
            <button
              onClick={() => setIsNewOrderModalOpen(true)}
              className="px-4 py-2 text-xs font-bold text-white bg-[#006282] hover:bg-[#004E68] rounded-xl shadow-xs transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Abrir Nova OS</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerta de Perfil Técnico */}
      {isTechnician && (
        <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-xl flex items-center gap-3 text-xs text-sky-900 shadow-xs">
          <Wrench className="w-4 h-4 text-sky-600 shrink-0" />
          <span>
            <strong>Modo Técnico Restrito:</strong> Você está conectado como <strong>{currentUser.name}</strong> e visualiza somente as ordens de serviço atribuídas à sua jornada diária.
          </span>
        </div>
      )}

      {/* Indicadores / Mini Cards de Status */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div 
          onClick={() => setStatusFilter('ALL')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'ALL' ? 'bg-cyan-50/80 border-cyan-300 ring-2 ring-cyan-500/20' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="text-[11px] font-semibold text-slate-500">Todas as OS</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalCount}</div>
        </div>

        <div 
          onClick={() => setStatusFilter('AGENDADA')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'AGENDADA' ? 'bg-amber-50/80 border-amber-300 ring-2 ring-amber-500/20' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="text-[11px] font-semibold text-amber-700">Agendadas</div>
          <div className="text-xl font-bold text-amber-900 mt-1">{countAgendada}</div>
        </div>

        <div 
          onClick={() => setStatusFilter('EM_DESLOCAMENTO')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'EM_DESLOCAMENTO' ? 'bg-blue-50/80 border-blue-300 ring-2 ring-blue-500/20' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="text-[11px] font-semibold text-blue-700">Em Rota</div>
          <div className="text-xl font-bold text-blue-900 mt-1">{countDeslocamento}</div>
        </div>

        <div 
          onClick={() => setStatusFilter('EM_EXECUCAO')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'EM_EXECUCAO' ? 'bg-purple-50/80 border-purple-300 ring-2 ring-purple-500/20' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="text-[11px] font-semibold text-purple-700">Em Execução</div>
          <div className="text-xl font-bold text-purple-900 mt-1">{countExecucao}</div>
        </div>

        <div 
          onClick={() => setStatusFilter('CONCLUIDA')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
            statusFilter === 'CONCLUIDA' ? 'bg-emerald-50/80 border-emerald-300 ring-2 ring-emerald-500/20' : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <div className="text-[11px] font-semibold text-emerald-700">Concluídas</div>
          <div className="text-xl font-bold text-emerald-900 mt-1">{countConcluida}</div>
        </div>
      </div>

      {/* Barra de Filtros e Pesquisa Avançada */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          {/* Campo de Busca */}
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar por código (OS-2026-...), cliente, bairro ou técnico..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {/* Filtro por Tipo */}
          <div className="sm:col-span-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="ALL">Todos os Tipos de Serviço</option>
              <option value="INSTALACAO_PURIFICADOR">Instalação de Purificador</option>
              <option value="TROCA_REFIL">Troca de Filtros / Refis</option>
              <option value="MANUTENCAO_PREVENTIVA">Manutenção Preventiva</option>
              <option value="MANUTENCAO_CORRETIVA">Manutenção Corretiva</option>
              <option value="VISITA_TECNICA">Visita Técnica</option>
              <option value="RETIRADA_EQUIPAMENTO">Retirada de Equipamento</option>
            </select>
          </div>

          {/* Filtro por Prioridade */}
          <div className="sm:col-span-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as any)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="ALL">Prioridade: Todas</option>
              <option value="URGENTE">Urgente</option>
              <option value="ALTA">Alta</option>
              <option value="NORMAL">Normal</option>
              <option value="BAIXA">Baixa</option>
            </select>
          </div>

          {/* Filtro por Técnico */}
          <div className="sm:col-span-2">
            <select
              value={techFilter}
              onChange={(e) => setTechFilter(e.target.value)}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            >
              <option value="ALL">Técnico: Todos</option>
              {technicians.map(t => (
                <option key={t.id} value={t.id}>{t.name.split(' ')[0]}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Status Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 text-xs">
          {(['ALL', 'ABERTA', 'AGENDADA', 'EM_DESLOCAMENTO', 'EM_EXECUCAO', 'PAUSADA', 'CONCLUIDA', 'CANCELADA'] as const).map(st => {
            const label = st === 'ALL' ? 'Todas' : WORK_ORDER_STATUS_LABELS[st]?.label || st;
            const isSelected = statusFilter === st;
            return (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  isSelected
                    ? 'bg-slate-900 text-white font-semibold shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista / Tabela Principal de Ordens de Serviço */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4">Código / Tipo</th>
                <th className="py-3 px-4">Cliente & Local</th>
                <th className="py-3 px-4">Equipamento</th>
                <th className="py-3 px-4">Técnico & Horário</th>
                <th className="py-3 px-4">Status & Prioridade</th>
                <th className="py-3 px-4">Diagnóstico TDS</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <ClipboardList className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                    <p className="text-sm font-medium text-slate-600">Nenhuma ordem de serviço encontrada.</p>
                    <p className="text-xs text-slate-400 mt-0.5">Tente ajustar os filtros ou abra um novo chamado.</p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map(order => {
                  const typeMeta = WORK_ORDER_TYPE_LABELS[order.type] || {
                    label: order.type,
                    badgeColor: 'bg-slate-100 text-slate-700',
                    shortCode: 'OS'
                  };

                  const statusMeta = WORK_ORDER_STATUS_LABELS[order.status] || {
                    label: order.status,
                    badgeStyle: 'bg-slate-100 text-slate-700 border-slate-200',
                    dotColor: 'bg-slate-400'
                  };

                  return (
                    <tr 
                      key={order.id} 
                      className="hover:bg-cyan-50/30 transition-colors cursor-pointer group"
                      onClick={() => {
                        setActiveOrder(order);
                        setActiveTab('chamado');
                      }}
                    >
                      {/* Código e Tipo */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 da-tabular font-bold text-slate-900 group-hover:text-cyan-700">
                          <span>{order.code}</span>
                        </div>
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold mt-1 ${typeMeta.badgeColor}`}>
                          {typeMeta.label}
                        </span>
                      </td>

                      {/* Cliente e Endereço */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{order.customerName}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 text-cyan-600 shrink-0" />
                          <span className="truncate max-w-[200px]">{order.district} · {order.address}</span>
                        </div>
                      </td>

                      {/* Purificador */}
                      <td className="py-3.5 px-4">
                        {order.purifierInfo ? (
                          <div>
                            <div className="font-medium text-slate-800">{order.purifierInfo}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5">Refil homologado</div>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic text-[11px]">Nova instalação / Não vinculado</span>
                        )}
                      </td>

                      {/* Técnico e Horário */}
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 flex items-center gap-1.5">
                          <Wrench className="w-3 h-3 text-slate-400" />
                          <span>{order.assignedTechName || 'Pendente'}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 da-tabular">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{order.scheduledTimeWindow} ({order.scheduledDate})</span>
                        </div>
                      </td>

                      {/* Status e Prioridade */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col gap-1 items-start">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusMeta.badgeStyle}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotColor}`} />
                            {statusMeta.label}
                          </span>

                          {order.priority === 'URGENTE' && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                              URGENTE
                            </span>
                          )}
                          {order.priority === 'ALTA' && (
                            <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                              ALTA
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Diagnóstico TDS */}
                      <td className="py-3.5 px-4">
                        {order.tdsPpmInput && order.tdsPpmOutput ? (
                          <div>
                            <div className="text-[11px] text-slate-700">
                              {order.tdsPpmInput} ➔ <strong className="text-emerald-600">{order.tdsPpmOutput} ppm</strong>
                            </div>
                            <div className="text-[10px] text-emerald-700 font-semibold">
                              {calculateTdsReductionPercent(order.tdsPpmInput, order.tdsPpmOutput).reductionPercent}% retenção pura
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic">Aguardando laudo</span>
                        )}
                      </td>

                      {/* Ação */}
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveOrder(order);
                            setActiveTab('chamado');
                          }}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-cyan-50 hover:text-cyan-700 text-slate-700 font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ficha / Laudo</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DRAWER / MODAL COMPLETO DE EXECUÇÃO DA OS */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-4xl w-full shadow-2xl border border-slate-200 flex flex-col max-h-[92vh] my-4 overflow-hidden">
            
            {/* Header do Drawer */}
            <div className="bg-gradient-to-r from-slate-900 via-[#0a1f33] to-[#04334a] text-white p-4 sm:p-5 shrink-0 flex items-center justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="da-tabular font-bold text-cyan-400 text-base">{activeOrder.code}</span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-cyan-200 text-xs font-semibold">
                    {WORK_ORDER_TYPE_LABELS[activeOrder.type]?.label || activeOrder.type}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-xs font-semibold">
                    {activeOrder.priority}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-white tracking-tight">
                  {activeOrder.customerName}
                </h2>
                <div className="flex items-center gap-3 text-xs text-slate-300">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    {activeOrder.district} · {activeOrder.address}
                  </span>
                  <span>·</span>
                  <span className="flex items-center gap-1">
                    <Wrench className="w-3.5 h-3.5 text-cyan-400" />
                    Técnico: {activeOrder.assignedTechName}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPrintModalOpen(true)}
                  className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Imprimir Laudo Técnico da Água"
                >
                  <Printer className="w-4 h-4 text-cyan-300" />
                  <span className="hidden sm:inline">Imprimir Laudo</span>
                </button>
                <button
                  onClick={() => setActiveOrder(null)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Abas de Navegação Técnica */}
            <div className="flex items-center gap-1 p-2 bg-slate-100 border-b border-slate-200 overflow-x-auto text-xs shrink-0">
              <button
                onClick={() => setActiveTab('chamado')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'chamado' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>Chamado & Dados</span>
              </button>

              <button
                onClick={() => setActiveTab('checklist')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'checklist' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Checklist ({completedChecklistCount}/{currentChecklist.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('laudo')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'laudo' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Droplet className="w-3.5 h-3.5" />
                <span>Laudo Água & TDS</span>
              </button>

              <button
                onClick={() => setActiveTab('materiais')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'materiais' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Package className="w-3.5 h-3.5" />
                <span>Materiais & Estoque ({(activeOrder.materialsUsed || []).length})</span>
              </button>

              <button
                onClick={() => setActiveTab('fotos')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'fotos' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Fotos ({(activeOrder.photos || []).length})</span>
              </button>

              <button
                onClick={() => setActiveTab('assinatura')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'assinatura' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Assinatura Digital</span>
              </button>

              <button
                onClick={() => setActiveTab('conferencia')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'conferencia' ? 'bg-[#006282] text-white shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Conferência</span>
              </button>

              <button
                onClick={() => setActiveTab('historico')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'historico' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>Histórico / Auditoria</span>
              </button>

              <button
                onClick={() => setActiveTab('satisfacao')}
                className={`px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  activeTab === 'satisfacao' ? 'bg-white text-cyan-700 shadow-xs font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Star className="w-3.5 h-3.5" />
                <span>NPS & Pesquisa</span>
              </button>
            </div>

            {/* Conteúdo da Aba Ativa */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
              
              {/* ABA 1: CHAMADO & DADOS GERAIS */}
              {activeTab === 'chamado' && (
                <div className="space-y-4">
                  {/* Mudança Rápida de Status */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 uppercase">Ciclo Operacional</span>
                      <div className="font-semibold text-slate-800 text-sm">
                        Status Atual: <strong className="text-cyan-700">{activeOrder.status}</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="font-medium text-slate-600">Alterar Status:</label>
                      <select
                        value={activeOrder.status}
                        onChange={(e) => updateWorkOrderStatus(activeOrder.id, e.target.value as WorkOrderStatus)}
                        className="p-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:ring-2 focus:ring-cyan-500 cursor-pointer"
                      >
                        <option value="ABERTA">Aberta</option>
                        <option value="AGENDADA">Agendada</option>
                        <option value="EM_DESLOCAMENTO">Em Deslocamento</option>
                        <option value="EM_EXECUCAO">Em Execução</option>
                        <option value="PAUSADA">Pausada</option>
                        <option value="CONCLUIDA">Concluída</option>
                        <option value="CANCELADA">Cancelada</option>
                      </select>
                    </div>
                  </div>

                  {/* Informações em Grade */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                      <span className="text-slate-400 text-[10px] font-semibold uppercase">Tipo de Atendimento</span>
                      <div className="font-bold text-slate-800 text-xs">
                        {WORK_ORDER_TYPE_LABELS[activeOrder.type]?.label || activeOrder.type}
                      </div>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                      <span className="text-slate-400 text-[10px] font-semibold uppercase">Técnico Designado</span>
                      <div className="font-bold text-slate-800 text-xs">
                        {activeOrder.assignedTechName || 'Não atribuído'}
                      </div>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                      <span className="text-slate-400 text-[10px] font-semibold uppercase">Data e Janela</span>
                      <div className="font-bold text-slate-800 text-xs">
                        {activeOrder.scheduledDate} · {activeOrder.scheduledTimeWindow}
                      </div>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1">
                      <span className="text-slate-400 text-[10px] font-semibold uppercase">Valor Total</span>
                      <div className="font-bold text-emerald-700 text-sm da-tabular">
                        R$ {activeOrder.totalAmount.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  {/* Detalhes do Purificador */}
                  <div className="p-4 bg-cyan-50/40 border border-cyan-200/70 rounded-xl space-y-2">
                    <h4 className="font-bold text-cyan-900 text-xs flex items-center gap-1.5">
                      <Droplet className="w-4 h-4 text-cyan-600" />
                      Purificador Vinculado ao Chamado
                    </h4>
                    {activeOrder.purifierInfo ? (
                      <div className="text-xs text-slate-700 leading-relaxed">
                        Equipamento: <strong>{activeOrder.purifierInfo}</strong>
                        {activeOrder.purifierId && (
                          <div className="text-[11px] text-slate-500 mt-1">
                            ID do Purificador: {activeOrder.purifierId} · Vínculo ativo na base de dados Doctor Água.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-slate-500 italic">
                        Nenhum purificador vinculado previamente. Chamado aberto para instalação inicial ou visita de orçamento.
                      </div>
                    )}
                  </div>

                  {/* Descrição e Orientações */}
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">Instruções de Despacho / Relato do Cliente:</label>
                    <p className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 leading-relaxed">
                      {activeOrder.description}
                    </p>
                  </div>
                </div>
              )}

              {/* ABA 2: CHECKLIST TÉCNICO INTERATIVO */}
              {activeTab === 'checklist' && (
                <div className="space-y-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-xs">
                        Progresso do Checklist: {completedChecklistCount} de {currentChecklist.length} itens verificados
                      </span>
                      <span className="da-tabular font-bold text-cyan-700 text-xs">
                        {checklistProgressPercent}%
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                      <div 
                        className="bg-gradient-to-r from-cyan-500 to-teal-500 h-full transition-all duration-300"
                        style={{ width: `${checklistProgressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    {currentChecklist.map((item) => (
                      <div 
                        key={item.id}
                        onClick={() => toggleChecklistItem(activeOrder.id, item.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          item.checked 
                            ? 'bg-emerald-50/60 border-emerald-300 text-slate-900' 
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <button type="button" className="shrink-0 text-cyan-600">
                            {item.checked ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <Square className="w-5 h-5 text-slate-300" />
                            )}
                          </button>
                          <span className={`text-xs font-medium ${item.checked ? 'line-through text-slate-500' : ''}`}>
                            {item.label || item.title}
                          </span>
                        </div>

                        {item.checked && (
                          <div className="text-[10px] text-emerald-700 da-tabular shrink-0">
                            ✓ {item.checkedBy || 'Técnico'} {item.checkedAt ? `(${new Date(item.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ABA 3: LAUDO DE ÁGUA & DIAGNÓSTICO TDS */}
              {activeTab === 'laudo' && (
                <div className="space-y-4">
                  <div className="p-4 bg-[#E6F4F8] border border-[#B3DCE8] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h4 className="font-bold text-[#003B4F] text-xs flex items-center gap-1.5">
                        <Droplet className="w-4 h-4 text-[#006282]" />
                        Certificação Hidráulica e Pureza da Água (TDS)
                      </h4>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        Medições efetuadas no ponto de água com condutivímetro digital calibrado.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPrintModalOpen(true)}
                      className="px-3.5 py-2 bg-[#006282] hover:bg-[#004E68] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Visualizar / Imprimir / PDF</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
                      <label className="font-bold text-slate-700 block text-[11px]">
                        Pressão Hidráulica (bar)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={waterPressure}
                        onChange={(e) => setWaterPressure(parseFloat(e.target.value) || 0)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg da-tabular font-bold text-slate-800 text-sm"
                      />
                      <span className="text-[10px] text-slate-400 block">Faixa recomendada: 1.5 a 3.5 bar</span>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
                      <label className="font-bold text-slate-700 block text-[11px]">
                        TDS Entrada (Água da Rede)
                      </label>
                      <input
                        type="number"
                        value={tdsInput}
                        onChange={(e) => setTdsInput(parseInt(e.target.value) || 0)}
                        className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg da-tabular font-bold text-slate-800 text-sm"
                      />
                      <span className="text-[10px] text-slate-400 block">São Luís média: 170-230 ppm</span>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
                      <label className="font-bold text-emerald-800 block text-[11px]">
                        TDS Saída (Água Filtrada)
                      </label>
                      <input
                        type="number"
                        value={tdsOutput}
                        onChange={(e) => setTdsOutput(parseInt(e.target.value) || 0)}
                        className="w-full p-2 bg-emerald-50 border border-emerald-300 rounded-lg da-tabular font-bold text-emerald-800 text-sm"
                      />
                      <span className="text-[10px] text-emerald-600 block">Padrão Doctor Água: &lt; 30 ppm</span>
                    </div>
                  </div>

                  {/* Resumo da Retenção */}
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-800 block">Eficiência de Retenção de Sólidos Dissolvidos</span>
                      <span className="text-xs text-emerald-700">Classificação: <strong>{tdsReduction.rating}</strong></span>
                    </div>
                    <div className="text-right da-tabular font-bold text-xl text-emerald-800">
                      {tdsReduction.reductionPercent}% Redução
                    </div>
                  </div>

                  {/* Toggles de Verificação */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <label 
                      onClick={() => setLeakPassed(!leakPassed)}
                      className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-colors ${
                        leakPassed ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <input type="checkbox" checked={leakPassed} onChange={() => {}} className="hidden" />
                      <CheckCircle2 className={`w-5 h-5 ${leakPassed ? 'text-emerald-600' : 'text-slate-300'}`} />
                      <div>
                        <span className="font-bold text-slate-800 block text-xs">Teste de Estanqueidade</span>
                        <span className="text-[11px] text-slate-500">100% vedado e sem gotejamentos</span>
                      </div>
                    </label>

                    <label 
                      onClick={() => setSanitizationDone(!sanitizationDone)}
                      className={`p-3 rounded-xl border flex items-center gap-3 cursor-pointer transition-colors ${
                        sanitizationDone ? 'bg-emerald-50 border-emerald-300' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <input type="checkbox" checked={sanitizationDone} onChange={() => {}} className="hidden" />
                      <CheckCircle2 className={`w-5 h-5 ${sanitizationDone ? 'text-emerald-600' : 'text-slate-300'}`} />
                      <div>
                        <span className="font-bold text-slate-800 block text-xs">Higienização Ozonizada</span>
                        <span className="text-[11px] text-slate-500">Assepsia do reservatório e bico</span>
                      </div>
                    </label>
                  </div>
                </div>
              )}

              {/* ABA 4: MATERIAIS & BAIXA DE ESTOQUE */}
              {activeTab === 'materiais' && (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-xs">Adicionar Material do Estoque</span>
                      <span className="text-[11px] text-slate-500">Baixa automática ao concluir atendimento</span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        value={selectedStockId}
                        onChange={(e) => setSelectedStockId(e.target.value)}
                        className="flex-1 p-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
                      >
                        <option value="">Selecione a peça ou refil...</option>
                        {stock.filter(s => !s.isDeleted).map(s => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.sku}) — Saldo: {s.currentStock} — R$ {s.salePrice.toFixed(2)}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min="1"
                          value={materialQuantity}
                          onChange={(e) => setMaterialQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-16 p-2 bg-white border border-slate-300 rounded-lg text-center da-tabular text-xs"
                        />
                        <button
                          type="button"
                          onClick={handleAddMaterialToActiveOrder}
                          disabled={!selectedStockId}
                          className="px-3 py-2 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white font-semibold rounded-lg text-xs transition-colors shrink-0 flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Tabela de Materiais Utilizados */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <th className="py-2.5 px-3">Item / Peça</th>
                          <th className="py-2.5 px-3 text-center">Qtd</th>
                          <th className="py-2.5 px-3">Unitário</th>
                          <th className="py-2.5 px-3">Subtotal</th>
                          <th className="py-2.5 px-3">Baixa no Almoxarifado</th>
                          <th className="py-2.5 px-3 text-right">Remover</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(!activeOrder.materialsUsed || activeOrder.materialsUsed.length === 0) ? (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-slate-400">
                              Nenhum material adicionado a esta OS até o momento.
                            </td>
                          </tr>
                        ) : (
                          activeOrder.materialsUsed.map((mat) => (
                            <tr key={mat.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3">
                                <span className="font-semibold text-slate-800">{mat.name}</span>
                                {mat.partCode && <span className="text-slate-400 text-[10px] ml-1.5 da-tabular">({mat.partCode})</span>}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-slate-700">{mat.quantity}</td>
                              <td className="py-2.5 px-3 da-tabular text-slate-600">
                                R$ {(mat.unitPrice ?? (mat.unitPriceCents ? mat.unitPriceCents / 100 : 0)).toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 da-tabular font-bold text-slate-800">
                                R$ {(mat.quantity * (mat.unitPrice ?? (mat.unitPriceCents ? mat.unitPriceCents / 100 : 0))).toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3">
                                {mat.deductedFromStock ? (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                    Baixa Realizada
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                    Pendente (Ao Concluir)
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeMaterialFromOrder(activeOrder.id, mat.id)}
                                  className="text-slate-400 hover:text-rose-600 p-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ABA 5: FOTOS ANTES & DEPOIS */}
              {activeTab === 'fotos' && (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <span className="font-bold text-slate-800 text-xs block">Anexar Registro Fotográfico de Campo</span>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <select
                        value={photoType}
                        onChange={(e) => setPhotoType(e.target.value as any)}
                        className="p-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
                      >
                        <option value="ANTES">Foto de Antes</option>
                        <option value="DEPOIS">Foto de Depois</option>
                        <option value="COMPROVANTE">Comprovante de Serviço</option>
                        <option value="OUTRO">Outro Registro</option>
                      </select>

                      <input
                        type="text"
                        value={photoCaption}
                        onChange={(e) => setPhotoCaption(e.target.value)}
                        placeholder="Legenda da imagem (ex: purificador instalado, manômetro...)"
                        className="sm:col-span-2 p-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
                      />

                      <button
                        type="button"
                        onClick={handleSimulatePhotoUpload}
                        className="px-3 py-2 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Carregar Foto</span>
                      </button>
                    </div>
                  </div>

                  {/* Galeria de Fotos */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(!activeOrder.photos || activeOrder.photos.length === 0) ? (
                      <div className="sm:col-span-3 py-10 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                        <Camera className="w-8 h-8 mx-auto mb-1.5 opacity-40 text-slate-400" />
                        <p className="text-xs font-medium text-slate-600">Nenhuma foto anexada a esta OS.</p>
                        <p className="text-[11px] text-slate-400">Técnicos podem registrar o antes e depois da instalação.</p>
                      </div>
                    ) : (
                      activeOrder.photos.map((p) => (
                        <div key={p.id} className="group relative rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                          <img src={p.url} alt={p.caption || 'Foto da OS'} className="w-full h-36 object-cover" />
                          <div className="p-2.5">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-slate-900 text-white mb-1">
                              {p.type}
                            </span>
                            <p className="text-[11px] text-slate-600 line-clamp-2">{p.caption}</p>
                            <span className="text-[9px] text-slate-400 block mt-1 da-tabular">
                              {new Date(p.createdAt || p.takenAt || Date.now()).toLocaleString()}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removePhotoFromOrder(activeOrder.id, p.id)}
                            className="absolute top-2 right-2 p-1.5 bg-rose-600/90 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Remover Foto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ABA 6: ASSINATURA DIGITAL DO CLIENTE */}
              {activeTab === 'assinatura' && (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-slate-800 text-xs block">Coleta de Assinatura do Cliente</span>
                        <span className="text-[11px] text-slate-500">Desenhe diretamente na tela via touch ou mouse</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={clearCanvas}
                          className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-lg text-xs transition-colors"
                        >
                          Limpar
                        </button>
                        <button
                          type="button"
                          onClick={saveCanvasSignature}
                          className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold rounded-lg text-xs transition-colors flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Salvar Assinatura</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Nome do Recebedor / Signatário</label>
                      <input
                        type="text"
                        value={signerName}
                        onChange={(e) => setSignerName(e.target.value)}
                        placeholder="Nome completo de quem acompanhou o serviço..."
                        className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
                      />
                    </div>

                    {/* Canvas de Assinatura */}
                    <div className="border-2 border-dashed border-cyan-300 bg-white rounded-xl overflow-hidden touch-none relative">
                      <canvas
                        ref={canvasRef}
                        width={600}
                        height={180}
                        className="w-full h-44 cursor-crosshair"
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                      />
                      <div className="absolute bottom-2 left-3 text-[10px] text-slate-400 select-none pointer-events-none">
                        Campo de Assinatura Digital · Doctor Água 360
                      </div>
                    </div>
                  </div>

                  {/* Assinatura Já Salva */}
                  {signatureSaved && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
                      <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Assinatura registrada e vinculada com validade jurídica:</span>
                      </div>
                      <img src={signatureSaved} alt="Assinatura Salva" className="h-16 bg-white border border-emerald-200 rounded-lg p-1" />
                      <div className="text-[10px] text-slate-500 da-tabular">
                        Signatário: {signerName || activeOrder.customerName} · Data: {new Date().toLocaleDateString()}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ABA 7: HISTÓRICO & AUDITORIA */}
              {activeTab === 'historico' && (
                <div className="space-y-3">
                  <span className="font-bold text-slate-800 text-xs block">Trilha de Auditoria da Ordem de Serviço</span>
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                    {(!activeOrder.history || activeOrder.history.length === 0) ? (
                      <p className="text-slate-400 text-xs">Nenhum evento registrado ainda.</p>
                    ) : (
                      activeOrder.history.map((h) => (
                        <div key={h.id} className="relative">
                          <div className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-cyan-600 ring-4 ring-white" />
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-800 text-xs">
                                Status: <strong className="text-cyan-700">{h.status || h.toStatus}</strong>
                              </span>
                              <span className="text-[10px] text-slate-400 da-tabular">
                                {new Date(h.timestamp).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 leading-relaxed">{h.notes}</p>
                            <span className="text-[10px] text-slate-500 block">
                              Responsável: <strong>{h.actorName}</strong> ({h.actorRole})
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* ABA: CONFERÊNCIA DE EVIDÊNCIAS (MÓDULOS 04 E 05) */}
              {activeTab === 'conferencia' && (() => {
                const cust = customers.find((c) => c.id === activeOrder.customerId);
                const evalRes = evaluateWorkOrderEvidence(activeOrder, cust, {
                  maxCheckInDistanceMeters: maxConferenceDistance,
                  minExecutionRatioOfAverage: 0.35,
                });
                const canReviewConf = currentUser?.role === 'ADMIN' || currentUser?.role === 'GERENTE';
                const hasCoords = typeof activeOrder.checkInLat === 'number' && typeof activeOrder.checkInLng === 'number';
                return (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-bold uppercase text-slate-500">Indicador de Conformidade</div>
                        <div className="text-lg font-bold text-slate-900 da-tabular">
                          {evalRes.score}/{evalRes.maxScore} evidências ({evalRes.compliancePercent}%)
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-slate-600">Raio máx. GPS (m):</label>
                        <input
                          type="number"
                          min="50"
                          step="50"
                          value={maxConferenceDistance}
                          onChange={(e) => setMaxConferenceDistance(Number(e.target.value) || 300)}
                          className="w-20 p-1.5 border border-slate-300 rounded-lg text-xs da-tabular bg-white"
                        />
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                          evalRes.conferenceStatus === 'APROVADA'
                            ? 'bg-emerald-100 text-emerald-800'
                            : evalRes.conferenceStatus === 'CONTESTADA'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}>
                          {evalRes.conferenceStatus.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </div>

                    {evalRes.isSuspicious && (
                      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-rose-600" />
                          OS Sinalizada para Conferência Detalhada
                        </div>
                        <ul className="list-disc pl-5 text-[11px] space-y-0.5">
                          {evalRes.suspiciousReasons.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Grade Lado a Lado */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="font-bold text-slate-800">1. Check-in / Check-out & Distância GPS</div>
                        <div>Check-in: <strong className="da-tabular">{activeOrder.checkInAt ? new Date(activeOrder.checkInAt).toLocaleString('pt-BR') : 'Não registrado'}</strong></div>
                        <div>Check-out: <strong className="da-tabular">{activeOrder.checkOutAt || activeOrder.completedAt ? new Date(activeOrder.checkOutAt || activeOrder.completedAt!).toLocaleString('pt-BR') : 'Não registrado'}</strong></div>
                        <div>Execução: <strong className="da-tabular">{evalRes.executionMinutes !== null ? `${evalRes.executionMinutes} min` : '—'}</strong> (média: {evalRes.expectedAverageMinutes} min)</div>
                        <div>Distância até cliente: <strong className="da-tabular">{evalRes.checkInDistanceMeters !== null ? `${evalRes.checkInDistanceMeters} m` : 'Sem coordenadas'}</strong></div>
                        {hasCoords && (
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${activeOrder.checkInLat}&mlon=${activeOrder.checkInLng}#map=16/${activeOrder.checkInLat}/${activeOrder.checkInLng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-[#006282] underline font-semibold text-[11px]"
                          >
                            Abrir ponto GPS no mapa
                          </a>
                        )}
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="font-bold text-slate-800">2. Checklist & Materiais Aplicados</div>
                        <div>Checklist completo: <strong>{evalRes.evidences.hasCompletedChecklist ? 'Sim' : 'Pendente'}</strong> ({(activeOrder.checklists || []).length} item(ns))</div>
                        <div>Materiais aplicados: <strong>{(activeOrder.materialsUsed || []).length} item(ns)</strong></div>
                        {(activeOrder.materialsUsed || []).map((m) => (
                          <div key={m.id} className="text-[11px] text-slate-600">• {m.quantity}x {m.name}</div>
                        ))}
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 space-y-2">
                        <div className="font-bold text-slate-800">3. Fotos Antes e Depois ({(activeOrder.photos || []).length})</div>
                        {(activeOrder.photos || []).length === 0 ? (
                          <span className="text-rose-600">Nenhuma foto registrada.</span>
                        ) : (
                          <div className="flex gap-2 flex-wrap">
                            {(activeOrder.photos || []).map((ph) => (
                              <div key={ph.id} className="border rounded p-1 text-[10px]">
                                <img src={ph.url} alt={ph.type} className="w-20 h-14 object-cover rounded" />
                                <div className="font-semibold mt-0.5">{ph.type}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 space-y-1.5">
                        <div className="font-bold text-slate-800">4. Assinatura do Cliente</div>
                        <div>Assinante: <strong>{activeOrder.clientSignerName || 'Não registrado'}</strong></div>
                        {activeOrder.clientSignature ? (
                          activeOrder.clientSignature.startsWith('data:image/') ? (
                            <img src={activeOrder.clientSignature} alt="Assinatura" className="h-12 border rounded bg-white p-1" />
                          ) : (
                            <div className="text-emerald-700 font-semibold">{activeOrder.clientSignature}</div>
                          )
                        ) : (
                          <span className="text-rose-600">Sem assinatura registrada.</span>
                        )}
                      </div>
                    </div>

                    {/* Aprovação / Contestação pelo Gerente ou Admin */}
                    {canReviewConf && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <label className="block font-bold text-slate-800">Parecer da Conferência (obrigatório para contestar)</label>
                        <textarea
                          rows={2}
                          value={conferenceNotesInput}
                          onChange={(e) => setConferenceNotesInput(e.target.value)}
                          placeholder="Descreva observações ou motivo da contestação..."
                          className="w-full p-2 border border-slate-300 rounded-xl bg-white"
                        />
                        <div className="flex flex-wrap justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const res = reviewWorkOrderConferenceAction(activeOrder.id, 'CONTESTADA', conferenceNotesInput);
                              if (res.success) {
                                setActiveOrder({ ...activeOrder, conferenceStatus: 'CONTESTADA', conferenceNotes: conferenceNotesInput });
                              }
                            }}
                            className="px-3.5 py-2 bg-rose-600 text-white font-bold rounded-xl hover:bg-rose-700"
                          >
                            Contestar OS
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = reviewWorkOrderConferenceAction(activeOrder.id, 'APROVADA', conferenceNotesInput);
                              if (res.success) {
                                setActiveOrder({ ...activeOrder, conferenceStatus: 'APROVADA', conferenceNotes: conferenceNotesInput || 'Aprovada' });
                              }
                            }}
                            className="px-3.5 py-2 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700"
                          >
                            Aprovar Evidências
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* ABA 8: PESQUISA DE SATISFAÇÃO (NPS) */}
              {activeTab === 'satisfacao' && (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                    <span className="font-bold text-slate-800 text-xs block">Avaliação do Cliente (Pós-Atendimento)</span>

                    {/* Escala de Estrelas */}
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Qualidade do Atendimento (1 a 5 Estrelas)</label>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setStarRating(star)}
                            className="p-1 hover:scale-110 transition-transform"
                          >
                            <Star className={`w-6 h-6 ${star <= starRating ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}`} />
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Escala NPS 0 a 10 */}
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Em uma escala de 0 a 10, o quanto recomendaria a Doctor Água? (NPS)
                      </label>
                      <div className="grid grid-cols-11 gap-1">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                          <button
                            key={score}
                            type="button"
                            onClick={() => setNpsScore(score)}
                            className={`py-2 rounded-lg text-xs da-tabular font-bold transition-all ${
                              npsScore === score
                                ? 'bg-cyan-600 text-white shadow-xs'
                                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {score}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Comentário ou Elogio do Cliente</label>
                      <textarea
                        rows={3}
                        value={surveyComment}
                        onChange={(e) => setSurveyComment(e.target.value)}
                        placeholder="Ex: Técnico foi muito cordial, realizou o teste de cloro na hora e explicou tudo certinho..."
                        className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer com Botões de Ação */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                {hasPermission('ordens_servico', 'canDelete') && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Deseja realmente cancelar e remover a OS ${activeOrder.code}?`)) {
                        deleteWorkOrder(activeOrder.id);
                        setActiveOrder(null);
                      }
                    }}
                    className="px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 rounded-lg font-medium transition-colors"
                  >
                    Excluir OS
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveOrder(null)}
                  className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs transition-colors"
                >
                  Fechar
                </button>

                {activeOrder.status !== 'CONCLUIDA' && (
                  <button
                    type="button"
                    onClick={handleFinalizeWorkOrder}
                    className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-xl text-xs shadow-md shadow-emerald-600/20 transition-all flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Concluir OS e Baixar Estoque</span>
                  </button>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL DE IMPRESSÃO / LAUDO TÉCNICO FORMAL */}
      {isPrintModalOpen && activeOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-6 my-6 border border-[#E2E8F0]">
            {/* Cabeçalho do Laudo para Impressão */}
            <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-4">
              <div>
                <BrandLogo background="light" className="h-10 w-auto" />
                <p className="text-xs text-slate-500 mt-1">
                  São Luís–MA · Soluções em Purificação de Água
                </p>
              </div>

              <div className="text-right">
                <span className="da-tabular font-bold text-base text-slate-900 block">{activeOrder.code}</span>
                <span className="text-[11px] text-slate-500 da-tabular block">
                  Emitido em: {new Date().toLocaleDateString('pt-BR')}
                </span>
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-[#E6F4F8] text-[#006282] mt-1">
                  {activeOrder.status.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            {/* Dados do Cliente */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-400 block text-[10px]">Cliente:</span>
                <span className="font-bold text-slate-800">{activeOrder.customerName}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Endereço / Bairro:</span>
                <span className="font-medium text-slate-800">{activeOrder.address || 'Não informado'} · {activeOrder.district}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Equipamento:</span>
                <span className="font-medium text-slate-800">{activeOrder.purifierInfo || 'Não vinculado'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Técnico Responsável:</span>
                <span className="font-medium text-slate-800">{activeOrder.assignedTechName || 'Não atribuído'}</span>
              </div>
            </div>

            {/* Tabela de Resultados do Teste de Água (somente valores reais registrados) */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                Medições Técnicas e Qualidade da Água
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-400 text-[10px] block">Pressão Hidráulica</span>
                  <span className="da-tabular font-bold text-slate-900 text-sm mt-0.5 block">
                    {typeof activeOrder.waterPressureBar === 'number' ? `${activeOrder.waterPressureBar} bar` : 'Não registrado'}
                  </span>
                </div>
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-400 text-[10px] block">TDS Água da Rede</span>
                  <span className="da-tabular font-bold text-slate-900 text-sm mt-0.5 block">
                    {typeof activeOrder.tdsPpmInput === 'number' ? `${activeOrder.tdsPpmInput} ppm` : 'Não registrado'}
                  </span>
                </div>
                <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200">
                  <span className="text-emerald-700 text-[10px] block">TDS Pura Filtrada</span>
                  <span className="da-tabular font-bold text-emerald-800 text-sm mt-0.5 block">
                    {typeof activeOrder.tdsPpmOutput === 'number' ? `${activeOrder.tdsPpmOutput} ppm` : 'Não registrado'}
                  </span>
                </div>
              </div>
            </div>

            {/* Materiais Utilizados */}
            {activeOrder.materialsUsed && activeOrder.materialsUsed.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <h4 className="font-bold text-slate-800 text-[11px] uppercase tracking-wider">Insumos e Peças Aplicadas</h4>
                <div className="border border-slate-200 rounded-lg p-2.5 space-y-1 bg-slate-50">
                  {activeOrder.materialsUsed.map(m => (
                    <div key={m.id} className="flex justify-between text-[11px]">
                      <span>{m.quantity}x {m.name}</span>
                      <span className="da-tabular">
                        R$ {(m.quantity * (m.unitPrice ?? (m.unitPriceCents ? m.unitPriceCents / 100 : 0))).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Assinatura do Cliente */}
            <div className="border-t pt-4 flex items-end justify-between">
              <div>
                <span className="text-[10px] text-slate-400 block">Assinatura do Recebedor / Cliente:</span>
                {activeOrder.clientSignature ? (
                  <img src={activeOrder.clientSignature} alt="Assinatura do Cliente" className="h-12 mt-1" />
                ) : (
                  <div className="h-10 border-b border-slate-300 w-48 mt-2" />
                )}
                <span className="text-xs font-semibold text-slate-700 block mt-1">
                  {activeOrder.clientSignerName || activeOrder.customerName}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block text-right">Técnico Doctor Água:</span>
                <div className="h-10 border-b border-slate-300 w-48 mt-2" />
                <span className="text-xs font-semibold text-slate-700 block mt-1 text-right">
                  {activeOrder.assignedTechName}
                </span>
              </div>
            </div>

            {/* Botões do Modal */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setIsPrintModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await printTechnicalReport(activeOrder, logoColorida);
                  } catch (err) {
                    showToast(
                      err instanceof Error
                        ? `Falha ao abrir impressão: ${err.message}`
                        : 'Não foi possível preparar a impressão do laudo.',
                      'alert'
                    );
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-white hover:bg-slate-50 border border-[#E2E8F0] rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-[#006282]" />
                <span>Imprimir</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await downloadTechnicalReportPdf(activeOrder, logoColorida);
                    showToast(`PDF do laudo ${activeOrder.code} gerado com sucesso!`, 'success');
                  } catch (err) {
                    showToast(
                      err instanceof Error
                        ? `Erro ao gerar PDF: ${err.message}`
                        : 'Falha ao gerar o arquivo PDF do laudo técnico.',
                      'alert'
                    );
                  }
                }}
                className="px-5 py-2 text-xs font-bold text-white bg-[#006282] hover:bg-[#004E68] rounded-xl transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Salvar PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
