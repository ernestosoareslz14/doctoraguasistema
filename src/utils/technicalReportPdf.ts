import { jsPDF } from 'jspdf';
import { WorkOrder } from '../types';

function formatCurrency(val: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(val);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function imageUrlToDataUrl(url: string): Promise<string | undefined> {
  if (!url) return undefined;
  if (url.startsWith('data:image/')) return url;
  if (typeof fetch === 'undefined' || typeof FileReader === 'undefined') return undefined;

  try {
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const blob = await res.blob();
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

/**
 * Gera documento jsPDF em formato A4 contendo exclusivamente dados reais da OS.
 */
export function generateTechnicalReportPdfDoc(
  order: WorkOrder,
  options?: { logoDataUrl?: string }
): jsPDF {
  if (!order || !order.code) {
    throw new Error('Ordem de serviço inválida para geração do laudo.');
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 20) {
      doc.addPage();
      y = margin;
    }
  };

  // 1. Cabeçalho Institucional Doctor Água
  if (options?.logoDataUrl) {
    try {
      doc.addImage(options.logoDataUrl, 'PNG', margin, y, 36, 17);
    } catch {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(0, 98, 130);
      doc.text('DOCTOR ÁGUA', margin, y + 7);
    }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(0, 98, 130);
    doc.text('DOCTOR ÁGUA', margin, y + 7);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Soluções em Purificação de Água · São Luís – MA', margin, y + 21);

  // Dados da OS à direita
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(`LAUDO TÉCNICO · ${order.code}`, pageWidth - margin, y + 6, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Emitido em: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    pageWidth - margin,
    y + 12,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 98, 130);
  doc.text(
    `Status: ${order.status.replace(/_/g, ' ')}`,
    pageWidth - margin,
    y + 18,
    { align: 'right' }
  );

  y += 26;
  doc.setDrawColor(0, 98, 130);
  doc.setLineWidth(0.6);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // 2. Dados do Cliente, Equipamento e Atendimento
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('1. IDENTIFICAÇÃO DO ATENDIMENTO', margin, y);
  y += 4;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'FD');

  const col1X = margin + 4;
  const col2X = margin + contentWidth / 2 + 2;

  const drawField = (label: string, value: string, x: number, fy: number, maxW = 82) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, fy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    const lines = doc.splitTextToSize(value || 'Não informado', maxW);
    doc.text(lines[0], x, fy + 4.2);
  };

  drawField('CLIENTE', order.customerName, col1X, y + 6);
  drawField('TELEFONE', order.customerPhone || 'Não informado', col2X, y + 6);
  drawField(
    'ENDEREÇO / BAIRRO',
    `${order.address || 'Não informado'} · ${order.district || ''}`,
    col1X,
    y + 16
  );
  drawField(
    'TÉCNICO RESPONSÁVEL',
    order.assignedTechName || 'Não atribuído',
    col2X,
    y + 16
  );
  drawField(
    'EQUIPAMENTO',
    order.purifierInfo || 'Não vinculado',
    col1X,
    y + 26
  );
  drawField(
    'TIPO / AGENDAMENTO',
    `${order.type.replace(/_/g, ' ')} · ${order.scheduledDate} (${order.scheduledTimeWindow})`,
    col2X,
    y + 26
  );

  y += 42;

  // 3. Medições Técnicas e Qualidade da Água (somente dados reais)
  ensureSpace(38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text('2. MEDIÇÕES TÉCNICAS E QUALIDADE DA ÁGUA', margin, y);
  y += 4;

  const boxW = (contentWidth - 6) / 3;
  const measurements = [
    {
      label: 'Pressão Hidráulica',
      value:
        typeof order.waterPressureBar === 'number'
          ? `${order.waterPressureBar} bar`
          : 'Não registrado',
    },
    {
      label: 'TDS Entrada (Rede)',
      value:
        typeof order.tdsPpmInput === 'number'
          ? `${order.tdsPpmInput} ppm`
          : 'Não registrado',
    },
    {
      label: 'TDS Saída (Filtrada)',
      value:
        typeof order.tdsPpmOutput === 'number'
          ? `${order.tdsPpmOutput} ppm`
          : 'Não registrado',
    },
  ];

  measurements.forEach((m, i) => {
    const bx = margin + i * (boxW + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, y, boxW, 18, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(m.label, bx + boxW / 2, y + 6, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(m.value, bx + boxW / 2, y + 13, { align: 'center' });
  });

  y += 23;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  const leakText =
    order.leakCheckPassed === true
      ? 'Sim (Aprovado sem vazamentos)'
      : order.leakCheckPassed === false
      ? 'Não / Pendente'
      : 'Não registrado';
  const sanText =
    order.sanitizationDone === true
      ? 'Sim (Assepsia realizada)'
      : order.sanitizationDone === false
      ? 'Não / Pendente'
      : 'Não registrado';
  doc.text(`Teste de Vazamento: ${leakText}   |   Higienização / Assepsia: ${sanText}`, margin, y);
  y += 8;

  // 4. Insumos e Materiais Aplicados
  const materials =
    order.materialsUsed && order.materialsUsed.length > 0
      ? order.materialsUsed
      : order.materials || [];

  if (materials.length > 0) {
    ensureSpace(24 + materials.length * 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('3. MATERIAIS E PEÇAS APLICADAS', margin, y);
    y += 5;

    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Item / Descrição', margin + 3, y + 4.8);
    doc.text('Qtd', margin + contentWidth - 42, y + 4.8, { align: 'right' });
    doc.text('Subtotal', margin + contentWidth - 3, y + 4.8, { align: 'right' });
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    materials.forEach((mat) => {
      ensureSpace(8);
      const unit =
        mat.unitPrice ?? (mat.unitPriceCents ? mat.unitPriceCents / 100 : 0);
      const sub = mat.quantity * unit;
      doc.text(mat.name.slice(0, 65), margin + 3, y + 5);
      doc.text(`${mat.quantity}`, margin + contentWidth - 42, y + 5, { align: 'right' });
      doc.text(formatCurrency(sub), margin + contentWidth - 3, y + 5, { align: 'right' });
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y + 7, margin + contentWidth, y + 7);
      y += 7;
    });
    y += 5;
  }

  // 5. Descrição / Observações Técnicas
  const notesText = order.completionNotes || order.description;
  if (notesText) {
    const wrapped = doc.splitTextToSize(notesText, contentWidth - 6);
    ensureSpace(18 + wrapped.length * 4.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('OBSERVAÇÕES TÉCNICAS', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.5 + 6;
  }

  // 5.5 Evidências Fotográficas (Antes / Depois)
  const photos = order.photos || [];
  if (photos.length > 0) {
    ensureSpace(26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(`EVIDÊNCIAS FOTOGRÁFICAS (${photos.length})`, margin, y);
    y += 5;

    let xCursor = margin;
    for (const photo of photos.slice(0, 4)) {
      if (photo.url && photo.url.startsWith('data:image/')) {
        try {
          const fmt = photo.url.includes('image/jpeg') ? 'JPEG' : 'PNG';
          doc.addImage(photo.url, fmt, xCursor, y, 40, 26);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.5);
          doc.setTextColor(71, 85, 105);
          doc.text(`${photo.type}${photo.caption ? `: ${photo.caption.slice(0, 22)}` : ''}`, xCursor, y + 29);
          xCursor += 44;
          if (xCursor + 40 > pageWidth - margin) {
            xCursor = margin;
            y += 33;
            ensureSpace(34);
          }
        } catch {
          // fallback textual se imagem não puder ser embutida
        }
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(`• [${photo.type}] ${photo.caption || 'Foto registrada'}`, margin + 2, y);
        y += 4.5;
      }
    }
    if (xCursor > margin) y += 34;
    else y += 4;
  }

  // 6. Assinaturas (inclui assinatura digital Base64 se registrada)
  ensureSpace(42);
  y = Math.max(y + 4, 220);
  if (y > pageHeight - 45) {
    doc.addPage();
    y = margin + 10;
  }

  const sigLeftX = margin;
  const sigRightX = margin + contentWidth / 2 + 8;
  const sigLineW = contentWidth / 2 - 8;

  if (order.clientSignature && order.clientSignature.startsWith('data:image/')) {
    try {
      const fmt = order.clientSignature.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(order.clientSignature, fmt, sigLeftX + 5, y - 2, 46, 16);
    } catch {
      // Fallback para linha caso imagem esteja corrompida
    }
  }

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.line(sigLeftX, y + 16, sigLeftX + sigLineW, y + 16);
  doc.line(sigRightX, y + 16, sigRightX + sigLineW, y + 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(order.clientSignerName || order.customerName, sigLeftX, y + 21);
  doc.text(order.assignedTechName || 'Técnico Responsável', sigRightX, y + 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Assinatura do Cliente / Recebedor', sigLeftX, y + 25);
  doc.text('Técnico Doctor Água', sigRightX, y + 25);

  // Rodapé de paginação em todas as páginas
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Doctor Água · Laudo Técnico ${order.code} · Página ${i} de ${totalPages}`,
      pageWidth / 2,
      pageHeight - 10,
      { align: 'center' }
    );
  }

  return doc;
}

/**
 * Faz o download direto de um arquivo .pdf válido em papel A4.
 */
export async function downloadTechnicalReportPdf(
  order: WorkOrder,
  logoUrl?: string
): Promise<void> {
  const logoDataUrl = logoUrl ? await imageUrlToDataUrl(logoUrl) : undefined;
  const doc = generateTechnicalReportPdfDoc(order, { logoDataUrl });
  const safeCode = order.code.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Laudo_Tecnico_${safeCode}.pdf`);
}

/**
 * Abre a janela de impressão do navegador usando um iframe A4 isolado,
 * impedindo que menus, barras laterais ou botões da UI sejam impressos.
 */
export async function printTechnicalReport(
  order: WorkOrder,
  logoUrl?: string
): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    throw new Error('Impressão disponível apenas no navegador.');
  }

  const logoDataUrl = logoUrl ? await imageUrlToDataUrl(logoUrl) : undefined;
  const materials =
    order.materialsUsed && order.materialsUsed.length > 0
      ? order.materialsUsed
      : order.materials || [];

  const pressureLabel =
    typeof order.waterPressureBar === 'number'
      ? `${order.waterPressureBar} bar`
      : 'Não registrado';
  const tdsInLabel =
    typeof order.tdsPpmInput === 'number'
      ? `${order.tdsPpmInput} ppm`
      : 'Não registrado';
  const tdsOutLabel =
    typeof order.tdsPpmOutput === 'number'
      ? `${order.tdsPpmOutput} ppm`
      : 'Não registrado';

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Laudo Técnico ${escapeHtml(order.code)} - Doctor Água</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; font-family: 'Plus Jakarta Sans', 'Inter', Arial, sans-serif; }
    body { margin: 0; color: #0F172A; font-size: 12px; line-height: 1.45; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #006282; padding-bottom: 12px; margin-bottom: 16px; }
    .brand-title { font-size: 18px; font-weight: 800; color: #006282; }
    .muted { color: #64748B; font-size: 11px; }
    .right { text-align: right; }
    .code { font-size: 15px; font-weight: 700; color: #0F172A; }
    .badge { display: inline-block; margin-top: 4px; padding: 2px 8px; border-radius: 6px; background: #E6F4F8; color: #006282; font-size: 10px; font-weight: 700; }
    .section-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #0F172A; margin: 14px 0 6px; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px; }
    .field-label { font-size: 10px; font-weight: 700; color: #64748B; text-transform: uppercase; }
    .field-val { font-size: 12px; font-weight: 600; color: #0F172A; margin-top: 2px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .metric-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 10px; text-align: center; }
    .metric-val { font-size: 14px; font-weight: 700; color: #0F172A; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
    th { text-align: left; background: #F1F5F9; padding: 6px 8px; border-bottom: 1px solid #E2E8F0; color: #475569; }
    td { padding: 6px 8px; border-bottom: 1px solid #E2E8F0; }
    .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 34px; page-break-inside: avoid; }
    .sig-box { border-top: 1px solid #94A3B8; padding-top: 6px; }
    .sig-img { height: 48px; margin-bottom: 4px; display: block; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      ${logoDataUrl ? `<img src="${logoDataUrl}" alt="Doctor Água" style="height:42px;width:auto;" />` : `<div class="brand-title">DOCTOR ÁGUA</div>`}
      <div class="muted" style="margin-top:4px;">Soluções em Purificação de Água · São Luís – MA</div>
    </div>
    <div class="right">
      <div class="code">LAUDO TÉCNICO · ${escapeHtml(order.code)}</div>
      <div class="muted">Emitido em: ${new Date().toLocaleDateString('pt-BR')}</div>
      <div class="badge">${escapeHtml(order.status.replace(/_/g, ' '))}</div>
    </div>
  </div>

  <div class="section-title">1. Identificação do Atendimento</div>
  <div class="grid-2">
    <div><div class="field-label">Cliente</div><div class="field-val">${escapeHtml(order.customerName)}</div></div>
    <div><div class="field-label">Telefone</div><div class="field-val">${escapeHtml(order.customerPhone || 'Não informado')}</div></div>
    <div><div class="field-label">Endereço / Bairro</div><div class="field-val">${escapeHtml(`${order.address || 'Não informado'} · ${order.district || ''}`)}</div></div>
    <div><div class="field-label">Técnico Responsável</div><div class="field-val">${escapeHtml(order.assignedTechName || 'Não atribuído')}</div></div>
    <div><div class="field-label">Equipamento</div><div class="field-val">${escapeHtml(order.purifierInfo || 'Não vinculado')}</div></div>
    <div><div class="field-label">Serviço / Agendamento</div><div class="field-val">${escapeHtml(`${order.type.replace(/_/g, ' ')} · ${order.scheduledDate}`)}</div></div>
  </div>

  <div class="section-title">2. Medições Técnicas e Qualidade da Água</div>
  <div class="grid-3">
    <div class="metric-box"><div class="field-label">Pressão Hidráulica</div><div class="metric-val">${escapeHtml(pressureLabel)}</div></div>
    <div class="metric-box"><div class="field-label">TDS Entrada (Rede)</div><div class="metric-val">${escapeHtml(tdsInLabel)}</div></div>
    <div class="metric-box"><div class="field-label">TDS Saída (Filtrada)</div><div class="metric-val">${escapeHtml(tdsOutLabel)}</div></div>
  </div>

  ${
    materials.length > 0
      ? `<div class="section-title">3. Materiais e Peças Aplicadas</div>
         <table>
           <thead><tr><th>Item</th><th style="text-align:right">Qtd</th><th style="text-align:right">Subtotal</th></tr></thead>
           <tbody>
             ${materials
               .map((m) => {
                 const unit = m.unitPrice ?? (m.unitPriceCents ? m.unitPriceCents / 100 : 0);
                 return `<tr><td>${escapeHtml(m.name)}</td><td style="text-align:right">${m.quantity}</td><td style="text-align:right">${escapeHtml(formatCurrency(m.quantity * unit))}</td></tr>`;
               })
               .join('')}
           </tbody>
         </table>`
      : ''
  }

  ${
    order.completionNotes || order.description
      ? `<div class="section-title">Observações Técnicas</div><p style="margin:0;color:#334155;">${escapeHtml(order.completionNotes || order.description)}</p>`
      : ''
  }

  ${
    (order.photos || []).length > 0
      ? `<div class="section-title">Evidências Fotográficas (${order.photos!.length})</div>
         <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
           ${order.photos!
             .map(
               (p) =>
                 `<div style="border:1px solid #cbd5e1;border-radius:6px;padding:4px;font-size:10px;">
                    <img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.type)}" style="width:110px;height:75px;object-fit:cover;display:block;border-radius:4px;" />
                    <div style="margin-top:3px;"><strong>${escapeHtml(p.type)}</strong> ${p.caption ? escapeHtml(p.caption) : ''}</div>
                  </div>`
             )
             .join('')}
         </div>`
      : ''
  }

  <div class="signatures">
    <div>
      ${order.clientSignature && order.clientSignature.startsWith('data:image/') ? `<img src="${order.clientSignature}" class="sig-img" alt="Assinatura" />` : `<div style="height:48px;"></div>`}
      <div class="sig-box">
        <div class="field-val">${escapeHtml(order.clientSignerName || order.customerName)}</div>
        <div class="muted">Assinatura do Cliente / Recebedor</div>
      </div>
    </div>
    <div>
      <div style="height:48px;"></div>
      <div class="sig-box">
        <div class="field-val">${escapeHtml(order.assignedTechName || 'Técnico Responsável')}</div>
        <div class="muted">Técnico Doctor Água</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    throw new Error('Não foi possível inicializar a visualização de impressão.');
  }

  doc.open();
  doc.write(html);
  doc.close();

  await new Promise<void>((resolve) => {
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        resolve();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    }, 250);
  });
}
