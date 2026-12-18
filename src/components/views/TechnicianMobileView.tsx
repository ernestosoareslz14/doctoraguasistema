import React, { useState, useEffect } from 'react';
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
  RefreshCw
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { OccurrenceType, WorkOrderStatus } from '../../types';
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
    completeWorkOrderWithFullData, 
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
  
  // OS deste técnico
  const myOrders = workOrders.filter(o => o.assignedTechId === currentTech.id);
  const activeOrder = myOrders.find(o => o.status === 'EM_ATENDIMENTO' || o.status === 'EM_DESLOCAMENTO' || o.status === 'PAUSADA') || myOrders[0];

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

  // Estado do Laudo e Execução da OS
  const [pressure, setPressure] = useState<number>(activeOrder?.waterPressureBar || 2.4);
  const [tdsIn, setTdsIn] = useState<number>(activeOrder?.tdsPpmInput || 188);
  const [tdsOut, setTdsOut] = useState<number>(activeOrder?.tdsPpmOutput || 16);
  const [leakChecked, setLeakChecked] = useState<boolean>(activeOrder?.leakCheckPassed ?? true);
  const [sanitized, setSanitized] = useState<boolean>(activeOrder?.sanitizationDone ?? true);
  const [photoBeforeUploaded, setPhotoBeforeUploaded] = useState<boolean>(true);
  const [photoAfterUploaded, setPhotoAfterUploaded] = useState<boolean>(true);
  const [clientSignerName, setClientSignerName] = useState<string>(activeOrder?.clientSignerName || '');
  const [clientSignature, setClientSignature] = useState<string>(activeOrder?.clientSignature || '');
  const [completionNotes, setCompletionNotes] = useState<string>('Substituição do refil e teste de pureza realizados com total conformidade.');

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

  // Triangulação de 4 Camadas de Evidência (Não utilizar GPS isoladamente)
  const isGpsVerified = !!activeOrder?.checkInAt;
  const isChecklistVerified = leakChecked && sanitized;
  const isPhotosVerified = photoBeforeUploaded && photoAfterUploaded;
  const isSignatureVerified = !!clientSignature || !!clientSignerName;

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

  const handleFinishWorkOrder = () => {
    if (!activeOrder) return;

    if (!isWorkdayActive) {
      showToast('Atenção: Inicie sua jornada de trabalho antes de concluir ordens de serviço.', 'alert');
      return;
    }

    const completionData = {
      waterPressureBar: Number(pressure),
      tdsPpmInput: Number(tdsIn),
      tdsPpmOutput: Number(tdsOut),
      leakCheckPassed: leakChecked,
      sanitizationDone: sanitized,
      signerName: clientSignerName || activeOrder.customerName,
      signature: clientSignature || `Assinatura digital coletada em tela por ${clientSignerName || activeOrder.customerName}`,
      completionNotes,
    };

    if (!isConnectionOnline) {
      const enqueued = enqueueOfflineEvent(offlineQueue, {
        idempotencyKey: `complete-${activeOrder.id}`,
        actionType: 'WORK_ORDER_COMPLETE',
        workOrderId: activeOrder.id,
        workOrderCode: activeOrder.code,
        payload: {
          techId: currentTech.id,
          lat: currentTech.latitude,
          lng: currentTech.longitude,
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

    // Registrar Check-out com coordenadas
    registerWorkOrderCheckOut(activeOrder.id, currentTech.id, {
      lat: currentTech.latitude,
      lng: currentTech.longitude,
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

      {/* 3. Cartão da Ordem de Serviço em Atendimento */}
      {activeOrder ? (
        <div className="bg-white rounded-lg border border-[#DDE3EA] shadow-md overflow-hidden space-y-4">
          {/* Header da OS */}
          <div className="bg-gradient-to-r from-cyan-900 to-slate-900 text-white p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="da-tabular text-xs font-bold text-cyan-300">{activeOrder.code}</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#006282]/20 text-cyan-200 border border-cyan-400/30">
                {activeOrder.status.replace(/_/g, ' ')}
              </span>
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{activeOrder.customerName}</h2>
              <div className="text-xs text-cyan-200/90 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
                <span className="truncate">{activeOrder.district} · {activeOrder.address}</span>
              </div>
            </div>
          </div>

          {/* Ações Rápidas de Campo (Ligar / Rota Waze / Reportar Ocorrência) */}
          <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100 bg-slate-50/70 text-[11px] text-center">
            <a
              href={`tel:${activeOrder.customerPhone}`}
              className="py-2.5 px-2 flex items-center justify-center gap-1 font-semibold text-slate-700 hover:text-[#006282]"
            >
              <Phone className="w-3.5 h-3.5 text-[#006282]" />
              <span>Ligar</span>
            </a>
            <div className="py-2.5 px-2 flex items-center justify-center gap-1 font-semibold text-slate-700">
              <Navigation className="w-3.5 h-3.5 text-[#006282]" />
              <span>Navegar</span>
            </div>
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
                  onClick={() => registerWorkOrderCheckIn(activeOrder.id, currentTech.id, {
                    lat: currentTech.latitude,
                    lng: currentTech.longitude,
                    district: activeOrder.district,
                  })}
                  className={`py-2 px-2.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    activeOrder.status === 'EM_ATENDIMENTO'
                      ? 'bg-cyan-700 text-white'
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
                    value={pressure}
                    onChange={e => setPressure(parseFloat(e.target.value))}
                    className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-center da-tabular font-bold text-slate-800 focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">TDS Entrada</label>
                  <input
                    type="number"
                    value={tdsIn}
                    onChange={e => setTdsIn(parseInt(e.target.value))}
                    className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-center da-tabular font-bold text-slate-800 focus:ring-1 focus:ring-[#006282]"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-500 block mb-1">TDS Saída Pura</label>
                  <input
                    type="number"
                    value={tdsOut}
                    onChange={e => setTdsOut(parseInt(e.target.value))}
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

            {/* Fotos Antes e Depois */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPhotoBeforeUploaded(!photoBeforeUploaded)}
                className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors ${
                  photoBeforeUploaded ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-white text-slate-700 border-[#DDE3EA]'
                }`}
              >
                <Camera className="w-4 h-4 text-[#006282]" />
                <span className="text-[10px] font-bold">Foto Antes (Refil Velho)</span>
                <span className="text-[9px] text-slate-500">{photoBeforeUploaded ? '✓ Anexada' : '+ Fotografar'}</span>
              </button>

              <button
                type="button"
                onClick={() => setPhotoAfterUploaded(!photoAfterUploaded)}
                className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors ${
                  photoAfterUploaded ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-white text-slate-700 border-[#DDE3EA]'
                }`}
              >
                <Camera className="w-4 h-4 text-emerald-600" />
                <span className="text-[10px] font-bold">Foto Depois (Instalado)</span>
                <span className="text-[9px] text-slate-500">{photoAfterUploaded ? '✓ Anexada' : '+ Fotografar'}</span>
              </button>
            </div>

            {/* Assinatura Digital do Cliente */}
            <div className="space-y-1.5">
              <label className="font-semibold text-slate-800 flex items-center gap-1.5">
                <PenTool className="w-3.5 h-3.5 text-[#006282]" />
                <span>Assinatura Digital de Quem Recebeu o Atendimento</span>
              </label>
              <div className="border border-slate-300 rounded-lg bg-slate-50 p-3 space-y-2">
                <input
                  type="text"
                  placeholder="Nome do cliente por extenso..."
                  value={clientSignerName}
                  onChange={e => setClientSignerName(e.target.value)}
                  className="w-full p-2 bg-white border border-[#DDE3EA] rounded-lg text-xs focus:ring-1 focus:ring-[#006282]"
                />
                <div 
                  onClick={() => setClientSignature(`Assinado digitalmente por ${clientSignerName || activeOrder.customerName}`)}
                  className="h-16 border-2 border-dashed border-slate-300 rounded-lg flex items-center justify-center text-slate-400 text-[11px] bg-white cursor-pointer hover:bg-[#E6F4F8]/30"
                >
                  {clientSignature ? (
                    <span className="font-serif italic font-bold text-slate-800 text-sm">{clientSignature}</span>
                  ) : (
                    '[ Toque aqui para coletar a assinatura touch do cliente ]'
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
