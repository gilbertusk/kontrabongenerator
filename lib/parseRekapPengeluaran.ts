import * as XLSX from "xlsx";
import { monthOfWord } from "./bulan";
import { RincianItem, parseRincian } from "./rincianBon";

/**
 * Baca file "Rekap Pengeluaran Shile" (satu sheet per bulan) jadi daftar
 * transaksi untuk menu Invoice JS.
 *
 * Susunan tiap sheet tidak seragam (ada yang punya kolom "No" atau "Status"),
 * jadi kolom dicari dari nama header-nya. Sel tanggal bertipe Date di Excel
 * kadang tersimpan dengan hari & bulan tertukar (02/10 terbaca 10 Februari);
 * yang begitu dibalik sesuai bulan sheet dan ditandai. Kolom "Rincian"
 * (opsional) berisi barang-barang di bon, lihat rincianBon.ts.
 */

export interface RekapRow {
  /** unik di seluruh workbook: "<sheet>#<baris excel>" */
  id: string;
  /** nomor baris di Excel (1 = baris pertama) */
  excelRow: number;
  /** YYYY-MM-DD */
  dateIso: string;
  /** sel tanggal Excel yang hari & bulannya tertukar, sudah dibalik */
  isDateSwapped: boolean;
  /** tanggal di luar bulan sheet; dibiarkan apa adanya, hanya ditandai */
  isOutsideMonth: boolean;
  toko: string;
  barang: string;
  /** Rupiah, dibulatkan 2 desimal */
  nominal: number;
  pembayaran: string;
  /** barang di bon dari kolom Rincian; kosong = invoice 1 baris */
  items: RincianItem[];
}

export interface RekapSheet {
  name: string;
  year: number;
  month: number;
  rows: RekapRow[];
  /** angka di baris "Total" sheet, kalau ada */
  sheetTotal: number | null;
  /** sheet punya kolom "Rincian"; tanpa itu semua invoice 1 baris */
  hasRincianColumn: boolean;
  warnings: string[];
}

export interface RekapParseResult {
  sheets: RekapSheet[];
  /** sheet yang bukan rekap satu bulan (gabungan, catatan, dll.) */
  skippedSheets: string[];
}

/** Huruf Mandarin/Jepang + tanda baca lebar penuh. */
const CJK_RE = /[⺀-⿟　-ヿ㐀-䶿一-鿿豈-﫿＀-￯]/;
const CJK_RUN_RE = new RegExp(`${CJK_RE.source}+`, "g");
const PAREN_GROUP_RE = /[(（][^()（）]*[)）]/g;
const EDGE_SEPARATOR_RE = /^[\s\-–,/:;]+|[\s\-–,/:;]+$/g;

