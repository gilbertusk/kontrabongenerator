import { PDFDocument, PDFPage } from "pdf-lib";
import {
  CUSTOMER,
  CUSTOMER_SIGN,
  ISSUER,
  InvoiceRow,
  JsInvoice,
  formatRupiah,
  invoiceDate,
  invoiceRows,
  invoiceTerbilang,
} from "./invoiceJs";
import { formatAngka } from "./rincianBon";
import {
  BLACK,
  CONTENT_WIDTH,
  Fonts,
  GREY_FILL,
  GREY_LINE,
  LETTER,
  MARGIN,
  TextStyle,
  columnStarts,
  drawHLine,
  drawRect,
  drawText,
  embedFonts,
  measurer,
  wrapText,
} from "./pdfDraw";

/**
 * Invoice JS -> SHILE BALLAD di kertas Letter, meniru contoh INV/JS/10/2026/054
 * (Aneka Baut): logo JS, tabel No./Deskripsi/Qty/Harga Satuan/Jumlah, Total
 * Tagihan, terbilang, dan dua kolom tanda tangan. Rincian yang tidak muat
 * satu halaman berlanjut ke halaman berikutnya.
 */

const RIGHT = MARGIN + CONTENT_WIDTH;
const COLUMN_WIDTHS = [32, 250, 50, 105, 103] as const;
const COLUMN_HEADERS = ["No.", "Deskripsi", "Qty", "Harga Satuan", "Jumlah"] as const;
const COLUMN_X = columnStarts(MARGIN, COLUMN_WIDTHS);
const CELL_PAD = 5;
const TABLE_TOP = 160;
const HEADER_ROW_HEIGHT = 22;
/** garis dasar teks pertama di baris tabel, dari atas baris */
const FIRST_BASELINE = 14.5;
const DESC_LINE_HEIGHT = 11;
const TOTAL_ROW_HEIGHT = 18;
/** batas bawah isi halaman */
const PAGE_BOTTOM = LETTER.height - MARGIN;
/** posisi tabel di halaman lanjutan */
const CONTINUED_TABLE_TOP = 64;
const TERBILANG_GAP = 30;
const TERBILANG_LINE_HEIGHT = 11;
const SIGN_GAP = 50;
const SIGN_ROW_GAP = 95;
/** ruang di bawah garis dasar nama penanda tangan */
const SIGN_TAIL = 6;
/** pusat kolom tanda tangan "Hormat kami" dan "Diterima / Disetujui" */
const SIGN_CENTERS = [198, 460] as const;
const SIGN_BOX_WIDTH = 180;

export function setPdfMeta(doc: PDFDocument, title: string, subject: string): void {
  doc.setTitle(title);
  doc.setAuthor(ISSUER);
  doc.setSubject(subject);
  doc.setCreator("Kontrabon Generator");
  doc.setLanguage("id-ID");
}

function drawHeader(page: PDFPage, fonts: Fonts, invoice: JsInvoice): void {
  const logo: TextStyle = { font: fonts.bold, size: 60 };
  drawText(page, ISSUER, { x: MARGIN + 4, top: 76 }, logo);
  const logoWidth = fonts.bold.widthOfTextAtSize(ISSUER, logo.size);
  drawHLine(page, MARGIN + 4, MARGIN + 4 + logoWidth, 86, 4);

  const right = { x: MARGIN, width: CONTENT_WIDTH, align: "right" as const };
  drawText(page, "INVOICE", { ...right, top: 44 }, { font: fonts.bold, size: 20 });
  const meta: TextStyle = { font: fonts.regular, size: 9.5 };
  drawText(page, `No. Invoice: ${invoice.number}`, { ...right, top: 64 }, meta);
  drawText(page, `Tanggal: ${invoiceDate(invoice)}`, { ...right, top: 80 }, meta);

  drawHLine(page, MARGIN, RIGHT, 112, 2.5);
  drawText(page, "DITAGIHKAN KEPADA:", { x: MARGIN, top: 128 }, { font: fonts.bold, size: 8.5 });
  drawText(page, CUSTOMER, { x: MARGIN, top: 143 }, { font: fonts.bold, size: 12 });
}

function drawRowCells(page: PDFPage, top: number, height: number, fill?: typeof GREY_FILL): void {
  COLUMN_WIDTHS.forEach((width, i) =>
    drawRect(page, { x: COLUMN_X[i], top, width, height }, { fill, border: GREY_LINE })
  );
}

/** Baris judul kolom; mengembalikan tepi bawahnya. */
function drawTableHeader(page: PDFPage, fonts: Fonts, top: number): number {
  drawRowCells(page, top, HEADER_ROW_HEIGHT, GREY_FILL);
  const headerStyle: TextStyle = { font: fonts.bold, size: 9 };
  COLUMN_HEADERS.forEach((label, i) =>
    drawText(
      page,
      label,
      { x: COLUMN_X[i], width: COLUMN_WIDTHS[i], top: top + FIRST_BASELINE, align: "center" },
      headerStyle
    )
  );
  return top + HEADER_ROW_HEIGHT;
}

interface RowLayout {
  row: InvoiceRow;
  descLines: string[];
  height: number;
}

function layoutRow(fonts: Fonts, row: InvoiceRow): RowLayout {
  const descStyle: TextStyle = { font: fonts.regular, size: 9 };
  const descLines = wrapText(row.deskripsi, measurer(descStyle), COLUMN_WIDTHS[1] - CELL_PAD * 2);
  const lastBaseline = FIRST_BASELINE + (descLines.length - 1) * DESC_LINE_HEIGHT;
  return { row, descLines, height: Math.max(HEADER_ROW_HEIGHT, lastBaseline + 7.5) };
}

