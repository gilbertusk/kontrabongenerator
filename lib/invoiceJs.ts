import { monthOfWord } from "./bulan";
import type { RincianItem } from "./rincianBon";
import { terbilangAngka } from "./terbilang";

/**
 * Aturan invoice JS -> SHILE BALLAD (menu Invoice JS):
 * 1 baris transaksi di sheet bulanan = 1 invoice, nomor INV/JS/MM/YYYY/NNN.
 * Belanja dinomori dulu sesuai urutan baris, Gaji Tukang dapat nomor paling
 * akhir (pola invoice Oktober). Tabel berisi barang di bon (kolom Rincian)
 * dengan qty & harga asli; tanpa rincian 1 baris Qty 1 senilai Nominal.
 * Total Tagihan selalu = Nominal (yang dibayar, sudah termasuk diskon/biaya).
 */

export const ISSUER = "JS";
export const CUSTOMER = "SHILE BALLAD";
export const CUSTOMER_SIGN = "SHILE";
export const GAJI_TUKANG = "Gaji Tukang";

/** Satu transaksi yang ditagihkan (dikirim browser ke server). */
export interface InvoiceJsLine {
  /** YYYY-MM-DD */
  dateIso: string;
  toko: string;
  barang: string;
  /** Rupiah, maksimal 2 desimal */
  nominal: number;
  pembayaran: string;
  /** nomor baris di Excel, untuk Rekap xlsx */
  excelRow?: number;
  /** barang di bon (kolom Rincian); kosong/tidak ada = 1 baris */
  items?: RincianItem[];
}

type LineText = Pick<InvoiceJsLine, "toko" | "barang" | "items"> & { dateIso?: string };

const GAJI_TUKANG_PREFIX = /^gaji\s+tukang\b/i;

/** Baris upah tukang mingguan: Nama Toko "Gaji Tukang". */
export function isGajiTukang({ toko, barang }: LineText): boolean {
  return GAJI_TUKANG_PREFIX.test(toko.trim()) || GAJI_TUKANG_PREFIX.test(barang.trim());
}

/** Urutan penomoran: belanja sesuai urutan baris, lalu Gaji Tukang. */
export function orderForInvoicing<T extends LineText>(lines: readonly T[]): T[] {
  return [...lines.filter((l) => !isGajiTukang(l)), ...lines.filter(isGajiTukang)];
}

export interface JsInvoice extends InvoiceJsLine {
  seq: number;
  /** INV/JS/11/2026/001 */
  number: string;
}

/** Bulan & tahun sheet; dipakai untuk MM/YYYY di nomor invoice. */
export interface InvoicePeriod {
  year: number;
  month: number;
}

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Panjang maksimal nama toko di nama file PDF per invoice. */
const FILE_TOKO_MAX = 40;

const pad2 = (n: number) => String(n).padStart(2, "0");
const roundMoney = (n: number) => Math.round(n * 100) / 100;

export function invoiceNumber(period: InvoicePeriod, seq: number): string {
  return `INV/JS/${pad2(period.month)}/${period.year}/${String(seq).padStart(3, "0")}`;
}

/** Beri nomor berurutan mulai `startSeq`, mengikuti urutan `lines`. */
export function numberInvoices(
  lines: readonly InvoiceJsLine[],
  period: InvoicePeriod,
  startSeq: number
): JsInvoice[] {
  return lines.map((line, i) => ({
    ...line,
    seq: startSeq + i,
    number: invoiceNumber(period, startSeq + i),
  }));
}

function dateParts(dateIso: string): { year: number; month: number; day: number } {
  const [year, month, day] = dateIso.split("-").map(Number);
  return { year, month, day };
}

