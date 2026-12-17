import { LemburEmployee, roundJam } from "./lembur";

/**
 * Koreksi jam lembur di tabel Rekap Lembur: pengganti angka yang dulu diketik
 * manual di sheet harian (kolom OT). Koreksi disimpan terpisah dari data mesin
 * (hoursKey -> jam) supaya selalu bisa dilihat dan dibatalkan.
 */

export const MAX_JAM_SEHARI = 24;

const JAM_FORMAT = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

/** 2.5 -> "2,5", 1039 -> "1.039" */
export function formatJam(jam: number): string {
  return JAM_FORMAT.format(jam);
}

/** Isian sel: "" / "0" -> 0, "2,5" / "2.5" / "2:30" -> 2,5; tidak valid -> null. */
export function parseJamInput(text: string): number | null {
  const value = text.trim();
  if (value === "") return 0;
  const time = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  const jam = time
    ? Number(time[1]) + Number(time[2]) / 60
    : /^\d+([.,]\d+)?$/.test(value)
    ? Number(value.replace(",", "."))
    : NaN;
  if (Number.isNaN(jam) || jam > MAX_JAM_SEHARI) return null;
  return roundJam(jam);
}

/** Koreksi baru untuk satu sel; nilai yang sama dengan data mesin menghapus koreksinya. */
export function setKoreksi(
  koreksi: ReadonlyMap<string, number>,
  mesin: ReadonlyMap<string, number>,
  key: string,
  jam: number
): Map<string, number> {
  const next = new Map(koreksi);
  if (jam === (mesin.get(key) ?? 0)) next.delete(key);
  else next.set(key, jam);
  return next;
}

/** Jam lembur yang dipakai rekap: data mesin, ditimpa koreksi (0 = tidak lembur). */
export function applyKoreksi(
  mesin: ReadonlyMap<string, number>,
  koreksi: ReadonlyMap<string, number>
): Map<string, number> {
  const hours = new Map(mesin);
  koreksi.forEach((jam, key) => (jam > 0 ? hours.set(key, jam) : hours.delete(key)));
  return hours;
}

export interface KoreksiEntry {
  key: string;
  nama: string;
  dateIso: string;
  /** jam dari data mesin (0 = kosong) */
  mesin: number;
  /** jam setelah dikoreksi */
  jam: number;
  /** masih sama dengan angka yang diambil otomatis dari MASTER LEMBUR */
  isFromMaster: boolean;
}

/** Daftar koreksi sesuai urutan karyawan di tabel, lalu tanggal. */
export function listKoreksi(
  koreksi: ReadonlyMap<string, number>,
  mesin: ReadonlyMap<string, number>,
  employees: readonly LemburEmployee[],
  fromMaster: ReadonlyMap<string, number> = new Map()
): KoreksiEntry[] {
  const position = new Map(employees.map((e, i) => [e.id, i]));
  const namaOf = new Map(employees.map((e) => [e.id, e.nama]));
  return [...koreksi]
    .map(([key, jam]) => {
      const [id, dateIso] = key.split("|");
      return { key, id, nama: namaOf.get(id) ?? id, dateIso, mesin: mesin.get(key) ?? 0, jam };
    })
    .sort((a, b) => (position.get(a.id) ?? Infinity) - (position.get(b.id) ?? Infinity) || a.dateIso.localeCompare(b.dateIso))
    .map(({ key, nama, dateIso, mesin: fromMesin, jam }) => ({
      key,
      nama,
      dateIso,
      mesin: fromMesin,
      jam,
      isFromMaster: fromMaster.get(key) === jam,
    }));
}
