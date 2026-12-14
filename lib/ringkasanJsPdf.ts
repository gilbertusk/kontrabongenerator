import { PDFDocument, PDFPage } from "pdf-lib";
import {
  CUSTOMER,
  ISSUER,
  InvoicePeriod,
  JsInvoice,
  formatRupiah,
  invoiceDescription,
  outputNames,
  periodLabelLong,
  recapByPayment,
  sumNominal,
} from "./invoiceJs";
import { drawSignatures, setPdfMeta } from "./invoiceJsPdf";
import { terbilangAngka } from "./terbilang";
import {
  CONTENT_WIDTH,
  Fonts,
  GREY_FILL,
  GREY_LINE,
  GREY_TEXT,
  LETTER,
  MARGIN,
  TextStyle,
  columnStarts,
  drawHLine,
  drawRect,
  drawText,
  embedFonts,
  fitText,
  measurer,
  printedWidth,
  wrapText,
} from "./pdfDraw";

/**
 * Ringkasan invoice JS satu bulan: total tagihan, rekap per metode
 * pembayaran, daftar semua invoice, dan kolom tanda tangan.
 */

const PAGE_TOP = 48;
/** batas bawah isi; di bawahnya ada footer nomor halaman */
const CONTENT_BOTTOM = LETTER.height - 56;
const SECTION_GAP = 26;

interface Cursor {
  page: PDFPage;
  /** posisi berikutnya, diukur dari atas halaman */
  top: number;
}

function newPage(doc: PDFDocument): Cursor {
  return { page: doc.addPage([LETTER.width, LETTER.height]), top: PAGE_TOP };
}

/** Pindah ke halaman baru kalau sisa halaman kurang dari `height`. */
function ensureSpace(doc: PDFDocument, cursor: Cursor, height: number): Cursor {
  return cursor.top + height <= CONTENT_BOTTOM ? cursor : newPage(doc);
}

interface Column {
  label: string;
  width: number;
  align: "left" | "right";
}

/** Satu baris tabel; teks yang tidak muat dipotong dengan "…". */
function drawTableRow(
  page: PDFPage,
  columns: readonly Column[],
  values: readonly string[],
  top: number,
  height: number,
  style: TextStyle,
  fill?: typeof GREY_FILL
): void {
  const xs = columnStarts(MARGIN, columns.map((c) => c.width));
  if (fill) drawRect(page, { x: MARGIN, top, width: CONTENT_WIDTH, height }, { fill });
  drawHLine(page, MARGIN, MARGIN + CONTENT_WIDTH, top + height, 0.5, GREY_LINE);
  const baseline = top + height / 2 + style.size * 0.35;
  columns.forEach((col, i) => {
    const width = col.width - 8;
    const text = fitText(values[i] ?? "", measurer(style), width);
    drawText(page, text, { x: xs[i] + 4, width, top: baseline, align: col.align }, style);
  });
}

function drawTitle(cursor: Cursor, fonts: Fonts, period: InvoicePeriod): Cursor {
  const { page } = cursor;
  drawText(page, "RINGKASAN INVOICE JS", { x: MARGIN, top: 62 }, { font: fonts.bold, size: 16 });
  drawText(
    page,
    `Periode ${periodLabelLong(period)} · ditagihkan kepada ${CUSTOMER}`,
    { x: MARGIN, top: 78 },
    { font: fonts.regular, size: 10 }
  );
  const logo: TextStyle = { font: fonts.bold, size: 32 };
  const logoWidth = printedWidth(fonts.bold, ISSUER, logo.size);
  const logoX = MARGIN + CONTENT_WIDTH - logoWidth;
  drawText(page, ISSUER, { x: logoX, top: 74 }, logo);
  drawHLine(page, logoX, logoX + logoWidth, 79, 2.5);
  drawHLine(page, MARGIN, MARGIN + CONTENT_WIDTH, 92, 2);
  return { ...cursor, top: 108 };
}

function drawTotalBox(cursor: Cursor, fonts: Fonts, invoices: readonly JsInvoice[]): Cursor {
  const { page, top } = cursor;
  const total = sumNominal(invoices);
  const terbilangStyle: TextStyle = { font: fonts.regular, size: 8.5 };
  const terbilang = wrapText(`Terbilang: ${terbilangAngka(total)}`, measurer(terbilangStyle), CONTENT_WIDTH - 24);
  const height = 62 + terbilang.length * 11;
  drawRect(page, { x: MARGIN, top, width: CONTENT_WIDTH, height }, { fill: GREY_FILL });

  const inner = { x: MARGIN + 12, width: CONTENT_WIDTH - 24 };
  drawText(page, "TOTAL TAGIHAN", { ...inner, top: top + 18 }, { font: fonts.bold, size: 9 });
  const first = invoices[0]?.number ?? "-";
  const last = invoices[invoices.length - 1]?.number ?? "-";
  const range = invoices.length > 1 ? `${first} s.d. ${last}` : first;
  drawText(
    page,
    `${invoices.length} invoice: ${range}`,
    { ...inner, top: top + 18, align: "right" },
    { font: fonts.regular, size: 9 }
  );
  drawText(page, formatRupiah(total), { ...inner, top: top + 44 }, { font: fonts.bold, size: 20 });
  terbilang.forEach((text, i) => drawText(page, text, { ...inner, top: top + 62 + i * 11 }, terbilangStyle));
  return { ...cursor, top: top + height };
}

function drawHeading(cursor: Cursor, fonts: Fonts, text: string): Cursor {
  const top = cursor.top + SECTION_GAP;
  drawText(cursor.page, text, { x: MARGIN, top }, { font: fonts.bold, size: 11 });
  return { ...cursor, top: top + 8 };
}

