import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistanceMeters,
  evaluateWorkOrderEvidence,
} from '../src/services/workOrderAuditService.ts';
import {
  generateTechnicalReportPdfDoc,
} from '../src/utils/technicalReportPdf.ts';
import {
  tryRegisterAiUsage,
  buildLast6MonthsAiHistory,
} from '../src/services/aiQuotaService.ts';
import type {
  AiQuotaConfig,
  AiUsageRecord,
  Customer,
  WorkOrder,
} from '../src/types/index.ts';

const customer: Customer = {
  id: 'cli-conf-1',
  name: 'Condomínio Renascença',
  document: '11.222.333/0001-81',
  phone: '(98) 98800-0001',
  type: 'PESSOA_JURIDICA',
  zipCode: '65075-000',
  street: 'Av. Colares Moreira',
  number: '100',
  district: 'Jardim Renascença',
  city: 'São Luís',
  state: 'MA',
  latitude: -2.5028,
  longitude: -44.2789,
  status: 'ATIVO',
  activePurifiersCount: 1,
  createdAt: '2026-01-01',
};

test('Conferência de OS: calcula score 5/5, distância GPS e sinaliza OS suspeita (>300m, tempo baixo, sem fotos/assinatura)', () => {
  const validOrder: WorkOrder = {
    id: 'os-ok',
    code: 'OS-2026-8001',
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    district: customer.district,
    address: customer.street,
    type: 'TROCA_REFIL',
    status: 'CONCLUIDA',
    priority: 'ALTA',
    scheduledDate: '2026-12-09',
    scheduledTimeWindow: '09:00',
    checkInAt: '2026-12-09T09:00:00.000Z',
    checkInLat: -2.5029, // ~11m de distância
    checkInLng: -44.2789,
    serviceStartedAt: '2026-12-09T09:05:00.000Z',
    checkOutAt: '2026-12-09T09:40:00.000Z',
    completedAt: '2026-12-09T09:40:00.000Z',
    serviceDurationMinutes: 35,
    description: 'Troca preventiva',
    totalAmount: 145,
    createdAt: '2026-12-09T08:00:00.000Z',
    photos: [
      { id: 'p1', url: 'https://exemplo.com/antes.jpg', type: 'ANTES', caption: 'Antes' },
      { id: 'p2', url: 'https://exemplo.com/depois.jpg', type: 'DEPOIS', caption: 'Depois' },
    ],
    checklists: [{ id: 'c1', label: 'Estanqueidade', isChecked: true }],
    clientSignerName: 'Síndico',
    clientSignature: 'Assinatura digital',
  };

  const okEval = evaluateWorkOrderEvidence(validOrder, customer);
  assert.equal(okEval.score, 5);
  assert.equal(okEval.isSuspicious, false);
  assert.ok((okEval.checkInDistanceMeters ?? 999) < 50);

  // PDF inclui fotos, checklist e assinatura
  const pdfDoc = generateTechnicalReportPdfDoc(validOrder);
  const pdfBytes = pdfDoc.output('arraybuffer');
  const pdfHeader = new TextDecoder().decode(new Uint8Array(pdfBytes).slice(0, 5));
  assert.equal(pdfHeader, '%PDF-');

  // OS suspeita: check-in a ~2km, duração 5 min, sem fotos e sem assinatura
  const suspiciousOrder: WorkOrder = {
    ...validOrder,
    id: 'os-susp',
    code: 'OS-2026-8002',
    checkInLat: -2.5200, // ~1900m de distância
    checkInLng: -44.2789,
    serviceDurationMinutes: 5,
    photos: [],
    clientSignature: undefined,
    clientSignerName: undefined,
  };
  const suspEval = evaluateWorkOrderEvidence(suspiciousOrder, customer);
  assert.equal(suspEval.isSuspicious, true);
  assert.ok((suspEval.checkInDistanceMeters ?? 0) > 300);
  assert.equal(suspEval.suspiciousReasons.length, 4);
  assert.ok(calculateDistanceMeters(-2.5028, -44.2789, -2.5200, -44.2789) > 1500);
});

test('Franquia de IA: separa DoctorBot e Assistente, alerta em 80% e 100%, configura bloqueio e gera histórico de 6 meses', () => {
  const refDate = new Date('2026-12-09T14:00:00.000Z');
  const configAllowOverflow: AiQuotaConfig = {
    monthlyTokenLimit: 1000,
    monthlyInteractionLimit: 10,
    overflowBehavior: 'CONTINUAR_E_REGISTRAR',
  };

  let records: AiUsageRecord[] = [];
  // 1) DoctorBot usa 500 tokens (50%)
  const r1 = tryRegisterAiUsage({
    records,
    config: configAllowOverflow,
    channel: 'DOCTORBOT',
    tokensUsed: 500,
    referenceDate: refDate,
  });
  assert.equal(r1.allowed, true);
  assert.equal(r1.summary.alertLevel, 'NORMAL');
  records = r1.records;

  // 2) Assistente Gerencial usa 350 tokens (total 850 = 85% -> ALERTA_80)
  const r2 = tryRegisterAiUsage({
    records,
    config: configAllowOverflow,
    channel: 'ASSISTENTE_GERENCIAL',
    tokensUsed: 350,
    referenceDate: refDate,
  });
  assert.equal(r2.allowed, true);
  assert.equal(r2.summary.alertLevel, 'ALERTA_80');
  assert.equal(r2.summary.doctorBotTokens, 500);
  assert.equal(r2.summary.assistantTokens, 350);
  records = r2.records;

  // 3) Estoura 100% (total 1100 tokens -> ESTOURADA_100, mas continua e registra excedente = 100)
  const r3 = tryRegisterAiUsage({
    records,
    config: configAllowOverflow,
    channel: 'DOCTORBOT',
    tokensUsed: 250,
    referenceDate: refDate,
  });
  assert.equal(r3.allowed, true);
  assert.equal(r3.summary.alertLevel, 'ESTOURADA_100');
  assert.equal(r3.summary.overageTokens, 100);
  records = r3.records;

  // 4) Quando comportamento for LIMITAR_BLOQUEAR, bloqueia nova interação
  const r4Blocked = tryRegisterAiUsage({
    records,
    config: { ...configAllowOverflow, overflowBehavior: 'LIMITAR_BLOQUEAR' },
    channel: 'ASSISTENTE_GERENCIAL',
    tokensUsed: 100,
    referenceDate: refDate,
  });
  assert.equal(r4Blocked.allowed, false);

  // Histórico dos últimos 6 meses
  const history6m = buildLast6MonthsAiHistory(records, refDate);
  assert.equal(history6m.length, 6);
  assert.equal(history6m[5].monthKey, '2026-12');
  assert.equal(history6m[5].totalTokens, 1100);
});
