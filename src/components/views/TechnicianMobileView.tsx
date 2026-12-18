import React, { useState, useEffect, useRef } from 'react';
import { 
  Smartphone, 
  MapPin, 
  Phone, 
  CheckCircle2, 
  AlertCircle, 
  Navigation, 
  Droplets, 
  PenTool, 
  ArrowLeft,
  Camera,
  ShieldCheck,
  ShieldAlert,
  Shield,
  Check,
  Play,
  Pause,
  StopCircle,
  Clock,
  AlertTriangle,
  FileCheck2,
  ChevronRight,
  Battery,
  Award,
  Sparkles,
  Info,
  Calendar,
  Wifi,
  WifiOff,
  RefreshCw,
  Trash2,
  Plus,
  Package,
  Image as ImageIcon
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { OccurrenceType, WorkOrderPhoto, WorkOrderStatus } from '../../types';
import {
  OFFLINE_QUEUE_STORAGE_KEY,
  OfflineQueuedEvent,
  enqueueOfflineEvent,
  flushOfflineQueue,
} from '../../services/offlineSyncService';
import { GPS_LGPD_TERM_VERSION } from '../../services/auditLgpdBackupService';

export const TechnicianMobileView: React.FC = () => {
  const { 
    workOrders, 
    purifiers,
    stock,
    completeWorkOrderWithFullData, 
    addPhotoToOrder,
    removePhotoFromOrder,
    addMaterialToOrder,
    removeMaterialFromOrder,
    technicians, 
    activeTechnicianId, 
    setActiveTechnicianId,
    setTechnicianMode,
    workdaySessions,
    startWorkday,
    pauseWorkday,
    resumeWorkday,
    endWorkday,
    registerWorkOrderTransit,
    registerWorkOrderCheckIn,
    registerWorkOrderServiceStart,
    registerWorkOrderServicePause,
    registerWorkOrderServiceResume,
    registerWorkOrderCheckOut,
    addTechnicianOccurrence,
    showToast
  } = useApp();

  const currentTech = technicians.find(t => t.id === activeTechnicianId) || technicians[0];
  
  // OS deste técnico (fila real do dia, priorizando em andamento/abertas)
  const myOrders = workOrders
    .filter(o => o.assignedTechId === currentTech.id && o.status !== 'CANCELADA')
    .sort((a, b) => {
      const rank = (s: WorkOrderStatus) =>
        s === 'EM_ATENDIMENTO' || s === 'EM_DESLOCAMENTO' || s === 'PAUSADA' ? 0 : s === 'CONCLUIDA' ? 2 : 1;
      return rank(a.status) - rank(b.status);
    });

  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const activeOrder =
    myOrders.find(o => o.id === selectedOrderId) ||
    myOrders.find(o => o.status === 'EM_ATENDIMENTO' || o.status === 'EM_DESLOCAMENTO' || o.status === 'PAUSADA') ||
    myOrders[0];

  const linkedPurifier = activeOrder?.purifierId
    ? purifiers.find(p => p.id === activeOrder.purifierId)
    : undefined;

  // Modais de Controle
  const [isConsentModalOpen, setIsConsentModalOpen] = useState(false);
  const [consentCheckbox, setConsentCheckbox] = useState(false);
  const [firstAccessAccepted, setFirstAccessAccepted] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`da360_tech_lgpd_${currentTech.id}`);
      return saved ? JSON.parse(saved)?.version === GPS_LGPD_TERM_VERSION : false;
    } catch {
      return false;
    }
  });
  const [isPauseModalOpen, setIsPauseModalOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('Intervalo intrajornada para almoço e descanso regulamentar');
  const [isOccurrenceModalOpen, setIsOccurrenceModalOpen] = useState(false);
  const [occurrenceType, setOccurrenceType] = useState<OccurrenceType>('TRANSITO_INTENSO');
  const [occurrenceDesc, setOccurrenceDesc] = useState('');
  const [occurrenceDelay, setOccurrenceDelay] = useState<number>(15);

  // Estado do Laudo e Execução da OS (sem valores fictícios pré-preenchidos)
  const [pressure, setPressure] = useState<string>(activeOrder?.waterPressureBar != null ? String(activeOrder.waterPressureBar) : '');
  const [tdsIn, setTdsIn] = useState<string>(activeOrder?.tdsPpmInput != null ? String(activeOrder.tdsPpmInput) : '');
  const [tdsOut, setTdsOut] = useState<string>(activeOrder?.tdsPpmOutput != null ? String(activeOrder.tdsPpmOutput) : '');
  const [leakChecked, setLeakChecked] = useState<boolean>(activeOrder?.leakCheckPassed ?? false);
  const [sanitized, setSanitized] = useState<boolean>(activeOrder?.sanitizationDone ?? false);
  const [clientSignerName, setClientSignerName] = useState<string>(activeOrder?.clientSignerName || '');
  const [clientSignature, setClientSignature] = useState<string>(activeOrder?.clientSignature || '');
  const [completionNotes, setCompletionNotes] = useState<string>(activeOrder?.completionNotes || '');
  const [materialToAdd, setMaterialToAdd] = useState<string>('');
  const [materialQty, setMaterialQty] = useState<number>(1);

  const beforeInputRef = useRef<HTMLInputElement>(null);
  const afterInputRef = useRef<HTMLInputElement>(null);
  const extraInputRef = useRef<HTMLInputElement>(null);
  const signatureCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef<boolean>(false);

  // Sincronizar campos quando alternar de OS
  useEffect(() => {
    setPressure(activeOrder?.waterPressureBar != null ? String(activeOrder.waterPressureBar) : '');
    setTdsIn(activeOrder?.tdsPpmInput != null ? String(activeOrder.tdsPpmInput) : '');
    setTdsOut(activeOrder?.tdsPpmOutput != null ? String(activeOrder.tdsPpmOutput) : '');
    setLeakChecked(activeOrder?.leakCheckPassed ?? false);
    setSanitized(activeOrder?.sanitizationDone ?? false);
    setClientSignerName(activeOrder?.clientSignerName || '');
    setClientSignature(activeOrder?.clientSignature || '');
    setCompletionNotes(activeOrder?.completionNotes || '');
  }, [activeOrder?.id]);

  // Resiliência em conexão instável / offline
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedEvent[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const isConnectionOnline = browserOnline && !simulateOffline;

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(OFFLINE_QUEUE_STORAGE_KEY, JSON.stringify(offlineQueue));
  }, [offlineQueue]);

  const handleSyncOfflineQueue = () => {
    if (!isConnectionOnline || offlineQueue.length === 0) return;
    const result = flushOfflineQueue(offlineQueue, (ev) => {
      if (ev.actionType === 'WORK_ORDER_COMPLETE') {
        const p = ev.payload as {
          techId: string;
          lat?: number;
          lng?: number;
          completionData: Parameters<typeof completeWorkOrderWithFullData>[1];
        };
        registerWorkOrderCheckOut(ev.workOrderId, p.techId, { lat: p.lat, lng: p.lng });
        completeWorkOrderWithFullData(ev.workOrderId, p.completionData);
        return true;
      }
      return false;
    });
    setOfflineQueue(result.remainingQueue);
    if (result.syncedCount > 0) {
      showToast(`${result.syncedCount} operação(ões) de campo sincronizada(s) com sucesso.`, 'success');
    }
  };

  useEffect(() => {
    if (isConnectionOnline && offlineQueue.length > 0) {
      handleSyncOfflineQueue();
    }
  }, [isConnectionOnline]);

  const isWorkdayActive = currentTech.workdayStatus === 'EM_JORNADA';
  const isWorkdayPaused = currentTech.workdayStatus === 'EM_PAUSA';
  const isOffDuty = currentTech.workdayStatus === 'FORA_DE_JORNADA' || currentTech.workdayStatus === 'JORNADA_ENCERRADA';

  const orderPhotos = activeOrder?.photos || [];
  const beforePhotos = orderPhotos.filter(p => p.type === 'ANTES');
  const afterPhotos = orderPhotos.filter(p => p.type === 'DEPOIS');
  const extraPhotos = orderPhotos.filter(p => p.type !== 'ANTES' && p.type !== 'DEPOIS');

  // Triangulação de 4 Camadas de Evidência (Não utilizar GPS isoladamente)
  const isGpsVerified = !!activeOrder?.checkInAt;
  const isChecklistVerified = leakChecked && sanitized;
  const isPhotosVerified = beforePhotos.length > 0 && afterPhotos.length > 0;
  const isSignatureVerified = !!clientSignature;

  const compressAndAttachPhoto = (
    file: File,
    photoType: WorkOrderPhoto['type'],
    defaultCaption: string
  ) => {
    if (!activeOrder) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          addPhotoToOrder(activeOrder.id, {
            type: photoType,
            url: dataUrl,
            caption: defaultCaption,
            takenAt: new Date().toISOString(),
          });
          showToast(`Foto "${defaultCaption}" anexada à ${activeOrder.code}!`, 'success');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoInputChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    photoType: WorkOrderPhoto['type'],
    caption: string
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      compressAndAttachPhoto(file, photoType, caption);
    }
    e.target.value = '';
  };

  const getBrowserLocationOrFallback = (): Promise<{ lat: number; lng: number }> =>
    new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({ lat: currentTech.latitude, lng: currentTech.longitude });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve({ lat: currentTech.latitude, lng: currentTech.longitude }),
        { enableHighAccuracy: true, timeout: 3000, maximumAge: 15000 }
      );
    });

  const handlePointerDownSignature = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    isDrawingRef.current = true;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const handlePointerMoveSignature = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const handlePointerUpSignature = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = signatureCanvasRef.current;
    if (canvas) {
      setClientSignature(canvas.toDataURL('image/png'));
    }
  };

  const handleClearSignature = () => {
    const canvas = signatureCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setClientSignature('');
  };

  const totalVerificationsCount = [isGpsVerified, isChecklistVerified, isPhotosVerified, isSignatureVerified].filter(Boolean).length;

  const handleStartWorkdayConfirm = () => {
    if (!consentCheckbox) {
      showToast('Você precisa marcar a opção de consentimento para iniciar a jornada.', 'alert');
      return;
    }
    startWorkday(currentTech.id, true, {
      lat: currentTech.latitude,
      lng: currentTech.longitude,
      district: currentTech.currentDistrict,
    });
    setIsConsentModalOpen(false);
  };

  const handlePauseWorkdayConfirm = () => {
    pauseWorkday(currentTech.id, pauseReason);
    setIsPauseModalOpen(false);
  };

  const handleFinishWorkOrder = async () => {
    if (!activeOrder) return;

    if (!isWorkdayActive) {
      showToast('Atenção: Inicie sua jornada de trabalho antes de concluir ordens de serviço.', 'alert');
      return;
    }

    if (!leakChecked || !sanitized) {
      showToast('Marque os dois itens obrigatórios do checklist técnico antes de concluir.', 'alert');
      return;
    }

    const coords = await getBrowserLocationOrFallback();
    const completionData = {
      waterPressureBar: pressure.trim() !== '' ? Number(pressure) : undefined,
      tdsPpmInput: tdsIn.trim() !== '' ? Number(tdsIn) : undefined,
      tdsPpmOutput: tdsOut.trim() !== '' ? Number(tdsOut) : undefined,
      leakCheckPassed: leakChecked,
      sanitizationDone: sanitized,
      signerName: clientSignerName || activeOrder.customerName,
      signature: clientSignature || `Assinado por ${clientSignerName || activeOrder.customerName}`,
      completionNotes: completionNotes || 'Atendimento concluído em campo.',
    };

    if (!isConnectionOnline) {
      const enqueued = enqueueOfflineEvent(offlineQueue, {
        idempotencyKey: `complete-${activeOrder.id}`,
        actionType: 'WORK_ORDER_COMPLETE',
        workOrderId: activeOrder.id,
        workOrderCode: activeOrder.code,
        payload: {
          techId: currentTech.id,
          lat: coords.lat,
          lng: coords.lng,
          completionData,
        },
      });
      setOfflineQueue(enqueued.queue);
      showToast(
        enqueued.added
          ? `Conexão instável: conclusão e evidências da ${activeOrder.code} salvas na fila offline.`
          : `Operação da ${activeOrder.code} já está na fila offline aguardando conexão.`,
        'alert'
      );
      return;
    }

    // Registrar Check-out com coordenadas reais
    registerWorkOrderCheckOut(activeOrder.id, currentTech.id, {
      lat: coords.lat,
      lng: coords.lng,
    });

    // Concluir OS com dados completos
    completeWorkOrderWithFullData(activeOrder.id, completionData);
  };

  const handleSubmitOccurrence = (e: React.FormEvent) => {
    e.preventDefault();
    addTechnicianOccurrence({
      technicianId: currentTech.id,
      technicianName: currentTech.name,
      workOrderId: activeOrder?.id,
      workOrderCode: activeOrder?.code,
      type: occurrenceType,
      description: occurrenceDesc || `Ocorrência de campo registrada: ${occurrenceType}`,
      delayMinutesEstimated: Number(occurrenceDelay),
      district: currentTech.currentDistrict,
      latitude: currentTech.latitude,
      longitude: currentTech.longitude,
    });
    setIsOccurrenceModalOpen(false);
    setOccurrenceDesc('');
  };

  return (
    <div className="max-w-md mx-auto space-y-4 pb-16 font-sans">
      {/* 1. Barra Superior Mobile com Seletor de Perfil do Técnico */}
      <div className="bg-slate-900 text-white p-4 rounded-lg shadow-lg border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setTechnicianMode(false)}
            className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao Painel Geral</span>
          </button>

          {/* Seletor Rápido de Técnico */}
          <select
            value={currentTech.id}
            onChange={e => setActiveTechnicianId(e.target.value)}
            className="bg-slate-800 text-[11px] text-slate-200 border border-slate-700 rounded-lg px-2 py-1 da-tabular focus:ring-1 focus:ring-[#006282]"
          >
            {technicians.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between pt-1">
          <div>
            <div className="text-[10px] text-slate-400 da-tabular uppercase tracking-wider">TÉCNICO DE CAMPO</div>
            <div className="text-base font-bold text-white">{currentTech.name}</div>
            <div className="text-xs text-cyan-300 font-medium">{currentTech.vehicle}</div>
          </div>

          <div className="text-right">
            <div className="text-xl font-bold da-tabular text-cyan-400">
              {currentTech.completedOrdersToday} / {currentTech.assignedOrdersToday}
            </div>
            <div className="text-[10px] text-slate-400">OS Concluídas Hoje</div>
          </div>
        </div>

        {/* Barra de Conectividade e Fila Offline (Homologação de Conexão Instável) */}
        <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            {isConnectionOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300 font-semibold">Conectado</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300 font-semibold">
                  Modo Offline ({offlineQueue.length} pendente{offlineQueue.length === 1 ? '' : 's'})
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {offlineQueue.length > 0 && isConnectionOnline && (
              <button
                type="button"
                onClick={handleSyncOfflineQueue}
                className="px-2 py-0.5 rounded bg-[#006282] hover:bg-[#006282] text-white font-semibold flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Sincronizar
              </button>
            )}
            <button
              type="button"
              onClick={() => setSimulateOffline((prev) => !prev)}
              className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${
                simulateOffline
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white'
              }`}
              title="Simular conexão instável para testar fila offline"
            >
              {simulateOffline ? 'Restaurar Rede' : 'Simular Offline'}
            </button>
          </div>
        </div>
      </div>

      {/* Aviso LGPD no Primeiro Acesso ao App */}
      {!firstAccessAccepted && (
        <div className="bg-[#E6F4F8] border border-[#B3DCE8] rounded-lg p-4 text-xs space-y-2 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-cyan-950 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#006282]" />
              Aviso de Privacidade LGPD (Primeiro Acesso)
            </span>
            <span className="text-[10px] font-bold text-[#006282] da-tabular">{GPS_LGPD_TERM_VERSION}</span>
          </div>
          <p className="text-cyan-900 leading-relaxed">
            A localização do aplicativo é coletada <strong>somente durante o expediente</strong> e exclusivamente para fins profissionais (roteirização, check-in/out e segurança).
          </p>
          <button
            type="button"
            onClick={() => {
              localStorage.setItem(
                `da360_tech_lgpd_${currentTech.id}`,
                JSON.stringify({ version: GPS_LGPD_TERM_VERSION, acceptedAt: new Date().toISOString() })
              );
              setFirstAccessAccepted(true);
              showToast(`Ciência registrada (${GPS_LGPD_TERM_VERSION}).`, 'success');
            }}
            className="w-full py-2 bg-[#006282] text-white font-bold rounded-lg hover:bg-[#004d66]"
          >
            Li e estou ciente ({GPS_LGPD_TERM_VERSION})
          </button>
        </div>
      )}

      {/* 2. Cartão de Controle da Jornada & Ponto com Aviso Legal LGPD */}
      <div className="bg-white rounded-lg border border-[#DDE3EA] p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#006282]" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Controle de Jornada & Ponto</h3>
          </div>

          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
            isWorkdayActive 
              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
              : isWorkdayPaused
              ? 'bg-amber-100 text-amber-800 border border-amber-300'
              : 'bg-slate-100 text-slate-700'
          }`}>
            {currentTech.workdayStatus.replace(/_/g, ' ')}
          </span>
        </div>

        {/* Indicador de Status do GPS e Privacidade */}
        <div className="p-3 rounded-lg bg-slate-50 border border-[#DDE3EA] space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              {isWorkdayActive ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="font-bold text-slate-800">GPS Ativo Durante Jornada</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-slate-500" />
                  <span className="font-bold text-slate-700">Privacidade Ativa — GPS Desativado</span>
                </>
              )}
            </div>

            <div className="text-[10px] text-slate-500 da-tabular">
              Bairro: {currentTech.currentDistrict}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            {isWorkdayActive ? (
              'Localização sendo transmitida exclusivamente em atendimento a chamados autorizados em São Luís.'
            ) : isWorkdayPaused ? (
              'Jornada em pausa regulamentar. O rastreamento de GPS está completamente suspenso.'
            ) : (
              'Profissional fora de jornada. Nenhuma coordenada ou informação geográfica é coletada pelo sistema.'
            )}
          </p>
        </div>

        {/* Botões de Ação da Jornada */}
        <div className="grid grid-cols-2 gap-2">
          {isOffDuty ? (
            <button
              onClick={() => setIsConsentModalOpen(true)}
              className="col-span-2 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-lg font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Iniciar Jornada de Trabalho</span>
            </button>
          ) : isWorkdayPaused ? (
            <>
              <button
                onClick={() => resumeWorkday(currentTech.id)}
                className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Retomar Jornada</span>
              </button>

              <button
                onClick={() => endWorkday(currentTech.id)}
                className="py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <StopCircle className="w-3.5 h-3.5" />
                <span>Encerrar Ponto</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setIsPauseModalOpen(true)}
                className="py-2.5 px-3 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pausar (Almoço)</span>
              </button>

              <button
                onClick={() => endWorkday(currentTech.id)}
                className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-lg font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
              >
                <StopCircle className="w-3.5 h-3.5" />
                <span>Encerrar Jornada</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 3. Fila de OS do Técnico & Atendimento Ativo */}
      {myOrders.length > 0 && (
        <div className="bg-white rounded-lg border border-[#DDE3EA] p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
            <span>SUA FILA DE ATENDIMENTOS ({myOrders.length})</span>
            <span className="text-[#006282]">Toque para alternar</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {myOrders.map((ord) => {
              const isSelected = activeOrder?.id === ord.id;
              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => setSelectedOrderId(ord.id)}
                  className={`px-2.5 py-1.5 rounded-md border text-left shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#006282] text-white border-[#006282]'
                      : 'bg-[#F8FAFC] text-[#0F172A] border-[#DDE3EA] hover:border-[#006282]'
                  }`}
                >
                  <div className="text-[11px] font-bold da-tabular">{ord.code}</div>
                  <div className={`text-[10px] truncate max-w-[130px] ${isSelected ? 'text-sky-100' : 'text-[#64748B]'}`}>
                    {ord.customerName}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeOrder ? (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-md overflow-hidden space-y-4">
          {/* Header da OS */}
          <div className="bg-[#003B4F] text-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="da-tabular text-xs font-bold text-sky-200">{activeOrder.code} · {activeOrder.type.replace(/_/g, ' ')}</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white/15 text-white border border-white/20">
                {activeOrder.status.replace(/_/g, ' ')}
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{activeOrder.customerName}</h2>
              <div className="text-xs text-slate-200 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-sky-300" />
                <span className="truncate">{activeOrder.district} · {activeOrder.address}</span>
              </div>
              {linkedPurifier && (
                <div className="text-[11px] text-sky-200 mt-1 flex items-center gap-1">
                  <Droplets className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {linkedPurifier.brand} {linkedPurifier.model} · Refil: {linkedPurifier.refillModel}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Ações Rápidas de Campo (Ligar / Rota GPS / Reportar Ocorrência) */}
          <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/70 text-[11px] text-center">
            <a
              href={`tel:${activeOrder.customerPhone}`}
              className="py-2.5 px-2 flex items-center justify-center gap-1 font-semibold text-slate-700 hover:text-[#006282]"
            >
              <Phone className="w-3.5 h-3.5 text-[#006282]" />
              <span>Ligar</span>
            </a>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${activeOrder.address}, ${activeOrder.district}, São Luís - MA`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-2 flex items-center justify-center gap-1 font-semibold text-slate-700 hover:text-[#006282]"
            >
              <Navigation className="w-3.5 h-3.5 text-[#006282]" />
              <span>Navegar</span>
            </a>
            <button
              onClick={() => setIsOccurrenceModalOpen(true)}
              className="py-2.5 px-2 flex items-center justify-center gap-1 font-semibold text-amber-700 hover:bg-amber-50"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Ocorrência</span>
            </button>
          </div>

          {/* Fluxo de Status de Deslocamento e Check-in */}
          <div className="px-4 space-y-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-[#DDE3EA] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">Ciclo Operacional de Campo:</span>
                <span className="da-tabular text-[#006282] font-semibold">{activeOrder.scheduledTimeWindow}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  onClick={() => registerWorkOrderTransit(activeOrder.id, currentTech.id)}
                  className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    activeOrder.status === 'EM_DESLOCAMENTO'
                      ? 'bg-blue-600 text-white'
                      : 'bg-white border border-[#DDE3EA] text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Em Deslocamento</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const coords = await getBrowserLocationOrFallback();
                    registerWorkOrderCheckIn(activeOrder.id, currentTech.id, {
                      lat: coords.lat,
                      lng: coords.lng,
                      district: activeOrder.district,
                    });
                  }}
                  className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    activeOrder.status === 'EM_ATENDIMENTO'
                      ? 'bg-[#006282] text-white'
                      : 'bg-white border border-[#DDE3EA] text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Check-in no Local</span>
                </button>
              </div>

              {activeOrder.checkInAt && (
                <div className="p-2 bg-emerald-50 rounded-lg border border-emerald-200 text-[11px] text-emerald-800 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Check-in registrado via GPS</span>
                  </div>
                  <span className="da-tabular font-bold">
                    {new Date(activeOrder.checkInAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Triangulação de 4 Camadas de Evidência Técnica */}
          <div className="px-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800">Conformidade e Laudo Multi-Camadas:</span>
              <span className={`font-bold da-tabular px-2 py-0.5 rounded ${
                totalVerificationsCount === 4 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {totalVerificationsCount} de 4 Verificações
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
              <div className={`p-2 rounded-lg border ${isGpsVerified ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold' : 'bg-slate-50 text-slate-400 border-[#DDE3EA]'}`}>
                1. GPS
              </div>
              <div className={`p-2 rounded-lg border ${isChecklistVerified ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold' : 'bg-slate-50 text-slate-400 border-[#DDE3EA]'}`}>
                2. Checklist
              </div>
              <div className={`p-2 rounded-lg border ${isPhotosVerified ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold' : 'bg-slate-50 text-slate-400 border-[#DDE3EA]'}`}>
                3. Fotos
              </div>
              <div className={`p-2 rounded-lg border ${isSignatureVerified ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold' : 'bg-slate-50 text-slate-400 border-[#DDE3EA]'}`}>
                4. Assinatura
              </div>
            </div>
          </div>

          {/* Laudo de Qualidade da Água (TDS Meter + Pressão) */}
          <div className="px-4 space-y-4 text-xs">
            <div className="p-3.5 bg-[#E6F4F8]/50 border border-[#B3DCE8] rounded-lg space-y-3">
              <div className="font-bold text-slate-800 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Droplets className="w-4 h-4 text-[#006282]" />
                  Laudo Técnico de Pureza da Água (TDS Meter)
                </span>
                <span className="text-[10px] text-[#006282] da-tabular font-bold">SLZ–MA</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">Pressão (bar)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Ex: 2.4"
                    value={pressure}
                    onChange={e => setPressure(e.target.value)}
                    className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-center da-tabular font-bold text-slate-800 focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">TDS Entrada</label>
                  <input
                    type="number"
                    placeholder="Ex: 180"
                    value={tdsIn}
                    onChange={e => setTdsIn(e.target.value)}
                    className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-center da-tabular font-bold text-slate-800 focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">TDS Saída Pura</label>
                  <input
                    type="number"
                    placeholder="Ex: 15"
                    value={tdsOut}
                    onChange={e => setTdsOut(e.target.value)}
                    className="w-full p-2 bg-white border border-emerald-300 rounded-lg text-center da-tabular font-bold text-emerald-700 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Checklist de Estanqueidade e Higienização */}
            <div className="space-y-2">
              <div className="font-semibold text-slate-800">Checklist Obrigatório de Serviço:</div>
              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#DDE3EA] bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={leakChecked}
                  onChange={e => setLeakChecked(e.target.checked)}
                  className="rounded text-[#006282] focus:ring-[#006282]"
                />
                <span className="text-slate-700">Teste de estanqueidade 100% sem vazamentos nas conexões</span>
              </label>

              <label className="flex items-center gap-2 p-2.5 rounded-lg border border-[#DDE3EA] bg-slate-50/50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sanitized}
                  onChange={e => setSanitized(e.target.checked)}
                  className="rounded text-[#006282] focus:ring-[#006282]"
                />
                <span className="text-slate-700">Assepsia e sanitização do bocal e reservatório interno</span>
              </label>
            </div>

            {/* Materiais e Peças Aplicadas */}
            <div className="space-y-2 p-3 rounded-lg border border-[#DDE3EA] bg-[#F8FAFC]">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-[#006282]" />
                  Peças / Refis Aplicados ({(activeOrder.materials || []).length})
                </span>
              </div>

              {(activeOrder.materials || []).length > 0 && (
                <div className="space-y-1">
                  {(activeOrder.materials || []).map((m) => (
                    <div key={m.id} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded border border-[#DDE3EA] text-[11px]">
                      <span className="font-medium text-slate-800 truncate">{m.quantity}x {m.name}</span>
                      <button
                        type="button"
                        onClick={() => removeMaterialFromOrder(activeOrder.id, m.id)}
                        className="text-rose-600 hover:text-rose-700 p-0.5 cursor-pointer"
                        title="Remover item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-1.5">
                <select
                  value={materialToAdd}
                  onChange={e => setMaterialToAdd(e.target.value)}
                  className="flex-1 h-8 px-2 bg-white border border-[#CBD5E1] rounded-md text-[11px] text-slate-800"
                >
                  <option value="">Selecionar refil ou peça...</option>
                  {stock
                    .filter(s => !s.isDeleted && s.currentStock > 0)
                    .map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.currentStock} un)
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={materialQty}
                  onChange={e => setMaterialQty(Math.max(1, Number(e.target.value)))}
                  className="w-12 h-8 px-1.5 bg-white border border-[#CBD5E1] rounded-md text-center text-[11px] da-tabular"
                />
                <button
                  type="button"
                  onClick={() => {
                    const item = stock.find(s => s.id === materialToAdd);
                    if (!item) return;
                    addMaterialToOrder(activeOrder.id, {
                      stockItemId: item.id,
                      name: item.name,
                      partCode: item.sku,
                      quantity: materialQty,
                      unitPrice: item.salePrice,
                    });
                    setMaterialToAdd('');
                    setMaterialQty(1);
                  }}
                  disabled={!materialToAdd}
                  className="h-8 px-2.5 rounded-md bg-[#006282] hover:bg-[#004E68] disabled:opacity-40 text-white font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
            </div>

            {/* Fotos Reais (Câmera / Galeria) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-[#006282]" />
                  Evidências Fotográficas ({orderPhotos.length})
                </span>
                <button
                  type="button"
                  onClick={() => extraInputRef.current?.click()}
                  className="text-[11px] font-semibold text-[#006282] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Outra Foto</span>
                </button>
              </div>

              <input
                ref={beforeInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={e => handlePhotoInputChange(e, 'ANTES', 'Foto Antes (Equipamento / Refil Antigo)')}
              />
              <input
                ref={afterInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={e => handlePhotoInputChange(e, 'DEPOIS', 'Foto Depois (Serviço Concluído)')}
              />
              <input
                ref={extraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={e => handlePhotoInputChange(e, 'EVIDENCIA', 'Evidência Adicional (TDS / Instalação)')}
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => beforeInputRef.current?.click()}
                  className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    beforePhotos.length > 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-[#006282]'
                  }`}
                >
                  <Camera className="w-4 h-4 text-[#006282]" />
                  <span className="text-[10px] font-bold">Foto Antes</span>
                  <span className="text-[9px] text-slate-500">
                    {beforePhotos.length > 0 ? `✓ ${beforePhotos.length} anexada(s)` : '+ Tirar ou Anexar'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => afterInputRef.current?.click()}
                  className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    afterPhotos.length > 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-white text-slate-700 border-[#DDE3EA] hover:border-[#006282]'
                  }`}
                >
                  <Camera className="w-4 h-4 text-emerald-600" />
                  <span className="text-[10px] font-bold">Foto Depois</span>
                  <span className="text-[9px] text-slate-500">
                    {afterPhotos.length > 0 ? `✓ ${afterPhotos.length} anexada(s)` : '+ Tirar ou Anexar'}
                  </span>
                </button>
              </div>

              {orderPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-2 pt-1">
                  {orderPhotos.map((photo) => (
                    <div key={photo.id} className="relative group rounded-md overflow-hidden border border-[#DDE3EA] bg-slate-100">
                      <img
                        src={photo.url}
                        alt={photo.caption || photo.type}
                        className="w-full h-20 object-cover"
                      />
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-semibold">
                        {photo.type}
                      </span>
                      <button
                        type="button"
                        onClick={() => removePhotoFromOrder(activeOrder.id, photo.id)}
                        className="absolute top-1 right-1 p-1 rounded bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer"
                        title="Remover foto"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {extraPhotos.length === 0 && orderPhotos.length === 0 && (
                <div className="text-[11px] text-[#64748B] flex items-center gap-1.5 px-1">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                  <span>Nenhuma foto anexada ainda. Toque nos botões acima para fotografar ou escolher da galeria.</span>
                </div>
              )}
            </div>

            {/* Observações do Técnico */}
            <div className="space-y-1">
              <label className="font-semibold text-slate-800 block">Observações do Atendimento</label>
              <textarea
                rows={2}
                placeholder="Descreva o que foi realizado, peças trocadas ou observações..."
                value={completionNotes}
                onChange={e => setCompletionNotes(e.target.value)}
                className="w-full p-2 bg-white border border-[#DDE3EA] rounded-md text-xs focus:outline-none focus:border-[#006282]"
              />
            </div>

            {/* Assinatura Digital Real (Canvas Touch/Mouse) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <PenTool className="w-3.5 h-3.5 text-[#006282]" />
                  <span>Assinatura do Cliente</span>
                </label>
                {clientSignature && (
                  <button
                    type="button"
                    onClick={handleClearSignature}
                    className="text-[11px] text-rose-600 font-semibold hover:underline cursor-pointer"
                  >
                    Limpar assinatura
                  </button>
                )}
              </div>
              <div className="border border-slate-300 rounded-lg bg-slate-50 p-2.5 space-y-2">
                <input
                  type="text"
                  placeholder="Nome completo de quem recebeu o atendimento..."
                  value={clientSignerName}
                  onChange={e => setClientSignerName(e.target.value)}
                  className="w-full p-2 bg-white border border-[#DDE3EA] rounded-md text-xs focus:outline-none focus:border-[#006282]"
                />
                <div className="relative bg-white border border-dashed border-slate-300 rounded-md overflow-hidden">
                  <canvas
                    ref={signatureCanvasRef}
                    width={360}
                    height={110}
                    onPointerDown={handlePointerDownSignature}
                    onPointerMove={handlePointerMoveSignature}
                    onPointerUp={handlePointerUpSignature}
                    onPointerLeave={handlePointerUpSignature}
                    className="w-full h-28 touch-none cursor-crosshair block"
                  />
                  {!clientSignature && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-slate-400 text-[11px]">
                      Assine com o dedo ou mouse aqui
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Botão de Finalização com Check-out Georreferenciado */}
            <div className="pt-2 pb-4">
              <button
                onClick={handleFinishWorkOrder}
                className="w-full py-3.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg shadow-md transition-colors flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>Concluir OS e Realizar Check-out</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg p-6 text-center text-slate-500 text-xs">
          Nenhuma ordem de serviço pendente para este técnico no momento.
        </div>
      )}

      {/* MODAL: TERMO DE CONSENTIMENTO DE GPS (LGPD) */}
      {isConsentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
              <div className="w-10 h-10 rounded-lg bg-[#E6F4F8] text-[#006282] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Aviso de Monitoramento GPS</h3>
                <span className="text-[10px] text-[#006282] da-tabular">Conformidade Legal & LGPD · Termo {GPS_LGPD_TERM_VERSION}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed max-h-60 overflow-y-auto pr-1">
              <p>
                Prezado(a) <strong>{currentTech.name}</strong>, ao iniciar sua jornada profissional no Doctor Água 360, seus dados de geolocalização serão coletados durante o horário autorizado para:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                <li>Roteirização e despacho de chamados técnicos próximos em São Luís;</li>
                <li>Registro auditável de check-in e check-out nos clientes;</li>
                <li>Segurança do profissional em deslocamento viário.</li>
              </ul>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 font-medium">
                <strong>Garantia de Privacidade:</strong> A coleta é <strong>interrompida imediatamente</strong> caso você faça uma pausa (almoço/descanso) ou ao encerrar sua jornada de trabalho.
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#DDE3EA] bg-slate-50 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={consentCheckbox}
                onChange={e => setConsentCheckbox(e.target.checked)}
                className="mt-0.5 rounded text-[#006282] focus:ring-[#006282]"
              />
              <span className="text-slate-800 font-semibold">
                Estou ciente e autorizo a coleta de geolocalização estritamente durante a minha jornada de trabalho.
              </span>
            </label>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsConsentModalOpen(false)}
                className="px-4 py-2 border border-[#DDE3EA] text-slate-700 rounded-lg hover:bg-slate-50 font-semibold text-xs"
              >
                Recusar
              </button>
              <button
                type="button"
                onClick={handleStartWorkdayConfirm}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold shadow-xs text-xs"
              >
                Confirmar e Iniciar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: PAUSA NA JORNADA (ALMOÇO) */}
      {isPauseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-sm w-full p-6 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Pause className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Registrar Pausa na Jornada</h3>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600">
                Ao pausar sua jornada, o rastreamento GPS será <strong>desativado</strong> até a retomada.
              </p>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Motivo do Intervalo:</label>
                <select
                  value={pauseReason}
                  onChange={e => setPauseReason(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-xs"
                >
                  <option value="Intervalo intrajornada para almoço e descanso">Intervalo para Almoço</option>
                  <option value="Pausa para abastecimento e manutenção preventiva">Abastecimento / Manutenção</option>
                  <option value="Aguardando liberação de novo lote de refis">Aguardando Insumos</option>
                  <option value="Descanso regulamentar">Descanso Regulamentar</option>
                </select>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setIsPauseModalOpen(false)}
                className="px-3.5 py-2 border border-[#DDE3EA] text-slate-700 rounded-lg hover:bg-slate-50 font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handlePauseWorkdayConfirm}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold shadow-xs"
              >
                Confirmar Pausa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REPORTAR OCORRÊNCIA EM CAMPO */}
      {isOccurrenceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-sm w-full p-6 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Registrar Atraso / Ocorrência</h3>
            </div>

            <form onSubmit={handleSubmitOccurrence} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tipo de Ocorrência:</label>
                <select
                  value={occurrenceType}
                  onChange={e => setOccurrenceType(e.target.value as OccurrenceType)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-white text-xs"
                >
                  <option value="TRANSITO_INTENSO">Trânsito Intenso / Obras</option>
                  <option value="CHUVA_TORRENCIAL">Chuva Forte / Alagamento</option>
                  <option value="CLIENTE_AUSENTE">Cliente Ausente no Local</option>
                  <option value="ENDERECO_NAO_ENCONTRADO">Endereço Incorreto</option>
                  <option value="PROBLEMA_MECANICO">Problema Mecânico na Moto/Carro</option>
                  <option value="FALTA_DE_PRESSAO">Falta de Pressão na Rede</option>
                  <option value="OUTRO">Outra Situação</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Atraso Estimado (min):</label>
                <input
                  type="number"
                  min="5"
                  step="5"
                  value={occurrenceDelay}
                  onChange={e => setOccurrenceDelay(parseInt(e.target.value))}
                  className="w-full p-2 border border-slate-300 rounded-lg da-tabular text-center"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Justificativa / Observação:</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Ex: Trânsito totalmente retido na rotatória do Calhau..."
                  value={occurrenceDesc}
                  onChange={e => setOccurrenceDesc(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-lg text-xs"
                ></textarea>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOccurrenceModalOpen(false)}
                  className="px-3.5 py-2 border border-[#DDE3EA] text-slate-700 rounded-lg hover:bg-slate-50 font-semibold text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold shadow-xs text-xs"
                >
                  Salvar Ocorrência
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
