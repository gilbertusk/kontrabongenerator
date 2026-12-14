import { PDFDocument, PDFFont, PDFPage, RGB, StandardFonts, rgb } from "pdf-lib";

/**
 * Pembantu menggambar PDF (pdf-lib) untuk invoice & ringkasan JS.
 * Koordinat di sini diukur dari ATAS halaman (seperti membaca dokumen);
 * diubah ke koordinat pdf-lib (dari bawah) hanya di fungsi gambar.
 */

/** Kertas Letter 8,5 x 11 inci dalam point. */
export const LETTER = { width: 612, height: 792 } as const;
export const MARGIN = 36;
export const CONTENT_WIDTH = LETTER.width - MARGIN * 2;

export const BLACK = rgb(0, 0, 0);
export const GREY_TEXT = rgb(0.35, 0.35, 0.35);
export const GREY_LINE = rgb(0.65, 0.65, 0.65);
export const GREY_FILL = rgb(0.9, 0.9, 0.9);

export interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

export async function embedFonts(doc: PDFDocument): Promise<Fonts> {
  const [regular, bold] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
  ]);
  return { regular, bold };
}

const charsetCache = new WeakMap<PDFFont, ReadonlySet<number>>();

function charsetOf(font: PDFFont): ReadonlySet<number> {
  const cached = charsetCache.get(font);
  if (cached) return cached;
  const charset = new Set(font.getCharacterSet());
  charsetCache.set(font, charset);
  return charset;
}

/** Huruf yang tidak ada di font standar (mis. Mandarin, emoji) diganti "?" supaya tidak error. */
export function printable(font: PDFFont, text: string): string {
  const charset = charsetOf(font);
  return [...text.replace(/\s*[\r\n\t]+\s*/g, " ")]
    .map((ch) => (charset.has(ch.codePointAt(0) as number) ? ch : "?"))
    .join("");
}

/** Pecah teks per kata supaya muat di `maxWidth`; kata yang terlalu panjang dipotong paksa. */
export function wrapText(text: string, measure: (s: string) => number, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    while (current.length > 1 && measure(current) > maxWidth) {
      let cut = current.length - 1;
      while (cut > 1 && measure(current.slice(0, cut)) > maxWidth) cut--;
      lines.push(current.slice(0, cut));
      current = current.slice(cut);
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

/** Potong teks satu baris dengan "…" kalau tidak muat. */
export function fitText(text: string, measure: (s: string) => number, maxWidth: number): string {
  if (measure(text) <= maxWidth) return text;
  let end = text.length;
  while (end > 0 && measure(`${text.slice(0, end).trimEnd()}…`) > maxWidth) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

export interface TextStyle {
  font: PDFFont;
  size: number;
  color?: RGB;
}

/**
 * Lebar teks seperti yang tercetak. widthOfTextAtSize pdf-lib ikut menghitung
 * kerning, padahal teks digambar tanpa kerning; jadi lebar dijumlah per huruf.
 */
export function printedWidth(font: PDFFont, text: string, size: number): number {
  return [...text].reduce((sum, ch) => sum + font.widthOfTextAtSize(ch, size), 0);
}

export function measurer(style: TextStyle): (s: string) => number {
  return (s) => printedWidth(style.font, printable(style.font, s), style.size);
}

export type Align = "left" | "center" | "right";

export interface TextBox {
  x: number;
  /** garis dasar teks, diukur dari atas halaman */
  top: number;
  /** lebar kotak untuk perataan tengah/kanan */
  width?: number;
  align?: Align;
}

export function drawText(page: PDFPage, text: string, box: TextBox, style: TextStyle): void {
  const safe = printable(style.font, text);
  const textWidth = printedWidth(style.font, safe, style.size);
  const width = box.width ?? 0;
  const x =
    box.align === "right" ? box.x + width - textWidth : box.align === "center" ? box.x + (width - textWidth) / 2 : box.x;
  page.drawText(safe, {
    x,
    y: page.getHeight() - box.top,
    size: style.size,
    font: style.font,
    color: style.color ?? BLACK,
  });
}

export interface Rect {
  x: number;
  top: number;
  width: number;
  height: number;
}

export function drawRect(
  page: PDFPage,
  rect: Rect,
  opts: { fill?: RGB; border?: RGB; borderWidth?: number }
): void {
  page.drawRectangle({
    x: rect.x,
    y: page.getHeight() - rect.top - rect.height,
    width: rect.width,
    height: rect.height,
    color: opts.fill,
    borderColor: opts.border,
    borderWidth: opts.border ? opts.borderWidth ?? 0.75 : 0,
  });
}

export function drawHLine(page: PDFPage, x1: number, x2: number, top: number, thickness: number, color = BLACK): void {
  const y = page.getHeight() - top;
  page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness, color });
}

export function drawVLine(page: PDFPage, x: number, top: number, bottom: number, thickness: number, color = BLACK): void {
  const height = page.getHeight();
  page.drawLine({ start: { x, y: height - top }, end: { x, y: height - bottom }, thickness, color });
}

/** Tepi kiri tiap kolom tabel dari daftar lebar kolom. */
export function columnStarts(x: number, widths: readonly number[]): number[] {
  return widths.map((_, i) => x + widths.slice(0, i).reduce((sum, w) => sum + w, 0));
}
