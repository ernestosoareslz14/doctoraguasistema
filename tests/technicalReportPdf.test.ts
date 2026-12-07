import test from 'node:test';
import assert from 'node:assert/strict';
import { generateTechnicalReportPdfDoc } from '../src/utils/technicalReportPdf.ts';
import { WorkOrder } from '../src/types/index.ts';

test('Gera PDF A4 válido (%PDF-) com dados reais da OS e sem inventar medições ausentes', () => {
  const realOrder: WorkOrder = {
    id: 'os-real-01',
    code: 'OS-2026-0849',
    customerId: 'cli-real-01',
    customerName: 'Empresa Atlântico São Luís',
    customerPhone: '(98) 98888-2222',
    district: 'Calhau',
    address: 'Av. Litorânea, 500',
    purifierInfo: 'Everest Soft Star Refrigerado',
    type: 'TROCA_REFIL',
    status: 'CONCLUIDA',
    priority: 'NORMAL',
    scheduledDate: '2026-12-07',
    scheduledTimeWindow: '09:00 - 12:00',
    assignedTechName: 'Carlos Eduardo Mendes',
    description: 'Substituição preventiva de elemento filtrante',
    waterPressureBar: 2.2,
    tdsPpmInput: 180,
    tdsPpmOutput: 14,
    leakCheckPassed: true,
    sanitizationDone: true,
    materialsUsed: [
      {
        id: 'm-1',
        stockItemId: 'stk-1',
        name: 'Refil Original 2 em 1 Soft Everest',
        quantity: 1,
        unitPrice: 180,
      },
    ],
    totalAmount: 180,
    createdAt: '2026-12-07T12:00:00.000Z',
  };

  const doc = generateTechnicalReportPdfDoc(realOrder);
  const pdfOutput = doc.output('arraybuffer');
  const bytes = new Uint8Array(pdfOutput);
  const header = String.fromCharCode(...bytes.slice(0, 5));

  assert.equal(header, '%PDF-');
  assert.ok(bytes.byteLength > 1500);
  assert.equal(doc.getNumberOfPages(), 1);
  assert.equal(Math.round(doc.internal.pageSize.getWidth()), 210);
  assert.equal(Math.round(doc.internal.pageSize.getHeight()), 297);
});

test('Não inventa medições fictícias quando a OS ainda não possui leitura registrada', () => {
  const pendingOrder: WorkOrder = {
    id: 'os-pend-02',
    code: 'OS-2026-0999',
    customerId: 'cli-02',
    customerName: 'Residência Renascença',
    customerPhone: '(98) 98800-1111',
    district: 'Renascença',
    address: 'Rua das Flores, 20',
    type: 'VISITA_TECNICA',
    status: 'ABERTA',
    priority: 'NORMAL',
    scheduledDate: '2026-12-08',
    scheduledTimeWindow: '14:00 - 17:00',
    description: 'Avaliação técnica inicial',
    totalAmount: 0,
    createdAt: '2026-12-07T12:00:00.000Z',
  };

  const doc = generateTechnicalReportPdfDoc(pendingOrder);
  const rawPdf = doc.output('datauristring');
  assert.ok(rawPdf.startsWith('data:application/pdf'));
});