/** "2026-11-01" -> "1 November 2026" */
export function formatTanggalPanjang(dateIso: string): string {
  const { year, month, day } = dateParts(dateIso);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Tanggal di invoice: Gaji Tukang memakai tanggal 2 digit ("06 November 2026"). */
export function invoiceDate(line: InvoiceJsLine): string {
  if (!isGajiTukang(line)) return formatTanggalPanjang(line.dateIso);
  const { year, month, day } = dateParts(line.dateIso);
  return `${pad2(day)} ${MONTHS[month - 1]} ${year}`;
}

/** Barang di bon yang dicetak; Gaji Tukang selalu 1 baris. */
export function rincianOf(line: LineText): RincianItem[] {
  return isGajiTukang(line) ? [] : (line.items ?? []);
}

/** Baris Excel belanja yang invoicenya 1 baris karena Rincian kosong/tidak terbaca. */
export function rowsWithoutRincian(rows: readonly (LineText & { excelRow: number })[]): number[] {
  return rows.filter((r) => !isGajiTukang(r) && rincianOf(r).length === 0).map((r) => r.excelRow);
}

/** Singkatan bulan di periode Gaji Tukang, seperti nama sheet ("Agust", "Sept"). */
const MONTHS_GAJI = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agust", "Sept", "Okt", "Nov", "Des"];
const PERIOD_RE =
  /^(?:gaji\s+tukang\s*)?(?:periode\s*)?(\d{1,2})\s*([a-z]+)\.?\s*(\d{4})?\s*(?:-|–|s\/d|sd|sampai)\s*(\d{1,2})\s*([a-z]+)\.?\s*(\d{4})?$/i;

/**
 * "Periode 25 Sep - 02 Okt 2026" -> "25 Sept 2026 - 02 Okt 2026" seperti contoh
 * invoice Gaji Tukang. Tahun yang tidak ditulis diambil dari tanggal invoice;
 * null kalau teksnya bukan sekadar periode.
 */
function gajiPeriod(barang: string, dateIso: string | undefined): string | null {
  const m = PERIOD_RE.exec(barang);
  const startMonth = m && monthOfWord(m[2]);
  const endMonth = m && monthOfWord(m[5]);
  if (!m || !startMonth || !endMonth) return null;
  const [invoiceYear, invoiceMonth] = (dateIso ?? "").split("-").map(Number);
  // periode Desember yang ditagihkan Januari = tahun sebelumnya
  const endYear = m[6] ? Number(m[6]) : endMonth > invoiceMonth ? invoiceYear - 1 : invoiceYear;
  if (!endYear) return null;
  const startYear = m[3] ? Number(m[3]) : startMonth > endMonth ? endYear - 1 : endYear;
  const format = (day: string, month: number, year: number) => `${pad2(Number(day))} ${MONTHS_GAJI[month - 1]} ${year}`;
  return `${format(m[1], startMonth, startYear)} - ${format(m[4], endMonth, endYear)}`;
}

/** Deskripsi baris tunggal: Nama Barang, atau "Gaji Tukang Periode ..." untuk upah tukang. */
function singleDescription(line: LineText): string {
  const barang = line.barang.trim();
  if (!isGajiTukang(line)) return barang || line.toko.trim();
  const period = gajiPeriod(barang, line.dateIso);
  if (period) return `${GAJI_TUKANG} Periode ${period}`;
  return GAJI_TUKANG_PREFIX.test(barang) ? barang : `${GAJI_TUKANG} ${barang}`.trim();
}

/** Deskripsi ringkas (ringkasan & rekap): nama-nama barang di bon, atau Nama Barang. */
export function invoiceDescription(line: LineText): string {
  const items = rincianOf(line);
  return items.length ? items.map((i) => i.nama).join("; ") : singleDescription(line);
}

export interface InvoiceRow {
  deskripsi: string;
  qty: number;
  harga: number;
  jumlah: number;
}

/**
 * Baris tabel invoice: barang di bon dengan qty & harga asli (diskon, ongkir,
 * dan biaya lain tidak jadi baris), atau 1 baris Qty 1 senilai Nominal.
 */
export function invoiceRows(line: InvoiceJsLine): InvoiceRow[] {
  const items = rincianOf(line);
  if (!items.length) {
    return [{ deskripsi: singleDescription(line), qty: 1, harga: line.nominal, jumlah: line.nominal }];
  }
  return items.map((i) => ({ deskripsi: i.nama, qty: i.qty, harga: i.harga, jumlah: roundMoney(i.qty * i.harga) }));
}

/** Terbilang tanpa "Rupiah"; invoice Gaji Tukang diakhiri "Rupiah" seperti contohnya. */
export function invoiceTerbilang(line: InvoiceJsLine): string {
  const words = terbilangAngka(line.nominal);
  return isGajiTukang(line) ? `${words} Rupiah` : words;
}

/** "Nov 2026" */
export function periodLabel(period: InvoicePeriod): string {
  return `${MONTHS_SHORT[period.month - 1]} ${period.year}`;
}

/** "November 2026" */
export function periodLabelLong(period: InvoicePeriod): string {
  return `${MONTHS[period.month - 1]} ${period.year}`;
}

/** Koma pemisah ribuan, titik desimal (2 angka, hanya kalau ada sen): "Rp 101,724.84". */
export function formatRupiah(amount: number): string {
  const cents = Math.round(Math.abs(amount) * 100);
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const fraction = cents % 100 ? `.${pad2(cents % 100)}` : "";
  const sign = amount < 0 && cents > 0 ? "-" : "";
  return `Rp ${sign}${whole}${fraction}`;
}

/** "Mitra 10 (PT Catur ...)" -> "Mitra_10": tanpa bagian dalam kurung & tanda baca. */
function fileToko(toko: string): string {
  return toko
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, FILE_TOKO_MAX)
    .replace(/_+$/, "");
}

