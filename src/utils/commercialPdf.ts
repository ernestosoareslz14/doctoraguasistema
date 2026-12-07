import { jsPDF } from 'jspdf';
import { CommercialQuote } from '../types';

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(val);
}

export function generateQuotePdfDoc(quote: CommercialQuote): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(0, 98, 130);
  doc.text('DOCTOR ÁGUA', margin, y + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Proposta Comercial · São Luís – MA', margin, y + 11);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text(`PROPOSTA ${quote.code}`, pageWidth - margin, y + 6, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Válida até: ${quote.validUntil}`, pageWidth - margin, y + 11, { align: 'right' });

  y += 18;
  doc.setDrawColor(0, 98, 130);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Cliente: ${quote.customerName}`, margin, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Contato: ${quote.customerPhone || 'Não informado'}   |   Status: ${quote.status}`, margin, y);
  y += 9;

  const items =
    quote.items && quote.items.length > 0
      ? quote.items
      : [
          {
            id: 'item-1',
            name: `${quote.brand ? quote.brand + ' ' : ''}${quote.purifierModel}`,
            kind: 'PRODUTO' as const,
            quantity: quote.quantity || 1,
            unitPrice: quote.totalValue || quote.totalAmount || 0,
            totalPrice: quote.totalValue || quote.totalAmount || 0,
          },
        ];

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Produto / Serviço', margin + 3, y + 4.8);
  doc.text('Qtd', margin + contentWidth - 45, y + 4.8, { align: 'right' });
  doc.text('Total', margin + contentWidth - 3, y + 4.8, { align: 'right' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  items.forEach((it) => {
    doc.text(it.name.slice(0, 62), margin + 3, y + 5);
    doc.text(`${it.quantity}`, margin + contentWidth - 45, y + 5, { align: 'right' });
    doc.text(formatCurrency(it.totalPrice), margin + contentWidth - 3, y + 5, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 7, margin + contentWidth, y + 7);
    y += 7;
  });

  y += 8;
  const total = quote.totalValue || quote.totalAmount || 0;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(0, 98, 130);
  doc.text(`VALOR TOTAL: ${formatCurrency(total)}`, pageWidth - margin, y, { align: 'right' });

  if (quote.discountPercent && quote.discountPercent > 0) {
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Desconto aplicado: ${quote.discountPercent}%`, pageWidth - margin, y, { align: 'right' });
  }

  if (quote.notes) {
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Condições e Observações:', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(doc.splitTextToSize(quote.notes, contentWidth), margin, y);
  }

  return doc;
}

export function downloadQuotePdf(quote: CommercialQuote): void {
  const doc = generateQuotePdfDoc(quote);
  const safeCode = quote.code.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Proposta_${safeCode}.pdf`);
}

export function generateSellerPerformanceReportPdfDoc(params: {
  sellerName: string;
  periodLabel: string;
  dailyTarget: number;
  soldToday: number;
  monthlyTarget: number;
  soldThisMonth: number;
  completedSalesCount: number;
  averageTicket: number;
  conversionRate: number;
  ticketsCount: number;
}): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = margin;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(0, 98, 130);
  doc.text('DOCTOR ÁGUA — RELATÓRIO DE DESEMPENHO COMERCIAL', margin, y + 6);
  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Vendedor: ${params.sellerName}   |   Período: ${params.periodLabel}`, margin, y);
  y += 5;
  doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, margin, y);

  y += 7;
  doc.setDrawColor(0, 98, 130);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  const rows = [
    ['Meta Diária', formatCurrency(params.dailyTarget)],
    ['Vendido Hoje', formatCurrency(params.soldToday)],
    ['Meta Mensal', formatCurrency(params.monthlyTarget)],
    ['Faturamento Acumulado no Mês', formatCurrency(params.soldThisMonth)],
    ['Vendas Concluídas', `${params.completedSalesCount} vendas`],
    ['Ticket Médio', formatCurrency(params.averageTicket)],
    ['Taxa de Conversão de Orçamentos', `${params.conversionRate}%`],
    ['Atendimentos Realizados', `${params.ticketsCount} atendimentos`],
  ];

  rows.forEach(([label, val]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(label, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(0, 98, 130);
    doc.text(val, pageWidth - margin, y, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + 3, pageWidth - margin, y + 3);
    y += 9;
  });

  return doc;
}

export function downloadSellerPerformanceReportPdf(
  params: Parameters<typeof generateSellerPerformanceReportPdfDoc>[0]
): void {
  const doc = generateSellerPerformanceReportPdfDoc(params);
  doc.save(`Relatorio_Desempenho_${params.sellerName.replace(/\s+/g, '_')}.pdf`);
}
