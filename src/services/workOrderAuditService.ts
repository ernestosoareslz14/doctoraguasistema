import { Customer, WorkOrder } from '../types';

export interface ConferenceConfig {
  maxCheckInDistanceMeters: number; // padrão 300m
  minExecutionRatioOfAverage: number; // padrão 0.35 (35% da média)
}

export const DEFAULT_CONFERENCE_CONFIG: ConferenceConfig = {
  maxCheckInDistanceMeters: 300,
  minExecutionRatioOfAverage: 0.35,
};

export const AVERAGE_EXECUTION_MINUTES_BY_TYPE: Record<string, number> = {
  TROCA_REFIL: 35,
  INSTALACAO_PURIFICADOR: 60,
  INSTALACAO_NOVA: 60,
  HIGIENIZACAO_PREVENTIVA: 45,
  MANUTENCAO_CORRETIVA: 45,
  MANUTENCAO_PREVENTIVA: 40,
};

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // Raio da Terra em metros
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export interface WorkOrderEvidenceEvaluation {
  workOrderId: string;
  workOrderCode: string;
  score: number; // 0..5
  maxScore: 5;
  compliancePercent: number;
  evidences: {
    hasCheckInGps: boolean;
    hasCheckOut: boolean;
    hasPhotosBeforeAfter: boolean;
    hasCompletedChecklist: boolean;
    hasClientSignature: boolean;
  };
  checkInDistanceMeters: number | null;
  executionMinutes: number | null;
  expectedAverageMinutes: number;
  isSuspicious: boolean;
  suspiciousReasons: string[];
  conferenceStatus: 'PENDENTE_CONFERENCIA' | 'APROVADA' | 'CONTESTADA';
}

export function evaluateWorkOrderEvidence(
  order: WorkOrder,
  customer?: Customer | null,
  config: ConferenceConfig = DEFAULT_CONFERENCE_CONFIG
): WorkOrderEvidenceEvaluation {
  const photos = order.photos || [];
  const checklists = order.checklists || [];

  const hasCheckInGps =
    Boolean(order.checkInAt) &&
    typeof order.checkInLat === 'number' &&
    typeof order.checkInLng === 'number';
  const hasCheckOut = Boolean(order.checkOutAt || order.completedAt);
  const hasBefore = photos.some((p) => p.type === 'ANTES');
  const hasAfter = photos.some((p) => p.type === 'DEPOIS');
  const hasPhotosBeforeAfter = (hasBefore && hasAfter) || photos.length >= 2;
  const hasCompletedChecklist =
    checklists.length > 0 && checklists.every((c) => Boolean(c.isChecked));
  const hasClientSignature = Boolean(order.clientSignature || order.clientSignerName);

  const checks = [
    hasCheckInGps,
    hasCheckOut,
    hasPhotosBeforeAfter,
    hasCompletedChecklist,
    hasClientSignature,
  ];
  const score = checks.filter(Boolean).length;
  const compliancePercent = Math.round((score / 5) * 100);

  let checkInDistanceMeters: number | null = null;
  if (
    typeof order.checkInLat === 'number' &&
    typeof order.checkInLng === 'number' &&
    customer &&
    typeof customer.latitude === 'number' &&
    typeof customer.longitude === 'number'
  ) {
    checkInDistanceMeters = calculateDistanceMeters(
      order.checkInLat,
      order.checkInLng,
      customer.latitude,
      customer.longitude
    );
  }

  let executionMinutes: number | null =
    typeof order.serviceDurationMinutes === 'number' ? order.serviceDurationMinutes : null;
  if (executionMinutes === null && order.serviceStartedAt && (order.checkOutAt || order.completedAt)) {
    const end = new Date(order.checkOutAt || order.completedAt!).getTime();
    const start = new Date(order.serviceStartedAt).getTime();
    if (!Number.isNaN(end) && !Number.isNaN(start) && end >= start) {
      executionMinutes = Math.round((end - start) / 60000);
    }
  }

  const expectedAverageMinutes = AVERAGE_EXECUTION_MINUTES_BY_TYPE[order.type] || 40;
  const suspiciousReasons: string[] = [];

  if (
    checkInDistanceMeters !== null &&
    checkInDistanceMeters > config.maxCheckInDistanceMeters
  ) {
    suspiciousReasons.push(
      `Check-in realizado a ${checkInDistanceMeters} m do endereço do cliente (limite: ${config.maxCheckInDistanceMeters} m)`
    );
  }

  if (
    executionMinutes !== null &&
    executionMinutes < expectedAverageMinutes * config.minExecutionRatioOfAverage
  ) {
    suspiciousReasons.push(
      `Tempo de execução muito abaixo da média (${executionMinutes} min vs média de ${expectedAverageMinutes} min)`
    );
  }

  if (photos.length === 0) {
    suspiciousReasons.push('Ausência de fotos de evidência (antes/depois)');
  }

  if (!hasClientSignature) {
    suspiciousReasons.push('Ausência de assinatura digital do cliente');
  }

  return {
    workOrderId: order.id,
    workOrderCode: order.code,
    score,
    maxScore: 5,
    compliancePercent,
    evidences: {
      hasCheckInGps,
      hasCheckOut,
      hasPhotosBeforeAfter,
      hasCompletedChecklist,
      hasClientSignature,
    },
    checkInDistanceMeters,
    executionMinutes,
    expectedAverageMinutes,
    isSuspicious: suspiciousReasons.length > 0,
    suspiciousReasons,
    conferenceStatus: order.conferenceStatus || 'PENDENTE_CONFERENCIA',
  };
}
