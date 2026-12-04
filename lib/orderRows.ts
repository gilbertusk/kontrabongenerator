/**
 * Urutan invoice di kontrabon, dipakai bersama oleh preview web dan export
 * Excel supaya keduanya selalu sama. Aturannya dipilih per template
 * (`orderRuleOf` di `templates.ts`).
 *
 * "tanggal-po" (BAL):
 * 1. Invoice diurutkan dari tanggal paling lama ke paling baru (tanggal sama
 *    -> nomor invoice kecil dulu; tanggal tak terbaca ditaruh paling bawah).
 * 2. Invoice dengan No. PO yang sama dikumpulkan jadi satu blok, ditaruh di
 *    posisi invoice PO itu yang paling lama; di dalam blok tetap urut aturan 1.
 * 3. No. PO kosong tidak dianggap sama satu sama lain.
 *
 * "tanggal-flight" (JOLIE & JULIUS): murni tanggal lama ke baru; tanggal sama
 * -> Flight Number kecil dulu (dibaca sebagai angka: KLL10/1064 sebelum
 * KLL11/0164), Flight Number kosong di belakang, lalu nomor invoice. Tanpa
 * blok No. PO.
 */

export type OrderRule = "tanggal-po" | "tanggal-flight";

export interface OrderableRow {
  invoiceNo: string;
  dateValue: number;
  poCustomer: string;
  flightNumber: string;
}

/** Kunci pembanding No. PO: abaikan beda spasi & huruf besar/kecil. */
export function poKey(po: string): string {
  return (po || "").trim().replace(/\s+/g, " ").toUpperCase();
}

/** Tanggal lama dulu; tanggal tak terbaca di paling bawah. */
function compareDate(a: OrderableRow, b: OrderableRow): number {
  const aInvalid = isNaN(a.dateValue);
  const bInvalid = isNaN(b.dateValue);
  if (aInvalid !== bInvalid) return aInvalid ? 1 : -1;
  return aInvalid ? 0 : a.dateValue - b.dateValue;
}

function compareInvoiceNo(a: OrderableRow, b: OrderableRow): number {
  return a.invoiceNo.localeCompare(b.invoiceNo, undefined, { numeric: true });
}

/** Flight Number kecil dulu, angka dibandingkan sebagai angka; kosong di belakang. */
function compareFlightNumber(a: OrderableRow, b: OrderableRow): number {
  const fa = (a.flightNumber || "").trim();
  const fb = (b.flightNumber || "").trim();
  if (!fa || !fb) return Number(!fa) - Number(!fb);
  return fa.localeCompare(fb, undefined, { numeric: true, sensitivity: "base" });
}

export function orderRows<T extends OrderableRow>(
  rows: readonly T[],
  rule: OrderRule = "tanggal-po"
): T[] {
  if (rule === "tanggal-flight") {
    return [...rows].sort(
      (a, b) => compareDate(a, b) || compareFlightNumber(a, b) || compareInvoiceNo(a, b)
    );
  }
  const sorted = [...rows].sort((a, b) => compareDate(a, b) || compareInvoiceNo(a, b));
  return groupSamePo(sorted);
}

/** Invoice ber-No. PO sama ditarik ke posisi invoice PO itu yang pertama. */
function groupSamePo<T extends OrderableRow>(sorted: readonly T[]): T[] {
  const byPo = new Map<string, T[]>();
  for (const row of sorted) {
    const key = poKey(row.poCustomer);
    if (!key) continue;
    byPo.set(key, [...(byPo.get(key) ?? []), row]);
  }

  const emittedPo = new Set<string>();
  return sorted.flatMap((row) => {
    const key = poKey(row.poCustomer);
    if (!key) return [row];
    if (emittedPo.has(key)) return [];
    emittedPo.add(key);
    return byPo.get(key) ?? [row];
  });
}

/**
 * No. PO yang dipakai lebih dari satu invoice, dipetakan ke nomor grup
 * (0, 1, 2, ...) sesuai urutan kemunculannya. Dipakai untuk menyorot baris.
 */
