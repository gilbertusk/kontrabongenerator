import { inflateSync } from "zlib";
import { PDFArray, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";

/** Isi stream konten satu halaman sebagai teks latin1 (sudah di-inflate). */
function contentOf(doc: PDFDocument, pageIndex: number): string {
  const contents = doc.getPages()[pageIndex].node.Contents();
  const streams =
    contents instanceof PDFArray
      ? contents.asArray().map((ref) => doc.context.lookup(ref))
      : [contents];
  return streams
    .map((stream) => {
      const raw = stream as PDFRawStream;
      const data = Buffer.from(raw.contents);
      return raw.dict.get(PDFName.of("Filter")) ? inflateSync(data).toString("latin1") : data.toString("latin1");
    })
    .join("\n");
}

export interface PdfTextItem {
  text: string;
  size: number;
  /** tepi kiri teks */
  x: number;
  /** garis dasar teks, diukur dari ATAS halaman */
  top: number;
}

/** Untuk tes tata letak: teks per halaman beserta ukuran font dan posisinya. */
export async function pdfTextItems(bytes: Uint8Array): Promise<PdfTextItem[][]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page, i) =>
    [...contentOf(doc, i).matchAll(/BT([\s\S]*?)ET/g)].flatMap(([, block]) => {
      const font = block.match(/\/\S+\s+([\d.]+)\s+Tf/);
      const pos = block.match(/([-\d.]+)\s+([-\d.]+)\s+Tm/);
      const text = block.match(/<([0-9A-Fa-f]*)>\s*Tj/);
      if (!font || !pos || !text) return [];
      return [
        {
          text: Buffer.from(text[1], "hex").toString("latin1"),
          size: Number(font[1]),
          x: Number(pos[1]),
          top: page.getHeight() - Number(pos[2]),
        },
      ];
    })
  );
}

/** Untuk tes: semua teks yang digambar (operator Tj) per halaman, satu baris per teks. */
export async function pdfPageTexts(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((_, i) =>
    [...contentOf(doc, i).matchAll(/<([0-9A-Fa-f]*)>\s*Tj/g)]
      .map((m) => Buffer.from(m[1], "hex").toString("latin1"))
      .join("\n")
  );
}
