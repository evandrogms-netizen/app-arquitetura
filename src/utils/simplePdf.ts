export interface PdfJpegPage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

export interface BuildSimplePdfOptions {
  orientation?: 'landscape' | 'portrait';
  marginPt?: number;
}

const A4_SHORT_PT = 595.28;
const A4_LONG_PT = 841.89;

const encoder = new TextEncoder();

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/** Converte um data URL base64 (`data:image/jpeg;base64,...`) em bytes puros. */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

/**
 * Gerador leve de PDF A4 multipágina em TypeScript puro (zero dependências externas).
 * Embute imagens JPEG diretamente via `/DCTDecode` (1 página por andar ou prancha).
 */
export function buildSimplePdfBytes(
  pages: PdfJpegPage[],
  options: BuildSimplePdfOptions = {},
): Uint8Array {
  if (pages.length === 0) {
    throw new Error('pdf_requires_at_least_one_page');
  }

  const landscape = (options.orientation ?? 'landscape') === 'landscape';
  const pageW = landscape ? A4_LONG_PT : A4_SHORT_PT;
  const pageH = landscape ? A4_SHORT_PT : A4_LONG_PT;
  const margin = Math.max(0, options.marginPt ?? 18);

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // índice 0 reservado para o objeto livre
  let bytePos = 0;

  const pushBytes = (data: Uint8Array) => {
    chunks.push(data);
    bytePos += data.length;
  };
  const pushStr = (text: string) => pushBytes(encoder.encode(text));

  const beginObj = (id: number) => {
    offsets[id] = bytePos;
    pushStr(`${id} 0 obj\n`);
  };
  const endObj = () => pushStr('\nendobj\n');

  // Cabeçalho PDF 1.4 com marcador binário
  pushStr('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xff, 0xff, 0xff, 0xff, 0x0a]));

  // IDs: 1 = Catalog, 2 = Pages, depois 3 objetos por página (Page, Content, Image)
  const kidsRefs: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    kidsRefs.push(`${3 + i * 3} 0 R`);
  }

  beginObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  beginObj(2);
  pushStr(`<< /Type /Pages /Kids [ ${kidsRefs.join(' ')} ] /Count ${pages.length} >>`);
  endObj();

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const pageObjId = 3 + i * 3;
    const contentObjId = pageObjId + 1;
    const imgObjId = pageObjId + 2;

    const maxW = Math.max(10, pageW - margin * 2);
    const maxH = Math.max(10, pageH - margin * 2);
    const scale = Math.min(maxW / Math.max(1, page.widthPx), maxH / Math.max(1, page.heightPx));
    const drawW = page.widthPx * scale;
    const drawH = page.heightPx * scale;
    const dx = (pageW - drawW) / 2;
    const dy = (pageH - drawH) / 2;

    const contentStream = `q\n${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);

    beginObj(pageObjId);
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW.toFixed(2)} ${pageH.toFixed(2)}] ` +
        `/Resources << /XObject << /Im0 ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`,
    );
    endObj();

    beginObj(contentObjId);
    pushStr(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushStr('endstream');
    endObj();

    beginObj(imgObjId);
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${Math.round(page.widthPx)} /Height ${Math.round(page.heightPx)} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(page.jpegBytes);
    pushStr('\nendstream');
    endObj();
  }

  const totalObjects = 3 + pages.length * 3;
  const xrefOffset = bytePos;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjects; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return concatChunks(chunks);
}

export function buildSimplePdfBlob(
  pages: PdfJpegPage[],
  options: BuildSimplePdfOptions = {},
): Blob {
  const bytes = buildSimplePdfBytes(pages, options);
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
}
