import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import templates from '../data/legalTemplates.json';
import { getAppealTypeMeta, formatDateBR } from './formatters.js';

// Sanitiza caracteres fora de WinAnsi para evitar erros nas fontes padrão do pdf-lib
function sanitizePdfText(text) {
  return String(text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

function wrapText(text, font, fontSize, maxWidth) {
  const safe = sanitizePdfText(text);
  const paragraphs = safe.split('\n');
  const lines = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const width = font.widthOfTextAtSize(candidate, fontSize);
      if (width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) lines.push(currentLine);
        currentLine = word;
      }
    }
    if (currentLine) lines.push(currentLine);
  }
  return lines;
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function generateAppealPdf(appeal) {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4 pt
  const PAGE_H = 841.89;
  const MARGIN = 48;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  const navy = rgb(0.043, 0.122, 0.227); // #0B1F3A
  const emerald = rgb(0.063, 0.725, 0.506); // #10B981
  const slate = rgb(0.35, 0.4, 0.47);
  const ink = rgb(0.08, 0.11, 0.16);
  const border = rgb(0.84, 0.87, 0.91);
  const boxBg = rgb(0.96, 0.97, 0.985);

  const typeMeta = getAppealTypeMeta(appeal.appeal_type);

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let cursorY = PAGE_H - MARGIN;

  const drawHeaderBar = (targetPage, subtitle) => {
    targetPage.drawRectangle({
      x: 0,
      y: PAGE_H - 42,
      width: PAGE_W,
      height: 42,
      color: navy,
    });
    targetPage.drawRectangle({
      x: 0,
      y: PAGE_H - 45,
      width: PAGE_W,
      height: 3,
      color: emerald,
    });
    targetPage.drawText('DEFESACERTA', {
      x: MARGIN,
      y: PAGE_H - 27,
      size: 11,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    targetPage.drawText(sanitizePdfText(subtitle), {
      x: PAGE_W - MARGIN - fontRegular.widthOfTextAtSize(sanitizePdfText(subtitle), 9),
      y: PAGE_H - 26,
      size: 9,
      font: fontRegular,
      color: rgb(0.85, 0.9, 0.96),
    });
  };

  drawHeaderBar(page, typeMeta.label.toUpperCase());
  cursorY = PAGE_H - 72;

  // Caixa resumo do auto de infração
  const boxHeight = 64;
  page.drawRectangle({
    x: MARGIN,
    y: cursorY - boxHeight,
    width: CONTENT_W,
    height: boxHeight,
    color: boxBg,
    borderColor: border,
    borderWidth: 1,
  });

  page.drawText('RESUMO DO PROCESSO ADMINISTRATIVO', {
    x: MARGIN + 12,
    y: cursorY - 16,
    size: 8.5,
    font: fontBold,
    color: navy,
  });

  const col1 = `AIT: ${sanitizePdfText(appeal.ait_number || 'N/I')}`;
  const col2 = `PLACA: ${sanitizePdfText((appeal.plate || 'N/I').toUpperCase())}`;
  const col3 = `DATA: ${sanitizePdfText(formatDateBR(appeal.infraction_date))}`;
  const row2 = `ORGAO: ${sanitizePdfText(appeal.orgao_autuador || 'Nao informado').slice(0, 52)}`;
  const row2Right = `PRAZO: ${sanitizePdfText(formatDateBR(appeal.deadline_date))}`;

  page.drawText(col1, { x: MARGIN + 12, y: cursorY - 34, size: 9.5, font: fontBold, color: ink });
  page.drawText(col2, { x: MARGIN + 185, y: cursorY - 34, size: 9.5, font: fontBold, color: ink });
  page.drawText(col3, { x: MARGIN + 345, y: cursorY - 34, size: 9.5, font: fontBold, color: ink });

  page.drawText(row2, { x: MARGIN + 12, y: cursorY - 50, size: 9, font: fontRegular, color: slate });
  page.drawText(row2Right, { x: MARGIN + 345, y: cursorY - 50, size: 9, font: fontBold, color: emerald });

  cursorY -= boxHeight + 22;

  // Corpo do recurso
  const bodyLines = wrapText(appeal.generated_text || '', fontRegular, 10, CONTENT_W);
  const lineHeight = 14.5;

  for (const line of bodyLines) {
    if (cursorY < MARGIN + 34) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      drawHeaderBar(page, `${typeMeta.shortLabel.toUpperCase()} — AIT ${appeal.ait_number || ''}`);
      cursorY = PAGE_H - 72;
    }

    const isHeading =
      line.startsWith('1. ') ||
      line.startsWith('2. ') ||
      line.startsWith('3. ') ||
      line.startsWith('4. ') ||
      line.startsWith('REF.:') ||
      line.startsWith('À AUTORIDADE') ||
      line.startsWith('A AUTORIDADE') ||
      line.startsWith('AO ILUSTR') ||
      line.startsWith('DADOS DO CONDUTOR');

    page.drawText(line, {
      x: MARGIN,
      y: cursorY,
      size: isHeading ? 10 : 9.8,
      font: isHeading ? fontBold : fontRegular,
      color: isHeading ? navy : ink,
    });
    cursorY -= line ? lineHeight : lineHeight * 0.6;
  }

  // Anexos de fotos / comprovantes comprimidos
  const attachments = Array.isArray(appeal.attachments) ? appeal.attachments : [];
  if (attachments.length > 0) {
    for (let i = 0; i < attachments.length; i += 1) {
      const att = attachments[i];
      if (!att?.dataUrl || !att.dataUrl.startsWith('data:image/')) continue;

      let img;
      try {
        const bytes = dataUrlToUint8Array(att.dataUrl);
        if (att.dataUrl.includes('image/png')) {
          img = await pdfDoc.embedPng(bytes);
        } else {
          img = await pdfDoc.embedJpg(bytes);
        }
      } catch {
        continue;
      }

      const annexPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
      drawHeaderBar(annexPage, `ANEXO ${i + 1} DE ${attachments.length}`);

      annexPage.drawText(`ANEXO ${i + 1} - ${sanitizePdfText(att.caption || att.name || 'Comprovante')}`, {
        x: MARGIN,
        y: PAGE_H - 76,
        size: 12,
        font: fontBold,
        color: navy,
      });

      const maxImgW = CONTENT_W;
      const maxImgH = PAGE_H - 170;
      const scale = Math.min(maxImgW / img.width, maxImgH / img.height, 1);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = MARGIN + (CONTENT_W - drawW) / 2;
      const drawY = PAGE_H - 96 - drawH;

      annexPage.drawRectangle({
        x: drawX - 4,
        y: drawY - 4,
        width: drawW + 8,
        height: drawH + 8,
        borderColor: border,
        borderWidth: 1,
        color: rgb(1, 1, 1),
      });

      annexPage.drawImage(img, {
        x: drawX,
        y: drawY,
        width: drawW,
        height: drawH,
      });
    }
  }

  // Página de checklist final
  const checkPage = pdfDoc.addPage([PAGE_W, PAGE_H]);
  drawHeaderBar(checkPage, 'CHECKLIST DE PROTOCOLO');
  let cy = PAGE_H - 82;

  checkPage.drawText('Checklist antes de protocolar', {
    x: MARGIN,
    y: cy,
    size: 14,
    font: fontBold,
    color: navy,
  });
  cy -= 24;

  checkPage.drawText(
    sanitizePdfText('Confira os itens abaixo antes de enviar pelo aplicativo CDT/Senatran, site do DETRAN ou Correios (com AR):'),
    { x: MARGIN, y: cy, size: 9.5, font: fontRegular, color: slate }
  );
  cy -= 28;

  for (const item of templates.checklist) {
    checkPage.drawRectangle({
      x: MARGIN,
      y: cy - 3,
      width: 12,
      height: 12,
      borderColor: navy,
      borderWidth: 1.2,
    });
    checkPage.drawText(sanitizePdfText(item), {
      x: MARGIN + 22,
      y: cy,
      size: 10,
      font: fontRegular,
      color: ink,
    });
    cy -= 26;
  }

  // Numeração de páginas e rodapé
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    const label = `Pagina ${idx + 1} de ${totalPages}  |  Gerado via DefesaCerta`;
    p.drawText(label, {
      x: (PAGE_W - fontRegular.widthOfTextAtSize(label, 8)) / 2,
      y: 22,
      size: 8,
      font: fontRegular,
      color: slate,
    });
  });

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const safeAit = String(appeal.ait_number || 'multa').replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `recurso-${appeal.appeal_type || 'defesa'}-${safeAit || 'ait'}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return { filename, pages: totalPages, size: pdfBytes.byteLength };
}
