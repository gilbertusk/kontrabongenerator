import { PDFDocument, PDFPage, rgb } from "pdf-lib";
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
  Fonts,
  LETTER,
  TextBox,
  TextStyle,
  drawHLine,
  drawRect,
  drawText,
  drawVLine,
  embedFonts,
  measurer,
  printedWidth,
  wrapText,
} from "./pdfDraw";

/**
 * Invoice JS -> SHILE BALLAD di kertas Letter. Ukuran dan posisi mengikuti PDF
 * contoh "Invoice_JS_November_2026_semua.pdf" (diukur dari halaman INV 001):
 * logo JS, tabel No./Deskripsi/Qty/Harga Satuan/Jumlah, Total Tagihan,
 * terbilang, dan dua kolom tanda tangan. Semua posisi diukur dari ATAS halaman;
 * angka "baseline" = garis dasar teks. Rincian yang tidak muat satu halaman
 * berlanjut ke halaman berikutnya.
 */

const FONT_SIZE = 10;

/** Bagian kepala: logo, judul, nomor & tanggal, garis tebal, penerima. */
const HEAD = {
  logoX: 25.9,
  logoBaseline: 72.7,
  logoSize: 50,
  logoBarTop: 77.7,
  logoBarHeight: 5.2,
  titleRight: 563.5,
  titleBaseline: 43.7,
  titleSize: 18,
  numberBaseline: 62.8,
  dateBaseline: 80.2,
  ruleTop: 111.7,
  ruleHeight: 2,
  billToBaseline: 123.7,
  customerX: 20.7,
  customerBaseline: 138.9,
  customerSize: 12,
} as const;

/** tepi kiri/kanan garis tebal, isi kepala tabel, dan kotak Total */
const TABLE_LEFT = 18.5;
const TABLE_RIGHT = 566.6;
/** tepi kiri teks "DITAGIHKAN KEPADA:", TOTAL TAGIHAN, dan terbilang */
const TEXT_LEFT = 20.4;
/** tepi kanan teks rata kanan: nomor & tanggal invoice, Jumlah, Total */
const TEXT_RIGHT = 564.6;

const COLUMN_HEADERS = ["No.", "Deskripsi", "Qty", "Harga Satuan", "Jumlah"] as const;
/** garis tegak tabel; judul kolom di tengah antara dua garis */
const COLUMN_LINES = [18.1, 46.3, 301.0, 368.6, 464.6, 566.1] as const;
/** garis mendatar tabel */
const GRID_LEFT = 19.0;
const GRID_RIGHT = 567.0;
const GRID_COLOR = rgb(0.718, 0.718, 0.718);
const GRID_WIDTH = 1;
const HEADER_FILL = rgb(0.906, 0.902, 0.902);
const TABLE_TOP = 156.6;
const HEADER_ROW_HEIGHT = 23.2;
const HEADER_BASELINE = 15.8;

const DESC_X = 48.6;
/** lebar maksimal satu baris deskripsi sebelum dipecah */
const DESC_MAX_WIDTH = 248.7;
const DESC_LINE_HEIGHT = 12;

/**
 * Ukuran baris barang. Tinggi baris = padding + DESC_LINE_HEIGHT x jumlah baris
 * deskripsi; deskripsi mulai dari atas, No./Qty/harga di tengah baris.
 */
interface RowStyle {
  padding: number;
  /** garis dasar baris deskripsi pertama, dari atas baris */
  firstBaseline: number;
  /** garis dasar No./Qty/harga = tengah baris + ini */
  middleBaseline: number;
}
const NORMAL_ROW: RowStyle = { padding: 17, firstBaseline: 18.5, middleBaseline: 4 };
/** dipakai kalau invoice tidak muat 1 halaman dengan baris biasa (INV 064 contoh) */
const COMPACT_ROW: RowStyle = { padding: 8, firstBaseline: 13.5, middleBaseline: 3.5 };

const NO_CENTER = 33.0;
const QTY_CENTER = 335.7;
const HARGA_RIGHT = 463.1;

