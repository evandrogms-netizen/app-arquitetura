import { describe, expect, it } from 'vitest';
import { buildSimplePdfBlob, buildSimplePdfBytes, type PdfJpegPage } from './simplePdf';

function makeFakeJpeg(seed = 1): Uint8Array {
  // Cabeçalho mínimo JPEG SOI + payload fictício + EOI
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, seed & 0xff, 0x00, 0x10, 0xff, 0xd9]);
}

function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

describe('simplePdf — Gerador PDF A4 multipágina puro em TS', () => {
  it('gera PDF válido de 1 página com cabeçalho %PDF-1.4, /DCTDecode, xref exato e %%EOF', () => {
    const pages: PdfJpegPage[] = [
      { jpegBytes: makeFakeJpeg(1), widthPx: 2400, heightPx: 1600 },
    ];
    const bytes = buildSimplePdfBytes(pages, { orientation: 'landscape' });
    const text = bytesToLatin1(bytes);

    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text).toContain('/Filter /DCTDecode');
    expect(text).toContain('/Count 1');
    expect(text.match(/\/Type \/Page\b/g)?.length).toBe(1);

    // Valida offsets do xref apontando exatamente para "N 0 obj"
    const startXrefMatch = text.match(/startxref\n(\d+)\n%%EOF/);
    expect(startXrefMatch).not.toBeNull();
    const xrefPos = Number(startXrefMatch![1]);
    expect(text.slice(xrefPos, xrefPos + 5)).toBe('xref\n');

    const entryLines = text
      .slice(xrefPos)
      .split('\n')
      .filter((line) => /^\d{10} 00000 n $/.test(line));
    // 1 página = Catalog(1) + Pages(2) + Page(3) + Content(4) + Image(5) = 5 objetos em uso
    expect(entryLines.length).toBe(5);
    entryLines.forEach((line, idx) => {
      const objId = idx + 1;
      const offset = Number(line.slice(0, 10));
      expect(text.slice(offset, offset + `${objId} 0 obj`.length)).toBe(`${objId} 0 obj`);
    });

    const blob = buildSimplePdfBlob(pages);
    expect(blob.type).toBe('application/pdf');
    expect(blob.size).toBe(bytes.length);
  });

  it('gera PDF válido de 4 páginas (1 por andar) com /Count 4 e offsets corretos', () => {
    const pages: PdfJpegPage[] = [1, 2, 3, 4].map((lvl) => ({
      jpegBytes: makeFakeJpeg(lvl),
      widthPx: 2400,
      heightPx: 1600,
    }));
    const bytes = buildSimplePdfBytes(pages, { orientation: 'landscape' });
    const text = bytesToLatin1(bytes);

    expect(text).toContain('/Count 4');
    expect(text.match(/\/Type \/Page\b/g)?.length).toBe(4);
    expect(text.match(/\/Filter \/DCTDecode/g)?.length).toBe(4);

    const startXrefMatch = text.match(/startxref\n(\d+)\n%%EOF/);
    expect(startXrefMatch).not.toBeNull();
    const xrefPos = Number(startXrefMatch![1]);
    const entryLines = text
      .slice(xrefPos)
      .split('\n')
      .filter((line) => /^\d{10} 00000 n $/.test(line));
    // 2 + 4 * 3 = 14 objetos em uso
    expect(entryLines.length).toBe(14);
    entryLines.forEach((line, idx) => {
      const objId = idx + 1;
      const offset = Number(line.slice(0, 10));
      expect(text.slice(offset, offset + `${objId} 0 obj`.length)).toBe(`${objId} 0 obj`);
    });
  });

  it('recusa lista vazia de páginas', () => {
    expect(() => buildSimplePdfBytes([])).toThrow();
  });
});
