import { PDFDocument, PDFPage } from "pdf-lib";
import { CUSTOMER, CUSTOMER_SIGN, ISSUER, JsInvoice, formatRupiah, formatTanggalPanjang } from "./invoiceJs";
import { terbilangAngka } from "./terbilang";
import {
  BLACK,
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
  measurer,
  wrapText,
} from "./pdfDraw";

/**
 * Invoice JS -> SHILE BALLAD, satu halaman Letter per invoice, meniru contoh
 * INV/JS/10/2026/054 (Aneka Baut): logo JS, tabel No./Deskripsi/Qty/Harga
 * Satuan/Jumlah, Total Tagihan, terbilang, dan dua kolom tanda tangan.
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
const TOKO_LINE_HEIGHT = 10;
const TOTAL_ROW_HEIGHT = 18;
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
  drawText(page, `Tanggal: ${formatTanggalPanjang(invoice.dateIso)}`, { ...right, top: 80 }, meta);

  drawHLine(page, MARGIN, RIGHT, 112, 2.5);
  drawText(page, "DITAGIHKAN KEPADA:", { x: MARGIN, top: 128 }, { font: fonts.bold, size: 8.5 });
  drawText(page, CUSTOMER, { x: MARGIN, top: 143 }, { font: fonts.bold, size: 12 });
}

function drawRowCells(page: PDFPage, top: number, height: number, fill?: typeof GREY_FILL): void {
  COLUMN_WIDTHS.forEach((width, i) =>
    drawRect(page, { x: COLUMN_X[i], top, width, height }, { fill, border: GREY_LINE })
  );
}

/** Baris item; mengembalikan tepi bawahnya. */
function drawItemRow(page: PDFPage, fonts: Fonts, invoice: JsInvoice, top: number): number {
  const descStyle: TextStyle = { font: fonts.regular, size: 9 };
  const tokoStyle: TextStyle = { font: fonts.regular, size: 7.5, color: GREY_TEXT };
  const descWidth = COLUMN_WIDTHS[1] - CELL_PAD * 2;
  const descLines = wrapText(invoice.barang, measurer(descStyle), descWidth);
  const tokoLines = invoice.toko ? wrapText(invoice.toko, measurer(tokoStyle), descWidth) : [];
  const lastBaseline =
    FIRST_BASELINE + (descLines.length - 1) * DESC_LINE_HEIGHT + tokoLines.length * TOKO_LINE_HEIGHT;
  const height = Math.max(HEADER_ROW_HEIGHT, lastBaseline + 7.5);
  drawRowCells(page, top, height);

  const baseline = top + FIRST_BASELINE;
  const cell = (i: number, align: "center" | "right") => ({
    x: COLUMN_X[i] + CELL_PAD,
    width: COLUMN_WIDTHS[i] - CELL_PAD * 2,
    top: baseline,
    align,
  });
  drawText(page, "1", cell(0, "center"), descStyle);
  descLines.forEach((text, i) =>
    drawText(page, text, { x: COLUMN_X[1] + CELL_PAD, top: baseline + i * DESC_LINE_HEIGHT }, descStyle)
  );
  const tokoTop = baseline + (descLines.length - 1) * DESC_LINE_HEIGHT;
  tokoLines.forEach((text, i) =>
    drawText(page, text, { x: COLUMN_X[1] + CELL_PAD, top: tokoTop + (i + 1) * TOKO_LINE_HEIGHT }, tokoStyle)
  );
  drawText(page, "1", cell(2, "center"), descStyle);
  drawText(page, formatRupiah(invoice.nominal), cell(3, "right"), descStyle);
  drawText(page, formatRupiah(invoice.nominal), cell(4, "right"), descStyle);
  return top + height;
}

/** Tabel item + Total Tagihan; mengembalikan tepi bawah tabel. */
function drawTable(page: PDFPage, fonts: Fonts, invoice: JsInvoice): number {
  drawRowCells(page, TABLE_TOP, HEADER_ROW_HEIGHT, GREY_FILL);
  const headerStyle: TextStyle = { font: fonts.bold, size: 9 };
  COLUMN_HEADERS.forEach((label, i) =>
    drawText(
      page,
      label,
      { x: COLUMN_X[i], width: COLUMN_WIDTHS[i], top: TABLE_TOP + FIRST_BASELINE, align: "center" },
      headerStyle
    )
  );

  const totalTop = drawItemRow(page, fonts, invoice, TABLE_TOP + HEADER_ROW_HEIGHT);
  drawRect(
    page,
    { x: MARGIN, top: totalTop, width: CONTENT_WIDTH, height: TOTAL_ROW_HEIGHT },
    { border: BLACK, borderWidth: 1.25 }
  );
  const baseline = totalTop + 12.5;
  drawText(page, "TOTAL TAGIHAN", { x: MARGIN + 4, top: baseline }, headerStyle);
  drawText(
    page,
    formatRupiah(invoice.nominal),
    { x: MARGIN, width: CONTENT_WIDTH - 4, top: baseline, align: "right" },
    headerStyle
  );
  return totalTop + TOTAL_ROW_HEIGHT;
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
        { x: SIGN_CENTERS[col] - SIGN_BOX_WIDTH / 2, width: SIGN_BOX_WIDTH, top: top + row * 95, align: "center" },
        style
      )
    )
  );
}

function drawInvoicePage(page: PDFPage, fonts: Fonts, invoice: JsInvoice): void {
  drawHeader(page, fonts, invoice);
  const tableBottom = drawTable(page, fonts, invoice);

  const terbilangStyle: TextStyle = { font: fonts.bold, size: 8.5 };
  const terbilang = wrapText(
    `Terbilang: ${terbilangAngka(invoice.nominal)}`,
    measurer(terbilangStyle),
    CONTENT_WIDTH
  );
  const terbilangTop = tableBottom + 30;
  terbilang.forEach((text, i) =>
    drawText(page, text, { x: MARGIN, top: terbilangTop + i * 11 }, terbilangStyle)
  );

  drawSignatures(page, fonts, terbilangTop + (terbilang.length - 1) * 11 + 50);
}

/** PDF berisi invoice-invoice ini, satu halaman per invoice. */
export async function buildInvoicesPdf(invoices: readonly JsInvoice[], title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  setPdfMeta(doc, title, `Invoice ${ISSUER} kepada ${CUSTOMER}`);
  const fonts = await embedFonts(doc);
  for (const invoice of invoices) {
    drawInvoicePage(doc.addPage([LETTER.width, LETTER.height]), fonts, invoice);
  }
  return doc.save();
}