export function duplicatePoGroups(rows: readonly OrderableRow[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = poKey(row.poCustomer);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const groups = new Map<string, number>();
  for (const row of rows) {
    const key = poKey(row.poCustomer);
    if ((counts.get(key) ?? 0) > 1 && !groups.has(key)) {
      groups.set(key, groups.size);
    }
  }
  return groups;
}

/* ---------- urutan manual ---------- */

/** Nomor urut yang diketik user, per id baris; string kosong = tidak ikut. */
export type ManualNumbers = Readonly<Record<string, string>>;

/** "3" -> 3; kosong, 0, negatif, atau bukan bilangan bulat -> null. */
export function parseManualNo(value: string | undefined): number | null {
  const text = (value ?? "").trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n > 0 ? n : null;
}

/** Nomori baris 1, 2, 3, ... sesuai urutan yang diberikan. */
export function numberRows(rows: readonly { id: string }[]): ManualNumbers {
  return Object.fromEntries(rows.map((r, i) => [r.id, String(i + 1)]));
}

/**
 * Baris yang punya nomor urut valid, diurutkan menurut nomor itu. Nomor tidak
 * harus rapat (1, 2, 5 tetap jalan); di Excel tetap dinomori ulang 1..n.
 */
export function orderManually<T extends { id: string }>(
  rows: readonly T[],
  numbers: ManualNumbers
): T[] {
  return rows
    .map((row, index) => ({ row, index, no: parseManualNo(numbers[row.id]) }))
    .filter((x): x is { row: T; index: number; no: number } => x.no !== null)
    .sort((a, b) => a.no - b.no || a.index - b.index)
    .map((x) => x.row);
}

/** Nomor urut yang dipakai lebih dari satu baris (di antara `ids`). */
export function duplicateManualNumbers(
  ids: readonly string[],
  numbers: ManualNumbers
): Set<number> {
  const seen = new Set<number>();
  const dup = new Set<number>();
  for (const id of ids) {
    const n = parseManualNo(numbers[id]);
    if (n === null) continue;
    if (seen.has(n)) dup.add(n);
    seen.add(n);
  }
  return dup;
}

/* ---------- seret-lepas baris ---------- */

export type DropPosition = "before" | "after";

/** Tempat baris dilepas: sebelum/sesudah baris `id`. */
export interface DropTarget {
  id: string;
  position: DropPosition;
}

/** `id` dipindah ke sebelum/sesudah `targetId`; id tak dikenal = tidak berubah. */
export function moveId(
  ids: readonly string[],
  id: string,
  targetId: string,
  position: DropPosition
): string[] {
  if (id === targetId || !ids.includes(id) || !ids.includes(targetId)) {
    return [...ids];
  }
  const rest = ids.filter((x) => x !== id);
  const at = rest.indexOf(targetId) + (position === "after" ? 1 : 0);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

/**
 * `rows` disusun menurut `ids`. Baris yang tidak ada di `ids` (mis. dari file
 * yang baru diupload) ditaruh di belakang dengan urutan asalnya; null = asal.
 */
export function applyOrder<T extends { id: string }>(
  rows: readonly T[],
  ids: readonly string[] | null
): T[] {
  if (!ids) return [...rows];
  const rank = new Map(ids.map((id, i) => [id, i] as const));
  return rows
    .map((row, index) => ({ row, rank: rank.get(row.id) ?? ids.length + index }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.row);
}

/**
 * Urutan tampilan yang slot baris ter-export-nya diisi ulang sesuai urutan
 * export; baris lain tetap di tempatnya. Dipakai sebelum seret-lepas supaya
 * nomor urut yang sudah diketik user tidak teracak.
 */
export function alignToExportOrder(
  displayIds: readonly string[],
  exportIds: readonly string[]
): string[] {
  const shown = new Set(displayIds);
  const queue = exportIds.filter((id) => shown.has(id));
  const exported = new Set(queue);
  let next = 0;
  return displayIds.map((id) => (exported.has(id) ? queue[next++] : id));
}

export interface DragReorder {
  /** urutan tampilan baru (semua baris) */
  order: string[];
  /** nomor urut manual 1..n untuk baris yang di-export, sesuai posisi barunya */
  numbers: ManualNumbers;
}

/**
 * Hasil seret-lepas `id` ke `target`. Baris yang tidak di-export ikut pindah
 * tapi tetap tanpa nomor. null = tidak ada yang pindah.
 */
export function reorderByDrag(
  displayIds: readonly string[],
  exportIds: readonly string[],
  id: string,
  target: DropTarget
): DragReorder | null {
  const aligned = alignToExportOrder(displayIds, exportIds);
  const order = moveId(aligned, id, target.id, target.position);
  if (order.every((x, i) => x === aligned[i])) return null;

  const exported = new Set(exportIds);
  const numbers = numberRows(order.filter((x) => exported.has(x)).map((x) => ({ id: x })));
  return { order, numbers };
}