/** "001_Shopee_01_nov.pdf" (NNN_NamaToko_TanggalBulan), seperti file contoh. */
export function invoiceFileName(invoice: JsInvoice): string {
  const { month, day } = dateParts(invoice.dateIso);
  const parts = [
    String(invoice.seq).padStart(3, "0"),
    fileToko(invoice.toko),
    pad2(day),
    MONTHS_SHORT[month - 1].toLowerCase(),
  ];
  return `${parts.filter(Boolean).join("_")}.pdf`;
}

export interface OutputNames {
  zip: string;
  combined: string;
  ringkasan: string;
  rekap: string;
  folder: string;
}

export function outputNames(period: InvoicePeriod): OutputNames {
  const base = `Invoice JS - Shile Ballad ${periodLabel(period)}`;
  return {
    zip: `${base}.zip`,
    combined: `${base}.pdf`,
    ringkasan: `Ringkasan ${base}.pdf`,
    rekap: `Rekap Invoice JS ${periodLabelLong(period)}.xlsx`,
    folder: `${base} per invoice`,
  };
}

export function sumNominal(lines: readonly Pick<InvoiceJsLine, "nominal">[]): number {
  return roundMoney(lines.reduce((sum, l) => sum + l.nominal, 0));
}

export interface PaymentRecap {
  /** ejaan pertama yang ditemukan */
  pembayaran: string;
  count: number;
  total: number;
}

export const NO_PAYMENT_LABEL = "Tanpa keterangan";

/** Kunci metode pembayaran: "Kas Kecil" dan "Kas  kecil" dianggap sama. */
export function paymentKey(pembayaran: string): string {
  return pembayaran.toLowerCase().replace(/\s+/g, " ").trim();
}

export interface PaymentGroup<T> extends PaymentRecap {
  key: string;
  items: T[];
}

/** Kelompokkan per metode pembayaran, urut total terbesar. */
export function groupByPayment<T extends InvoiceJsLine>(lines: readonly T[]): PaymentGroup<T>[] {
  const groups = new Map<string, PaymentGroup<T>>();
  for (const line of lines) {
    const key = paymentKey(line.pembayaran);
    const group = groups.get(key) ?? {
      key,
      pembayaran: line.pembayaran.trim() || NO_PAYMENT_LABEL,
      count: 0,
      total: 0,
      items: [],
    };
    groups.set(key, {
      ...group,
      count: group.count + 1,
      total: roundMoney(group.total + line.nominal),
      items: [...group.items, line],
    });
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

/** Rekap per metode pembayaran, urut total terbesar. */
export function recapByPayment(lines: readonly InvoiceJsLine[]): PaymentRecap[] {
  return groupByPayment(lines).map(({ pembayaran, count, total }) => ({ pembayaran, count, total }));
}
