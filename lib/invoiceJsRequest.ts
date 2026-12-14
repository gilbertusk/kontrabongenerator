import type { InvoiceJsRequest } from "./buildInvoiceJs";
import type { InvoiceJsLine } from "./invoiceJs";
import { isValidIsoDate } from "./internalUse";
import { MAX_RINCIAN_ITEMS, isValidQtyHarga, type RincianItem } from "./rincianBon";

/**
 * Validasi body POST /api/invoice-js. Browser mengirim transaksi yang
 * dicentang (sudah dibaca dari Excel); nomor invoice dibuat di server.
 */

/** Pengaman ukuran file hasil (batas respons Vercel 4,5 MB). */
export const MAX_INVOICES = 400;
export const MAX_SEQ = 99_999;
const MAX_NOMINAL = 999_999_999_999;
/** baris terakhir lembar Excel */
const MAX_EXCEL_ROW = 1_048_576;
const TEXT_LIMITS = { toko: 150, barang: 400, pembayaran: 150 } as const;
const TEXT_LABELS = { toko: "Nama Toko", barang: "Nama Barang", pembayaran: "Pembayaran" } as const;
const MAX_ITEM_NAME = 300;
const MAX_QTY = 1_000_000;

export type InvoiceJsValidation = { ok: true; value: InvoiceJsRequest } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIntIn(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}

const isNumberIn = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

/** Rincian bon (opsional); null = tidak valid. */
function validateItems(raw: unknown): RincianItem[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_RINCIAN_ITEMS) return null;
  const items: RincianItem[] = [];
  for (const item of raw) {
    if (!isRecord(item)) return null;
    const nama = typeof item.nama === "string" ? item.nama.trim() : "";
    const { qty, harga } = item;
    if (!nama || nama.length > MAX_ITEM_NAME) return null;
    if (!isNumberIn(qty, 0, MAX_QTY) || !isNumberIn(harga, 0, MAX_NOMINAL)) return null;
    const rounded = { nama, qty: Math.round(qty * 100) / 100, harga: Math.round(harga * 100) / 100 };
    if (!isValidQtyHarga(rounded.qty, rounded.harga)) return null;
    items.push(rounded);
  }
  return items;
}

/** Satu transaksi; string = pesan error. */
function validateLine(raw: unknown, rowNo: number): InvoiceJsLine | string {
  const label = `Baris ${rowNo}`;
  if (!isRecord(raw)) return `${label}: data tidak valid.`;

  const texts = { toko: "", barang: "", pembayaran: "" };
  for (const field of Object.keys(TEXT_LIMITS) as (keyof typeof TEXT_LIMITS)[]) {
    const value = typeof raw[field] === "string" ? (raw[field] as string).trim() : "";
    if (value.length > TEXT_LIMITS[field]) {
      return `${label}: ${TEXT_LABELS[field]} maks. ${TEXT_LIMITS[field]} karakter.`;
    }
    texts[field] = value;
  }
  if (!texts.toko && !texts.barang) return `${label}: Nama Toko dan Nama Barang kosong.`;

  const dateIso = typeof raw.dateIso === "string" ? raw.dateIso : "";
  if (!isValidIsoDate(dateIso)) return `${label}: tanggal tidak valid.`;

  const { nominal } = raw;
  if (typeof nominal !== "number" || !Number.isFinite(nominal) || nominal <= 0 || nominal > MAX_NOMINAL) {
    return `${label} (${texts.toko || texts.barang}): nominal harus angka lebih dari 0.`;
  }
  const { excelRow } = raw;
  if (excelRow !== undefined && !isIntIn(excelRow, 1, MAX_EXCEL_ROW)) {
    return `${label}: nomor baris Excel tidak valid.`;
  }
  const items = raw.items === undefined ? [] : validateItems(raw.items);
  if (!items) return `${label}: rincian barang tidak valid.`;
  return {
    dateIso,
    ...texts,
    nominal: Math.round(nominal * 100) / 100,
    ...(excelRow !== undefined && { excelRow }),
    ...(items.length > 0 && { items }),
  };
}

export function validateInvoiceJsRequest(body: unknown): InvoiceJsValidation {
  if (!isRecord(body)) return { ok: false, error: "Body permintaan tidak valid." };

  const { year, month, startSeq, rows } = body;
  if (!isIntIn(year, 2000, 2100) || !isIntIn(month, 1, 12)) {
    return { ok: false, error: "Bulan/tahun sheet tidak valid." };
  }
  if (!isIntIn(startSeq, 1, MAX_SEQ)) {
    return { ok: false, error: `Nomor awal harus bilangan bulat 1-${MAX_SEQ}.` };
  }
  if (!Array.isArray(rows) || rows.length === 0) return { ok: false, error: "Pilih minimal 1 transaksi." };
  if (rows.length > MAX_INVOICES) {
    return {
      ok: false,
      error: `Terlalu banyak invoice (${rows.length}); maksimal ${MAX_INVOICES} sekali generate.`,
    };
  }

  const lines: InvoiceJsLine[] = [];
  for (const [i, raw] of rows.entries()) {
    const line = validateLine(raw, i + 1);
    if (typeof line === "string") return { ok: false, error: line };
    lines.push(line);
  }
  return { ok: true, value: { period: { year, month }, startSeq, lines } };
}