/** kotak Total Tagihan, 1pt di bawah baris terakhir */
const TOTAL_GAP = 1;
const TOTAL_ROW_HEIGHT = 15.2;
const TOTAL_BORDER = 2;
const TOTAL_BASELINE = 10.7;
/** garis dasar terbilang, dari garis dasar TOTAL TAGIHAN */
const TERBILANG_GAP = 38.7;
const TERBILANG_LINE_HEIGHT = 12;
/** garis dasar "Hormat kami,", dari garis dasar terbilang terakhir */
const SIGN_GAP = 44;
/** ruang di bawah garis dasar nama penanda tangan (kaki huruf 11pt); INV 064 contoh (12 barang) tetap 1 halaman */
const SIGN_TAIL = 3;

/**
 * Batas bawah isi halaman (margin 3/4 inci). Di contoh, invoice dengan tanda
 * tangan sampai garis dasar 564 tetap baris biasa, sedangkan INV 064 (yang
 * butuh sampai 750) dirapatkan.
 */
const PAGE_BOTTOM = LETTER.height - 54;
/** posisi tabel di halaman lanjutan */
const CONTINUED_TABLE_TOP = 64;

export interface SignatureLayout {
  size: number;
  /** pusat kolom "Hormat kami" dan "Diterima / Disetujui" */
  centers: readonly [number, number];
  /** jarak garis dasar label ke nama penanda tangan */
  rowGap: number;
}

/** Contoh memakai Carlito 11; font standar PDF terdekat adalah Helvetica. */
const INVOICE_SIGNATURE: SignatureLayout = { size: 11, centers: [208.4, 468.3], rowGap: 116.1 };
const RINGKASAN_SIGNATURE: SignatureLayout = { size: 9.5, centers: [198, 460], rowGap: 95 };

const rightAt = (right: number, top: number): TextBox => ({ x: 0, width: right, top, align: "right" });
const centerAt = (center: number, top: number): TextBox => ({ x: center - 150, width: 300, top, align: "center" });
/** Seperti contoh: dua spasi setelah "Rp" ("Rp  45,100"). */
const money = (amount: number): string => formatRupiah(amount).replace(/^Rp /, "Rp  ");

export function setPdfMeta(doc: PDFDocument, title: string, subject: string): void {
  doc.setTitle(title);
  doc.setAuthor(ISSUER);
  doc.setSubject(subject);
  doc.setCreator("Kontrabon Generator");
  doc.setLanguage("id-ID");
}

function drawHeader(page: PDFPage, fonts: Fonts, invoice: JsInvoice): void {
  const logo: TextStyle = { font: fonts.bold, size: HEAD.logoSize };
  drawText(page, ISSUER, { x: HEAD.logoX, top: HEAD.logoBaseline }, logo);
  const logoWidth = printedWidth(fonts.bold, ISSUER, logo.size);
  drawRect(page, { x: HEAD.logoX, top: HEAD.logoBarTop, width: logoWidth, height: HEAD.logoBarHeight }, { fill: BLACK });

  drawText(page, "INVOICE", rightAt(HEAD.titleRight, HEAD.titleBaseline), { font: fonts.bold, size: HEAD.titleSize });
  const meta: TextStyle = { font: fonts.regular, size: FONT_SIZE };
  drawText(page, `No. Invoice: ${invoice.number}`, rightAt(TEXT_RIGHT, HEAD.numberBaseline), meta);
  drawText(page, `Tanggal: ${invoiceDate(invoice)}`, rightAt(TEXT_RIGHT, HEAD.dateBaseline), meta);

  drawRect(
    page,
    { x: TABLE_LEFT, top: HEAD.ruleTop, width: TABLE_RIGHT - TABLE_LEFT, height: HEAD.ruleHeight },
    { fill: BLACK }
  );
  drawText(page, "DITAGIHKAN KEPADA:", { x: TEXT_LEFT, top: HEAD.billToBaseline }, { font: fonts.bold, size: FONT_SIZE });
  drawText(page, CUSTOMER, { x: HEAD.customerX, top: HEAD.customerBaseline }, { font: fonts.bold, size: HEAD.customerSize });
}

const drawGridLine = (page: PDFPage, top: number): void =>
  drawHLine(page, GRID_LEFT, GRID_RIGHT, top, GRID_WIDTH, GRID_COLOR);

/** Bagian tabel di satu halaman: dari kepala tabel sampai baris terakhir yang sudah digambar. */
interface TableCursor {
  page: PDFPage;
  tableTop: number;
  top: number;
}

