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

/** Untuk tes: semua teks yang digambar (operator Tj) per halaman, satu baris per teks. */
export async function pdfPageTexts(bytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((_, i) =>
    [...contentOf(doc, i).matchAll(/<([0-9A-Fa-f]*)>\s*Tj/g)]
      .map((m) => Buffer.from(m[1], "hex").toString("latin1"))
      .join("\n")
  );
}