function collapseSpaces(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Teks untuk invoice: bagian berhuruf Mandarin dibuang (font PDF standar
 * tidak bisa mencetaknya), spasi ganda dirapikan.
 */
export function cleanText(value: unknown): string {
  const text = String(value ?? "");
  if (!CJK_RE.test(text)) return collapseSpaces(text);
  const stripped = text
    .replace(PAREN_GROUP_RE, (group) => (CJK_RE.test(group) ? " " : group))
    .replace(CJK_RUN_RE, " ")
    .replace(/[(（]\s*[)）]/g, " ");
  return collapseSpaces(stripped).replace(EDGE_SEPARATOR_RE, "");
}

function monthYearIn(text: string): { month: number; year: number } | null {
  const lower = text.toLowerCase();
  const months = new Set<number>();
  for (const word of lower.match(/[a-z]+/g) ?? []) {
    const month = monthOfWord(word);
    if (month) months.add(month);
  }
  const year = lower.match(/\b20\d{2}\b/)?.[0];
  if (months.size !== 1 || !year) return null;
  return { month: [...months][0], year: Number(year) };
}

/** Bulan & tahun sheet dari namanya ("Nov 2026"), kalau gagal dari judulnya. */
export function detectSheetMonth(
  sheetName: string,
  title: string
): { month: number; year: number } | null {
  return monthYearIn(sheetName) ?? monthYearIn(title);
}

type Field = "tanggal" | "toko" | "barang" | "nominal" | "pembayaran" | "rincian";
type Columns = Partial<Record<Field, number>>;

const HEADER_MATCHERS: Record<Field, (h: string) => boolean> = {
  tanggal: (h) => h.startsWith("tanggal"),
  toko: (h) => h === "nama" || h === "toko" || h.startsWith("nama toko"),
  barang: (h) => h.startsWith("nama barang") || h === "barang" || h.startsWith("deskripsi"),
  nominal: (h) => h.startsWith("nominal") || h === "jumlah",
  pembayaran: (h) => h.startsWith("pembayaran") || h.startsWith("metode"),
  rincian: (h) => h.startsWith("rincian"),
};

/** Baris header = baris pertama (dari 15 teratas) yang punya Tanggal & Nominal. */
function findHeader(rows: unknown[][]): { index: number; columns: Columns } | null {
  for (let index = 0; index < Math.min(rows.length, 15); index++) {
    const headers = rows[index].map((cell) => cleanText(cell).toLowerCase());
    const columns: Columns = {};
    for (const field of Object.keys(HEADER_MATCHERS) as Field[]) {
      const col = headers.findIndex(HEADER_MATCHERS[field]);
      if (col !== -1) columns[field] = col;
    }
    if (columns.tanggal !== undefined && columns.nominal !== undefined) {
      return { index, columns };
    }
  }
  return null;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function isValidDate(year: number, month: number, day: number): boolean {
  return year >= 2000 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

const TEXT_DATE_RE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/;

/** Sel tanggal: nomor seri Excel atau teks d/m/y. */
function readDateParts(cell: unknown): { y: number; m: number; d: number; isSerial: boolean } | null {
  if (typeof cell === "number") {
    const parsed = XLSX.SSF.parse_date_code(cell);
    return parsed ? { y: parsed.y, m: parsed.m, d: parsed.d, isSerial: true } : null;
  }
  const match = TEXT_DATE_RE.exec(String(cell ?? "").trim());
  if (!match) return null;
  const year = Number(match[3]);
  return { d: Number(match[1]), m: Number(match[2]), y: year < 100 ? 2000 + year : year, isSerial: false };
}

interface ResolvedDate {
  dateIso: string;
  isDateSwapped: boolean;
  isOutsideMonth: boolean;
}

function resolveDate(cell: unknown, year: number, month: number): ResolvedDate | null {
  const parts = readDateParts(cell);
  if (!parts) return null;
  let { m, d } = parts;
  // Excel menyimpan "02/10/2026" sebagai 10 Februari: balik kalau harinya = bulan sheet.
  const isDateSwapped = parts.isSerial && m !== month && d === month;
  if (isDateSwapped) [m, d] = [d, m];
  if (!isValidDate(parts.y, m, d)) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    dateIso: `${parts.y}-${pad(m)}-${pad(d)}`,
    isDateSwapped,
    isOutsideMonth: parts.y !== year || m !== month,
  };
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function isTotalRow(row: unknown[], dateCol: number): boolean {
  return row.slice(0, dateCol + 1).some((cell) => /^(grand )?total\b/i.test(cleanText(cell)));
}

function skipWarning(label: string, excelRows: readonly number[]): string {
  const shown = excelRows.slice(0, 10).join(", ");
  const more = excelRows.length > 10 ? ", dst." : "";
  return `${excelRows.length} baris ${label} dilewati (baris ${shown}${more}).`;
}

function firstText(rows: readonly unknown[][]): string {
  for (const row of rows) {
    const cell = row.find((c) => String(c ?? "").trim() !== "");
    if (cell !== undefined) return String(cell);
  }
  return "";
}

/** Sel Rincian -> barang (nama tanpa huruf Mandarin); string = pesan peringatan. */
function readItems(cell: unknown, excelRow: number): RincianItem[] | string {
  const result = parseRincian(String(cell ?? ""));
  if (!result.ok) return `Rincian baris ${excelRow} tidak terbaca, invoice dibuat 1 baris: ${result.error}`;
  return result.items.map((item) => ({ ...item, nama: cleanText(item.nama) || item.nama }));
}

function parseSheet(name: string, ws: XLSX.WorkSheet): RekapSheet | null {
  if (!ws["!ref"]) return null;
  const firstRow = XLSX.utils.decode_range(ws["!ref"]).s.r;
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null, blankrows: true });
  const header = findHeader(rows);
  if (!header) return null;
  const period = detectSheetMonth(name, firstText(rows.slice(0, header.index)));
  if (!period) return null;

  const { columns } = header;
  const dateCol = columns.tanggal as number;
  const text = (row: unknown[], field: Field) =>
    columns[field] === undefined ? "" : cleanText(row[columns[field] as number]);

  const parsed: RekapRow[] = [];
  const skipped = { note: [] as number[], noDate: [] as number[], noAmount: [] as number[] };
  const rincianWarnings: string[] = [];
  let sheetTotal: number | null = null;

  rows.slice(header.index + 1).forEach((row, i) => {
    const excelRow = firstRow + header.index + i + 2;
    if (row.every((cell) => cleanText(cell) === "")) return;
    const amountCell = row[columns.nominal as number];
    const amount = typeof amountCell === "number" && amountCell > 0 ? roundMoney(amountCell) : null;
    if (isTotalRow(row, dateCol)) {
      if (sheetTotal === null && typeof amountCell === "number") sheetTotal = roundMoney(amountCell);
      return;
    }
    const date = resolveDate(row[dateCol], period.year, period.month);
    if (!date && amount === null) skipped.note.push(excelRow);
    else if (!date) skipped.noDate.push(excelRow);
    else if (amount === null) skipped.noAmount.push(excelRow);
    else {
      const items = columns.rincian === undefined ? [] : readItems(row[columns.rincian], excelRow);
      if (typeof items === "string") rincianWarnings.push(items);
      parsed.push({
        id: `${name}#${excelRow}`,
        excelRow,
        ...date,
        toko: text(row, "toko"),
        barang: text(row, "barang"),
        nominal: amount,
        pembayaran: text(row, "pembayaran"),
        items: typeof items === "string" ? [] : items,
      });
    }
  });

  const warnings = [
    skipped.note.length ? skipWarning("catatan tanpa tanggal & nominal", skipped.note) : "",
    skipped.noDate.length ? skipWarning("bernominal tanpa tanggal yang terbaca", skipped.noDate) : "",
    skipped.noAmount.length ? skipWarning("bertanggal tanpa nominal", skipped.noAmount) : "",
    ...rincianWarnings,
  ].filter(Boolean);

  return { name, ...period, rows: parsed, sheetTotal, hasRincianColumn: columns.rincian !== undefined, warnings };
}

/** Semua sheet rekap bulanan di workbook, urut seperti di file. */
export function parseRekapWorkbook(buffer: ArrayBuffer | Uint8Array): RekapParseResult {
  const wb = XLSX.read(buffer, { type: "array" });
  const sheets: RekapSheet[] = [];
  const skippedSheets: string[] = [];
  for (const name of wb.SheetNames) {
    const sheet = parseSheet(name, wb.Sheets[name]);
    if (sheet) sheets.push(sheet);
    else skippedSheets.push(name);
  }
  return { sheets, skippedSheets };
}