const RECAP_COLUMNS: readonly Column[] = [
  { label: "Metode pembayaran", width: 300, align: "left" },
  { label: "Invoice", width: 70, align: "right" },
  { label: "Total", width: 110, align: "right" },
  { label: "Porsi", width: 60, align: "right" },
];

function percent(part: number, whole: number): string {
  return whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : "-";
}

function drawPaymentRecap(doc: PDFDocument, start: Cursor, fonts: Fonts, invoices: readonly JsInvoice[]): Cursor {
  const recap = recapByPayment(invoices);
  const grand = sumNominal(invoices);
  const rowHeight = 16;
  let cursor = ensureSpace(doc, start, SECTION_GAP + rowHeight * (recap.length + 3));
  cursor = drawHeading(cursor, fonts, "Rekap per metode pembayaran");
  const bold: TextStyle = { font: fonts.bold, size: 8.5 };
  const regular: TextStyle = { font: fonts.regular, size: 8.5 };

  const rows: { values: string[]; style: TextStyle; fill?: typeof GREY_FILL }[] = [
    { values: RECAP_COLUMNS.map((c) => c.label), style: bold, fill: GREY_FILL },
    ...recap.map((r) => ({
      values: [r.pembayaran, String(r.count), formatRupiah(r.total), percent(r.total, grand)],
      style: regular,
    })),
    { values: ["Total", String(invoices.length), formatRupiah(grand), percent(grand, grand)], style: bold },
  ];
  rows.forEach((row, i) =>
    drawTableRow(cursor.page, RECAP_COLUMNS, row.values, cursor.top + i * rowHeight, rowHeight, row.style, row.fill)
  );
  return { ...cursor, top: cursor.top + rows.length * rowHeight };
}

const LIST_COLUMNS: readonly Column[] = [
  { label: "No. Invoice", width: 92, align: "left" },
  { label: "Tanggal", width: 50, align: "left" },
  { label: "Toko / Penerima", width: 96, align: "left" },
  { label: "Deskripsi", width: 134, align: "left" },
  { label: "Pembayaran", width: 82, align: "left" },
  { label: "Jumlah", width: 86, align: "right" },
];
const LIST_ROW_HEIGHT = 14;

function shortDate(dateIso: string): string {
  const [y, m, d] = dateIso.split("-");
  return `${d}/${m}/${y}`;
}

function drawInvoiceList(doc: PDFDocument, start: Cursor, fonts: Fonts, invoices: readonly JsInvoice[]): Cursor {
  const header: TextStyle = { font: fonts.bold, size: 7.5 };
  const body: TextStyle = { font: fonts.regular, size: 7.5 };
  const drawHeader = (c: Cursor): Cursor => {
    drawTableRow(c.page, LIST_COLUMNS, LIST_COLUMNS.map((col) => col.label), c.top, LIST_ROW_HEIGHT + 2, header, GREY_FILL);
    return { ...c, top: c.top + LIST_ROW_HEIGHT + 2 };
  };

  let cursor = ensureSpace(doc, start, SECTION_GAP + LIST_ROW_HEIGHT * 4);
  cursor = drawHeader(drawHeading(cursor, fonts, "Daftar invoice"));
  for (const inv of invoices) {
    if (cursor.top + LIST_ROW_HEIGHT > CONTENT_BOTTOM) cursor = drawHeader(newPage(doc));
    const values = [
      inv.number,
      shortDate(inv.dateIso),
      inv.toko,
      invoiceDescription(inv),
      inv.pembayaran,
      formatRupiah(inv.nominal),
    ];
    drawTableRow(cursor.page, LIST_COLUMNS, values, cursor.top, LIST_ROW_HEIGHT, body);
    cursor = { ...cursor, top: cursor.top + LIST_ROW_HEIGHT };
  }

  cursor = ensureSpace(doc, cursor, LIST_ROW_HEIGHT + 2);
  const totalValues = [`Total (${invoices.length} invoice)`, "", "", "", "", formatRupiah(sumNominal(invoices))];
  drawTableRow(cursor.page, LIST_COLUMNS, totalValues, cursor.top, LIST_ROW_HEIGHT + 2, header, GREY_FILL);
  return { ...cursor, top: cursor.top + LIST_ROW_HEIGHT + 2 };
}

function drawFooters(doc: PDFDocument, fonts: Fonts, label: string): void {
  const style: TextStyle = { font: fonts.regular, size: 7.5, color: GREY_TEXT };
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    const top = LETTER.height - 30;
    drawText(page, label, { x: MARGIN, top }, style);
    drawText(
      page,
      `Halaman ${i + 1} dari ${pages.length}`,
      { x: MARGIN, width: CONTENT_WIDTH, top, align: "right" },
      style
    );
  });
}

export async function buildRingkasanPdf(invoices: readonly JsInvoice[], period: InvoicePeriod): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const title = outputNames(period).ringkasan.replace(/\.pdf$/, "");
  setPdfMeta(doc, title, `Ringkasan invoice ${ISSUER} kepada ${CUSTOMER}`);
  const fonts = await embedFonts(doc);

  let cursor = drawTitle(newPage(doc), fonts, period);
  cursor = drawTotalBox(cursor, fonts, invoices);
  cursor = drawPaymentRecap(doc, cursor, fonts, invoices);
  cursor = drawInvoiceList(doc, cursor, fonts, invoices);

  const signHeight = 40 + 95 + 10;
  cursor = ensureSpace(doc, cursor, signHeight);
  drawSignatures(cursor.page, fonts, cursor.top + 40);

  drawFooters(doc, fonts, title);
  return doc.save();
}