/** Kepala tabel (abu-abu) dengan judul kolom. */
function startTable(page: PDFPage, fonts: Fonts, tableTop: number): TableCursor {
  drawRect(
    page,
    { x: TABLE_LEFT, top: tableTop, width: TABLE_RIGHT - TABLE_LEFT, height: HEADER_ROW_HEIGHT },
    { fill: HEADER_FILL }
  );
  drawGridLine(page, tableTop);
  drawGridLine(page, tableTop + HEADER_ROW_HEIGHT);
  const headerStyle: TextStyle = { font: fonts.bold, size: FONT_SIZE };
  COLUMN_HEADERS.forEach((label, i) => {
    const center = (COLUMN_LINES[i] + COLUMN_LINES[i + 1]) / 2;
    drawText(page, label, centerAt(center, tableTop + HEADER_BASELINE), headerStyle);
  });
  return { page, tableTop, top: tableTop + HEADER_ROW_HEIGHT };
}

/** Garis tegak dari kepala tabel sampai baris terakhir di halaman ini. */
function closeTable(cursor: TableCursor): void {
  for (const x of COLUMN_LINES) drawVLine(cursor.page, x, cursor.tableTop, cursor.top, GRID_WIDTH, GRID_COLOR);
}

interface RowLayout {
  row: InvoiceRow;
  descLines: string[];
  rowStyle: RowStyle;
  height: number;
}

function layoutRow(descLines: string[], row: InvoiceRow, rowStyle: RowStyle): RowLayout {
  return { row, descLines, rowStyle, height: rowStyle.padding + DESC_LINE_HEIGHT * descLines.length };
}

/** Baris biasa kalau seluruh invoice muat 1 halaman; kalau tidak, baris dirapatkan. */
function planRows(fonts: Fonts, rows: readonly InvoiceRow[], footer: number): RowLayout[] {
  const measure = measurer({ font: fonts.regular, size: FONT_SIZE });
  const wrapped = rows.map((row) => wrapText(row.deskripsi, measure, DESC_MAX_WIDTH));
  const normal = rows.map((row, i) => layoutRow(wrapped[i], row, NORMAL_ROW));
  const height = normal.reduce((sum, layout) => sum + layout.height, 0);
  if (TABLE_TOP + HEADER_ROW_HEIGHT + height + footer <= PAGE_BOTTOM) return normal;
  return rows.map((row, i) => layoutRow(wrapped[i], row, COMPACT_ROW));
}

/** Satu baris barang; deskripsi dari atas, kolom lain di tengah baris. Mengembalikan tepi bawahnya. */
function drawItemRow(page: PDFPage, fonts: Fonts, layout: RowLayout, no: number, top: number): number {
  const style: TextStyle = { font: fonts.regular, size: FONT_SIZE };
  const { firstBaseline, middleBaseline } = layout.rowStyle;
  const middle = top + layout.height / 2 + middleBaseline;
  drawText(page, String(no), centerAt(NO_CENTER, middle), style);
  layout.descLines.forEach((text, i) =>
    drawText(page, text, { x: DESC_X, top: top + firstBaseline + i * DESC_LINE_HEIGHT }, style)
  );
  drawText(page, formatAngka(layout.row.qty), centerAt(QTY_CENTER, middle), style);
  drawText(page, money(layout.row.harga), rightAt(HARGA_RIGHT, middle), style);
  drawText(page, money(layout.row.jumlah), rightAt(TEXT_RIGHT, middle), style);
  return top + layout.height;
}

/** Kotak Total Tagihan (= Nominal yang dibayar); mengembalikan garis dasar teksnya. */
function drawTotalRow(page: PDFPage, fonts: Fonts, invoice: JsInvoice, tableBottom: number): number {
  const style: TextStyle = { font: fonts.bold, size: FONT_SIZE };
  const top = tableBottom + TOTAL_GAP;
  drawRect(
    page,
    { x: TABLE_LEFT, top, width: TABLE_RIGHT - TABLE_LEFT - 0.1, height: TOTAL_ROW_HEIGHT },
    { border: BLACK, borderWidth: TOTAL_BORDER }
  );
  const baseline = top + TOTAL_BASELINE;
  drawText(page, "TOTAL TAGIHAN", { x: TEXT_LEFT, top: baseline }, style);
  drawText(page, money(invoice.nominal), rightAt(TEXT_RIGHT, baseline), style);
  return baseline;
}