/** Satu baris barang; mengembalikan tepi bawahnya. */
function drawItemRow(page: PDFPage, fonts: Fonts, layout: RowLayout, no: number, top: number): number {
  const style: TextStyle = { font: fonts.regular, size: 9 };
  drawRowCells(page, top, layout.height);
  const baseline = top + FIRST_BASELINE;
  const cell = (i: number, align: "center" | "right") => ({
    x: COLUMN_X[i] + CELL_PAD,
    width: COLUMN_WIDTHS[i] - CELL_PAD * 2,
    top: baseline,
    align,
  });
  drawText(page, String(no), cell(0, "center"), style);
  layout.descLines.forEach((text, i) =>
    drawText(page, text, { x: COLUMN_X[1] + CELL_PAD, top: baseline + i * DESC_LINE_HEIGHT }, style)
  );
  drawText(page, formatAngka(layout.row.qty), cell(2, "center"), style);
  drawText(page, formatRupiah(layout.row.harga), cell(3, "right"), style);
  drawText(page, formatRupiah(layout.row.jumlah), cell(4, "right"), style);
  return top + layout.height;
}

/** Baris Total Tagihan (= Nominal yang dibayar); mengembalikan tepi bawahnya. */
function drawTotalRow(page: PDFPage, fonts: Fonts, invoice: JsInvoice, top: number): number {
  const style: TextStyle = { font: fonts.bold, size: 9 };
  drawRect(
    page,
    { x: MARGIN, top, width: CONTENT_WIDTH, height: TOTAL_ROW_HEIGHT },
    { border: BLACK, borderWidth: 1.25 }
  );
  const baseline = top + 12.5;
  drawText(page, "TOTAL TAGIHAN", { x: MARGIN + 4, top: baseline }, style);
  drawText(
    page,
    formatRupiah(invoice.nominal),
    { x: MARGIN, width: CONTENT_WIDTH - 4, top: baseline, align: "right" },
    style
  );
  return top + TOTAL_ROW_HEIGHT;
}

/** Dua kolom tanda tangan; dipakai juga oleh ringkasan. */
export function drawSignatures(page: PDFPage, fonts: Fonts, top: number): void {
  const style: TextStyle = { font: fonts.regular, size: 9.5 };
  const rows: readonly [string, string][] = [
    ["Hormat kami,", "Diterima / Disetujui,"],
    [`(${ISSUER})`, `(${CUSTOMER_SIGN})`],
  ];
  rows.forEach((labels, row) =>
    labels.forEach((label, col) =>
      drawText(
        page,
        label,
        { x: SIGN_CENTERS[col] - SIGN_BOX_WIDTH / 2, width: SIGN_BOX_WIDTH, top: top + row * SIGN_ROW_GAP, align: "center" },
        style
      )
    )
  );
}

/** Halaman lanjutan: nomor invoice di kanan atas, lalu judul kolom lagi. */
function addContinuationPage(doc: PDFDocument, fonts: Fonts, invoice: JsInvoice): { page: PDFPage; top: number } {
  const page = doc.addPage([LETTER.width, LETTER.height]);
  drawText(
    page,
    `No. Invoice: ${invoice.number} (lanjutan)`,
    { x: MARGIN, width: CONTENT_WIDTH, top: 44, align: "right" },
    { font: fonts.regular, size: 9.5 }
  );
  return { page, top: drawTableHeader(page, fonts, CONTINUED_TABLE_TOP) };
}

/** Tinggi Total Tagihan + terbilang + tanda tangan di bawah tabel. */
function footerHeight(terbilangLines: number): number {
  return (
    TOTAL_ROW_HEIGHT + TERBILANG_GAP + (terbilangLines - 1) * TERBILANG_LINE_HEIGHT + SIGN_GAP + SIGN_ROW_GAP + SIGN_TAIL
  );
}

function drawInvoice(doc: PDFDocument, fonts: Fonts, invoice: JsInvoice): void {
  let page = doc.addPage([LETTER.width, LETTER.height]);
  drawHeader(page, fonts, invoice);
  let top = drawTableHeader(page, fonts, TABLE_TOP);

  invoiceRows(invoice).forEach((row, i) => {
    const layout = layoutRow(fonts, row);
    if (top + layout.height > PAGE_BOTTOM) ({ page, top } = addContinuationPage(doc, fonts, invoice));
    top = drawItemRow(page, fonts, layout, i + 1, top);
  });

  const terbilangStyle: TextStyle = { font: fonts.bold, size: 8.5 };
  const terbilang = wrapText(`Terbilang: ${invoiceTerbilang(invoice)}`, measurer(terbilangStyle), CONTENT_WIDTH);
  if (top + footerHeight(terbilang.length) > PAGE_BOTTOM) ({ page, top } = addContinuationPage(doc, fonts, invoice));

  const terbilangTop = drawTotalRow(page, fonts, invoice, top) + TERBILANG_GAP;
  terbilang.forEach((text, i) =>
    drawText(page, text, { x: MARGIN, top: terbilangTop + i * TERBILANG_LINE_HEIGHT }, terbilangStyle)
  );
  drawSignatures(page, fonts, terbilangTop + (terbilang.length - 1) * TERBILANG_LINE_HEIGHT + SIGN_GAP);
}

/** PDF berisi invoice-invoice ini, mulai halaman baru untuk tiap invoice. */
export async function buildInvoicesPdf(invoices: readonly JsInvoice[], title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  setPdfMeta(doc, title, `Invoice ${ISSUER} kepada ${CUSTOMER}`);
  const fonts = await embedFonts(doc);
  for (const invoice of invoices) drawInvoice(doc, fonts, invoice);
  return doc.save();
}
