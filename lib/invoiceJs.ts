/**
 * Aturan invoice JS -> SHILE BALLAD (menu Invoice JS):
 * 1 baris transaksi di sheet bulanan = 1 invoice, nomor INV/JS/MM/YYYY/NNN
 * berurutan mengikuti urutan baris, Qty 1, Harga Satuan = Jumlah = Nominal.
 */

export const ISSUER = "JS";
export const CUSTOMER = "SHILE BALLAD";
export const CUSTOMER_SIGN = "SHILE";

/** Satu transaksi yang ditagihkan (dikirim browser ke server). */
export interface InvoiceJsLine {
  /** YYYY-MM-DD */
  dateIso: string;
  toko: string;
  barang: string;
  /** Rupiah, maksimal 2 desimal */
  nominal: number;
  pembayaran: string;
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

function safeFilePart(text: string, max: number): string {
  return text
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** "INV-JS-11-2026-001 Shopee 01 Nov.pdf" */
export function invoiceFileName(invoice: JsInvoice): string {
  const { month, day } = dateParts(invoice.dateIso);
  const parts = [
    invoice.number.replace(/\//g, "-"),
    safeFilePart(invoice.toko, FILE_TOKO_MAX),
    `${pad2(day)} ${MONTHS_SHORT[month - 1]}`,
  ];
  return `${parts.filter(Boolean).join(" ")}.pdf`;
}

export interface OutputNames {
  zip: string;
  combined: string;
  ringkasan: string;
  folder: string;
}

export function outputNames(period: InvoicePeriod): OutputNames {
  const base = `Invoice JS - Shile Ballad ${periodLabel(period)}`;
  return {
    zip: `${base}.zip`,
    combined: `${base}.pdf`,
    ringkasan: `Ringkasan ${base}.pdf`,
    folder: `${base} per invoice`,
  };
}

const roundMoney = (n: number) => Math.round(n * 100) / 100;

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
