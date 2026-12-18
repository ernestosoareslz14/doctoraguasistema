import { jsPDF } from 'jspdf';
import { ProfitabilityReportResult } from '../services/serviceProfitabilityService';

export function buildProfitabilityExcelCsv(report: ProfitabilityReportResult): string {
  const headers = [
    'OS',
    'Data Conclusao',
    'Cliente',
    'Tecnico',
    'Bairro',
    'Regiao',
    'Tipo Servico',
    'Faturamento (R$)',
    'Recebimento Efetivo (R$)',
    'A Receber (R$)',
    'Custo Materiais Realizado (R$)',
    'Custo Mao de Obra Estimado (R$)',
    'Custo Deslocamento/Combustivel (R$)',
    'Custo Operacional Total (R$)',
    'Margem Caixa Realizada (R$)',
    'Margem Contribuicao Estimada (R$)',
    'Margem (%)',
    'Classificacao',
  ];

  const rows = report.items.map((i) => [
    i.workOrderCode,
    i.completedDate,
    i.customerName,
    i.technicianName,
    i.district,
    i.region,
    i.serviceType,
    i.billedRevenue.toFixed(2).replace('.', ','),
    i.receivedRevenue.toFixed(2).replace('.', ','),
    i.pendingRevenue.toFixed(2).replace('.', ','),
    i.materialsCost.toFixed(2).replace('.', ','),
    i.laborCost.toFixed(2).replace('.', ','),
    i.travelCost.toFixed(2).replace('.', ','),
    i.totalOperationalCost.toFixed(2).replace('.', ','),
    i.realizedCashMargin.toFixed(2).replace('.', ','),
    i.estimatedContributionMargin.toFixed(2).replace('.', ','),
    `${i.estimatedMarginPercent.toFixed(1).replace('.', ',')}%`,
    i.marginClassification,
  ]);

  return '\uFEFF' + [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n');
}

export function downloadProfitabilityExcel(report: ProfitabilityReportResult) {
  const csv = buildProfitabilityExcelCsv(report);
  const blob = new Blob([csv], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rentabilidade-os-doctor-agua-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildProfitabilityPdfDoc(report: ProfitabilityReportResult): jsPDF {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  // Cabeçalho institucional Doctor Água
  doc.setFillColor(0, 98, 130);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('DOCTOR AGUA 360 — RENTABILIDADE POR ORDEM DE SERVICO', 14, 11);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Emitido em ${new Date().toLocaleString('pt-BR')} · Parametros: MO R$ ${report.parametersUsed.laborHourlyRate.toFixed(2)}/h | Deslocamento R$ ${report.parametersUsed.fuelCostPerKm.toFixed(2)}/km`,
    14,
    17
  );

  // Resumo
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `OS Concluidas: ${report.summary.totalOrders}   |   Faturado: R$ ${report.summary.billedRevenue.toFixed(2)}   |   Recebido (Caixa): R$ ${report.summary.receivedRevenue.toFixed(2)}   |   Custo Operacional: R$ ${report.summary.totalOperationalCost.toFixed(2)}   |   Margem Estimada: R$ ${report.summary.estimatedContributionMargin.toFixed(2)} (${report.summary.estimatedMarginPercent.toFixed(1)}%)`,
    14,
    30
  );

  let y = 38;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, 269, 7, 'F');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  const cols = [14, 38, 84, 118, 146, 174, 200, 226, 254];
  doc.text('OS', cols[0], y);
  doc.text('Cliente', cols[1], y);
  doc.text('Tecnico', cols[2], y);
  doc.text('Faturado', cols[3], y);
  doc.text('Recebido', cols[4], y);
  doc.text('Mat.(Real)', cols[5], y);
  doc.text('MO+Desl(Est)', cols[6], y);
  doc.text('Margem Est.', cols[7], y);
  doc.text('Classificacao', cols[8], y);

  y += 6;
  doc.setFont('helvetica', 'normal');
  for (const item of report.items.slice(0, 22)) {
    if (y > 190) {
      doc.addPage();
      y = 20;
    }
    doc.text(item.workOrderCode, cols[0], y);
    doc.text(item.customerName.slice(0, 24), cols[1], y);
    doc.text(item.technicianName.slice(0, 18), cols[2], y);
    doc.text(`R$ ${item.billedRevenue.toFixed(2)}`, cols[3], y);
    doc.text(`R$ ${item.receivedRevenue.toFixed(2)}`, cols[4], y);
    doc.text(`R$ ${item.materialsCost.toFixed(2)}`, cols[5], y);
    doc.text(`R$ ${(item.laborCost + item.travelCost).toFixed(2)}`, cols[6], y);
    doc.text(`R$ ${item.estimatedContributionMargin.toFixed(2)}`, cols[7], y);
    doc.text(item.hasUnknownCosts ? 'Est.(Pend.)' : item.isNegativeMargin ? 'NEGATIVA' : 'Estimada', cols[8], y);
    y += 6;
  }

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Nota de Conformidade: Faturamento e Recebimento sao apurados separadamente. Margens com custos desconhecidos ou baseadas em parametros nao sao definitivas.',
    14,
    202
  );

  return doc;
}

export function downloadProfitabilityPdf(report: ProfitabilityReportResult) {
  const doc = buildProfitabilityPdfDoc(report);
  doc.save(`rentabilidade-os-doctor-agua-${new Date().toISOString().slice(0, 10)}.pdf`);
}