/** Dua kolom tanda tangan; dipakai juga oleh ringkasan (ukuran bawaan ringkasan). */
export function drawSignatures(
  page: PDFPage,
  fonts: Fonts,
  top: number,
  layout: SignatureLayout = RINGKASAN_SIGNATURE
): void {
  const style: TextStyle = { font: fonts.regular, size: layout.size };
  const rows: readonly [string, string][] = [
    ["Hormat kami,", "Diterima / Disetujui,"],
    [`(${ISSUER})`, `(${CUSTOMER_SIGN})`],
  ];
  rows.forEach((labels, row) =>
    labels.forEach((label, col) =>
      drawText(page, label, centerAt(layout.centers[col], top + row * layout.rowGap), style)
    )
  );
}

/** Tutup tabel di halaman ini, lalu lanjut di halaman baru: nomor invoice di kanan atas + judul kolom lagi. */
function continueTable(doc: PDFDocument, fonts: Fonts, invoice: JsInvoice, cursor: TableCursor): TableCursor {
  drawGridLine(cursor.page, cursor.top);
  closeTable(cursor);
  const page = doc.addPage([LETTER.width, LETTER.height]);
  drawText(
    page,
    `No. Invoice: ${invoice.number} (lanjutan)`,
    rightAt(TEXT_RIGHT, HEAD.titleBaseline),
    { font: fonts.regular, size: FONT_SIZE }
  );
  return startTable(page, fonts, CONTINUED_TABLE_TOP);
}

/** Tinggi Total Tagihan + terbilang + tanda tangan di bawah baris terakhir. */
function footerHeight(terbilangLines: number): number {
  return (
    TOTAL_GAP +
    TOTAL_BASELINE +
    TERBILANG_GAP +
    (terbilangLines - 1) * TERBILANG_LINE_HEIGHT +
    SIGN_GAP +
    INVOICE_SIGNATURE.rowGap +
    SIGN_TAIL
  );
}

function drawInvoice(doc: PDFDocument, fonts: Fonts, invoice: JsInvoice): void {
  const firstPage = doc.addPage([LETTER.width, LETTER.height]);
  drawHeader(firstPage, fonts, invoice);
  let cursor = startTable(firstPage, fonts, TABLE_TOP);
  const terbilangStyle: TextStyle = { font: fonts.bold, size: FONT_SIZE };
  const terbilang = wrapText(`Terbilang: ${invoiceTerbilang(invoice)}`, measurer(terbilangStyle), TEXT_RIGHT - TEXT_LEFT);
  const footer = footerHeight(terbilang.length);

  const layouts = planRows(fonts, invoiceRows(invoice), footer);
  layouts.forEach((layout, i) => {
    // baris terakhir selalu satu halaman dengan Total Tagihan, supaya Total tidak sendirian
    const needed = layout.height + (i === layouts.length - 1 ? footer : 0);
    const hasRows = cursor.top > cursor.tableTop + HEADER_ROW_HEIGHT;
    if (hasRows && cursor.top + needed > PAGE_BOTTOM) cursor = continueTable(doc, fonts, invoice, cursor);
    else if (i > 0) drawGridLine(cursor.page, cursor.top);
    cursor = { ...cursor, top: drawItemRow(cursor.page, fonts, layout, i + 1, cursor.top) };
  });
  closeTable(cursor);

  const terbilangTop = drawTotalRow(cursor.page, fonts, invoice, cursor.top) + TERBILANG_GAP;
  terbilang.forEach((text, i) =>
    drawText(cursor.page, text, { x: TEXT_LEFT, top: terbilangTop + i * TERBILANG_LINE_HEIGHT }, terbilangStyle)
  );
  const signTop = terbilangTop + (terbilang.length - 1) * TERBILANG_LINE_HEIGHT + SIGN_GAP;
  drawSignatures(cursor.page, fonts, signTop, INVOICE_SIGNATURE);
}

/** PDF berisi invoice-invoice ini, mulai halaman baru untuk tiap invoice. */
export async function buildInvoicesPdf(invoices: readonly JsInvoice[], title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  setPdfMeta(doc, title, `Invoice ${ISSUER} kepada ${CUSTOMER}`);
  const fonts = await embedFonts(doc);
  for (const invoice of invoices) drawInvoice(doc, fonts, invoice);
  return doc.save();
}
