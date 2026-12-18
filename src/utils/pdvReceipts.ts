import { jsPDF } from 'jspdf';
import { SaleRecord } from '../types';
import { CashClosingSummary } from '../services/pdvCashService';

export function buildSaleReceiptPdfDoc(sale: SaleRecord): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFillColor(0, 98, 130);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('DOCTOR AGUA 360 — COMPROVANTE DE VENDA PDV', 14, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Venda: ${sale.code} · Emitido em ${new Date(sale.createdAt).toLocaleString('pt-BR')}`, 14, 18);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Cliente: ${sale.customerName}`, 14, 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Operador/Vendedor: ${sale.sellerName || 'Balcão Matriz'}`, 14, 40);
  if (sale.customerDocument) {
    doc.text(`Documento: ${sale.customerDocument}`, 14, 46);
  }

  let y = 56;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, 182, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.text('Item / SKU', 16, y);
  doc.text('Qtd', 120, y);
  doc.text('Unit.', 142, y);
  doc.text('Subtotal', 170, y);
  y += 7;

  doc.setFont('helvetica', 'normal');
  for (const item of sale.items) {
    doc.text(`${item.name.slice(0, 48)} (${item.sku})`, 16, y);
    doc.text(String(item.quantity), 120, y);
    doc.text(`R$ ${item.unitPrice.toFixed(2)}`, 142, y);
    doc.text(`R$ ${(item.unitPrice * item.quantity).toFixed(2)}`, 170, y);
    y += 6;
  }

  y += 4;
  doc.line(14, y, 196, y);
  y += 7;
  doc.setFont('helvetica', 'bold');
  if ((sale.discount || 0) > 0) {
    doc.text(`Desconto: R$ ${(sale.discount || 0).toFixed(2)}`, 14, y);
    y += 6;
  }
  doc.setFontSize(12);
  doc.text(`TOTAL PAGO: R$ ${sale.totalAmount.toFixed(2)}`, 14, y);
  y += 8;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  const payDesc =
    sale.payments && sale.payments.length > 0
      ? sale.payments
          .map(
            (p) =>
              `${p.method}: R$ ${p.amount.toFixed(2)}${p.installments && p.installments > 1 ? ` (${p.installments}x)` : ''}`
          )
          .join(' | ')
      : sale.paymentMethod;
  doc.text(`Pagamentos: ${payDesc}`, 14, y);
  if ((sale.changeAmount || 0) > 0) {
    y += 6;
    doc.text(`Troco devolvido: R$ ${(sale.changeAmount || 0).toFixed(2)}`, 14, y);
  }

  return doc;
}

export function downloadSaleReceiptPdf(sale: SaleRecord) {
  const doc = buildSaleReceiptPdfDoc(sale);
  doc.save(`comprovante-${sale.code}.pdf`);
}

export function buildThermal80mmHtml(sale: SaleRecord): string {
  const payRows =
    sale.payments && sale.payments.length > 0
      ? sale.payments
          .map(
            (p) =>
              `<div><span>${p.method}${p.installments && p.installments > 1 ? ` (${p.installments}x)` : ''}</span><span>R$ ${p.amount.toFixed(2)}</span></div>`
          )
          .join('')
      : `<div><span>${sale.paymentMethod}</span><span>R$ ${sale.totalAmount.toFixed(2)}</span></div>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Cupom ${sale.code}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  body { font-family: 'Courier New', monospace; font-size: 11px; width: 72mm; margin: 0 auto; color: #000; }
  h2 { text-align: center; font-size: 13px; margin: 0 0 2px; }
  .center { text-align: center; }
  .line { border-top: 1px dashed #000; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; gap: 6px; margin: 2px 0; }
  .bold { font-weight: bold; }
</style>
</head>
<body>
  <h2>DOCTOR AGUA 360</h2>
  <div class="center">Sao Luis - MA · Cupom Nao Fiscal</div>
  <div class="line"></div>
  <div><strong>Venda:</strong> ${sale.code}</div>
  <div><strong>Data:</strong> ${new Date(sale.createdAt).toLocaleString('pt-BR')}</div>
  <div><strong>Cliente:</strong> ${sale.customerName}</div>
  <div><strong>Operador:</strong> ${sale.sellerName || 'Balcao'}</div>
  <div class="line"></div>
  ${sale.items
    .map(
      (it) =>
        `<div>${it.name}</div><div class="row"><span>${it.quantity} x R$ ${it.unitPrice.toFixed(2)}</span><span>R$ ${(it.quantity * it.unitPrice).toFixed(2)}</span></div>`
    )
    .join('')}
  <div class="line"></div>
  ${(sale.discount || 0) > 0 ? `<div class="row"><span>Desconto</span><span>- R$ ${(sale.discount || 0).toFixed(2)}</span></div>` : ''}
  <div class="row bold"><span>TOTAL</span><span>R$ ${sale.totalAmount.toFixed(2)}</span></div>
  <div class="line"></div>
  <div class="bold">Pagamentos:</div>
  ${payRows.replace(/<div>/g, '<div class="row">')}
  ${(sale.changeAmount || 0) > 0 ? `<div class="row"><span>Troco</span><span>R$ ${(sale.changeAmount || 0).toFixed(2)}</span></div>` : ''}
  <div class="line"></div>
  <div class="center">Obrigado pela preferencia!</div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;
}

export function printThermal80mmReceipt(sale: SaleRecord) {
  const html = buildThermal80mmHtml(sale);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
  }
  setTimeout(() => {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  }, 4000);
}

export function buildCashClosingPdfDoc(summary: CashClosingSummary): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { session } = summary;

  doc.setFillColor(0, 59, 79);
  doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('DOCTOR AGUA 360 — RELATORIO DE FECHAMENTO DE CAIXA', 14, 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Caixa: ${session.code} · Unidade: ${session.unitName}`, 14, 18);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  let y = 34;
  doc.text(`Abertura: ${new Date(session.openedAt).toLocaleString('pt-BR')} por ${session.openedByUserName}`, 14, y);
  y += 6;
  doc.text(
    `Fechamento: ${session.closedAt ? new Date(session.closedAt).toLocaleString('pt-BR') : '-'} por ${session.closedByUserName || '-'}`,
    14,
    y
  );
  y += 10;

  doc.setFont('helvetica', 'bold');
  doc.text('Resumo por Forma de Pagamento (Vendas Validas):', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  for (const [method, val] of Object.entries(summary.byMethod)) {
    doc.text(`- ${method}: R$ ${val.toFixed(2)}`, 18, y);
    y += 5;
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.text(`Total Vendas Validas (${summary.salesCount}): R$ ${summary.totalGrossSales.toFixed(2)}`, 14, y);
  y += 6;
  doc.text(`Vendas Canceladas no Turno: ${summary.cancelledCount}`, 14, y);
  y += 6;
  doc.text(`Troco Inicial: R$ ${session.openingAmount.toFixed(2)} | Suprimentos: R$ ${summary.totalSupplies.toFixed(2)} | Sangrias: R$ ${summary.totalWithdrawals.toFixed(2)}`, 14, y);
  y += 8;

  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 5, 182, 22, 'F');
  doc.text(`Valor Esperado em Caixa (Dinheiro): R$ ${summary.expectedCashAmount.toFixed(2)}`, 18, y);
  y += 6;
  doc.text(`Valor Contado no Fechamento: R$ ${summary.countedCashAmount.toFixed(2)}`, 18, y);
  y += 6;
  doc.text(`Diferenca Apurada: R$ ${summary.differenceAmount.toFixed(2)}`, 18, y);
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.text(`Justificativa: ${session.closingJustification || 'Sem divergencias.'}`, 14, y);

  return doc;
}

export function downloadCashClosingPdf(summary: CashClosingSummary) {
  const doc = buildCashClosingPdfDoc(summary);
  doc.save(`fechamento-caixa-${summary.session.code}.pdf`);
}
