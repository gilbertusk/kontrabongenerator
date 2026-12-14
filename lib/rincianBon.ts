/**
 * Kolom "Rincian" di Excel rekap pengeluaran: barang-barang di bon, ditulis
 * "Nama barang (qty x harga)" dan dipisah titik koma atau baris baru, contoh
 * "Flinkote Shell No. 3 (galon) (2 x 200.000); Ongkir (1 x 50.000)".
 * Angka boleh memakai titik atau koma sebagai pemisah ribuan.
 */

export interface RincianItem {
  nama: string;
  qty: number;
  /** harga satuan asli di bon, Rupiah */
  harga: number;
}

export const MAX_RINCIAN_ITEMS = 40;
/** batas qty x harga satu barang (sama dengan batas nominal invoice) */
export const MAX_RINCIAN_JUMLAH = 999_999_999_999;
/** qty terkecil setelah dibulatkan 2 desimal */
export const MIN_RINCIAN_QTY = 0.01;

/** Qty & harga yang sudah dibulatkan masih masuk akal untuk dicetak. */
export function isValidQtyHarga(qty: number, harga: number): boolean {
  return qty >= MIN_RINCIAN_QTY && harga >= 0 && qty * harga <= MAX_RINCIAN_JUMLAH;
}

export type RincianParse = { ok: true; items: RincianItem[] } | { ok: false; error: string };

const ENTRY_RE = /^(.*\S)\s*\(\s*([\d.,]+)\s*[x×*]\s*((?:rp\.?\s*)?[\d.,]+)\s*\)$/i;

const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

/** "1.028.000" / "1,028" -> grup ribuan yang benar (1-3 angka, lalu tepat 3 angka). */
function isThousandsGrouped(text: string, separator: string): boolean {
  const [head, ...groups] = text.split(separator);
  return head.length >= 1 && head.length <= 3 && groups.every((g) => g.length === 3);
}

/**
 * Angka dari teks bon: "45,100", "45.100", "8,477.07", "8.477,07", "147.7",
 * "Rp 200.000". Satu pemisah yang diikuti tepat 3 angka dianggap ribuan.
 */
export function parseAngka(text: string): number | null {
  const raw = text.replace(/rp\.?/gi, "").replace(/\s+/g, "");
  if (!/^\d[\d.,]*$/.test(raw) || /[.,]$/.test(raw)) return null;

  const lastDot = raw.lastIndexOf(".");
  const lastComma = raw.lastIndexOf(",");
  let normalized = raw;
  if (lastDot !== -1 && lastComma !== -1) {
    const decimal = lastDot > lastComma ? "." : ",";
    const thousands = decimal === "." ? "," : ".";
    const [whole, fraction, ...rest] = raw.split(decimal);
    if (rest.length || !isThousandsGrouped(whole, thousands)) return null;
    normalized = `${whole.split(thousands).join("")}.${fraction}`;
  } else if (lastDot !== -1 || lastComma !== -1) {
    const separator = lastDot !== -1 ? "." : ",";
    const parts = raw.split(separator);
    // "0.500" bukan grup ribuan: angka ribuan tidak diawali 0
    const isThousands = (parts.length > 2 || parts[1].length === 3) && !parts[0].startsWith("0");
    if (isThousands && !isThousandsGrouped(raw, separator)) return null;
    normalized = parts.join(isThousands ? "" : ".");
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Isi satu sel Rincian; sel kosong = tanpa rincian. */
export function parseRincian(text: string): RincianParse {
  const entries = text
    .split(/[;\r\n]+/)
    .map((entry) => entry.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (entries.length > MAX_RINCIAN_ITEMS) {
    return { ok: false, error: `maksimal ${MAX_RINCIAN_ITEMS} barang (ada ${entries.length}).` };
  }

  const items: RincianItem[] = [];
  for (const entry of entries) {
    const match = ENTRY_RE.exec(entry);
    const qty = match ? parseAngka(match[2]) : null;
    const harga = match ? parseAngka(match[3]) : null;
    if (!match || qty === null || harga === null) {
      return { ok: false, error: `"${entry}" tidak sesuai format "Nama barang (qty x harga)".` };
    }
    const item = { nama: match[1].trim(), qty: round(qty, 2), harga: round(harga, 2) };
    if (!isValidQtyHarga(item.qty, item.harga)) {
      return { ok: false, error: `"${entry}": qty minimal 0.01 dan qty x harga tidak boleh terlalu besar.` };
    }
    items.push(item);
  }
  return { ok: true, items };
}

/** Koma pemisah ribuan, titik desimal (hanya kalau ada): "8,477.07", "147.7". */
export function formatAngka(value: number): string {
  const [whole, fraction] = String(round(Math.abs(value), 2)).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${value < 0 ? "-" : ""}${grouped}${fraction ? `.${fraction}` : ""}`;
}

/** Kebalikan parseRincian: "Nama (2 x 200,000); ...". */
export function formatRincian(items: readonly RincianItem[]): string {
  return items.map((i) => `${i.nama} (${formatAngka(i.qty)} x ${formatAngka(i.harga)})`).join("; ");
}
