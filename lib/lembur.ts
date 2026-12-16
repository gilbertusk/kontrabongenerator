/**
 * Aturan menu Rekap Lembur: jam lembur per karyawan per tanggal dibagi ke
 * Rekap Lembur Normal dan Rekap Lembur 4 Jam.
 *
 * Hari kerja: 1-3 jam -> Normal; 4 jam -> 4 Jam; 5-7 jam -> 4 jam ke 4 Jam,
 * sisanya ke Normal; 8 jam ke atas -> semuanya ke 4 Jam.
 * Hari libur (Minggu + tanggal merah yang dicentang): semuanya ke Normal.
 * Sama dengan rumus di spreadsheet REKAP LEMBUR NORMAL / REKAP LEMBUR 4 JAM.
 */

export const EMPAT_JAM = 4;
/** mulai jam ini, lembur hari kerja masuk penuh ke Rekap 4 Jam */
export const PENUH_KE_EMPAT_JAM = 8;

const BULAN_SINGKAT = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAY_MS = 86_400_000;

export interface LemburEmployee {
  /** No. ID mesin absen (kolom "Nik" di rekap) */
  id: string;
  nama: string;
  dept: string;
}

export interface LemburSplit {
  normal: number;
  empatJam: number;
}

/** Bagian jam lembur satu hari yang masuk ke Rekap Normal dan Rekap 4 Jam. */
export function splitLembur(hours: number, isLibur: boolean): LemburSplit {
  if (hours <= 0) return { normal: 0, empatJam: 0 };
  if (isLibur || hours < EMPAT_JAM) return { normal: hours, empatJam: 0 };
  if (hours >= PENUH_KE_EMPAT_JAM) return { normal: 0, empatJam: hours };
  return { normal: roundJam(hours - EMPAT_JAM), empatJam: EMPAT_JAM };
}

/** Membuang sisa pecahan floating point (0.1 + 0.2), jam disimpan 2 desimal. */
export function roundJam(n: number): number {
  return Math.round(n * 100) / 100;
}

export function sumJam(values: readonly number[]): number {
  return roundJam(values.reduce((total, v) => total + v, 0));
}

/** Kunci jam lembur satu karyawan di satu tanggal. */
export function hoursKey(id: string, dateIso: string): string {
  return `${id}|${dateIso}`;
}

function toUtc(dateIso: string): Date {
  const [y, m, d] = dateIso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Semua tanggal dari awal sampai akhir (inklusif), format YYYY-MM-DD. */
export function dateRange(startIso: string, endIso: string): string[] {
  const dates: string[] = [];
  for (let t = toUtc(startIso).getTime(); t <= toUtc(endIso).getTime(); t += DAY_MS) {
    dates.push(toIso(new Date(t)));
  }
  return dates;
}

export function isSunday(dateIso: string): boolean {
  return toUtc(dateIso).getUTCDay() === 0;
}

/** Hari libur bawaan: semua hari Minggu di periode. */
export function defaultLiburDates(dates: readonly string[]): string[] {
  return dates.filter(isSunday);
}

/** "2026-11-02" -> 2 (judul kolom tanggal di rekap). */
export function dayOfMonth(dateIso: string): number {
  return Number(dateIso.slice(8, 10));
}

const HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** "2026-11-02" -> "Sen" */
export function dayName(dateIso: string): string {
  return HARI[toUtc(dateIso).getUTCDay()];
}

/** "2026-11-02" -> "2 Nov" */
export function shortDate(dateIso: string): string {
  return `${dayOfMonth(dateIso)} ${BULAN_SINGKAT[Number(dateIso.slice(5, 7)) - 1]}`;
}

/** ["2026-10-24", ..., "2026-11-23"] -> "24 Okt - 23 Nov 2026" */
export function periodLabel(dates: readonly string[]): string {
  if (dates.length === 0) return "";
  const first = dates[0];
  const last = dates[dates.length - 1];
  const [y1, y2] = [first.slice(0, 4), last.slice(0, 4)];
  return y1 === y2
    ? `${shortDate(first)} - ${shortDate(last)} ${y2}`
    : `${shortDate(first)} ${y1} - ${shortDate(last)} ${y2}`;
}

export interface RekapLemburInput {
  employees: readonly LemburEmployee[];
  /** semua tanggal periode, urut */
  dates: readonly string[];
  liburDates: ReadonlySet<string>;
  /** hoursKey -> jam lembur (sudah termasuk koreksi) */
  hours: ReadonlyMap<string, number>;
}

export interface RekapLemburRow {
  employee: LemburEmployee;
  /** jam lembur per tanggal hari kerja (MASTER LEMBUR) */
  kerja: number[];
  /** jam lembur per tanggal hari libur (MASTER & REKAP NORMAL) */
  libur: number[];
  /** bagian Rekap Normal per tanggal hari kerja */
  normal: number[];
  /** bagian Rekap 4 Jam per tanggal hari kerja */
  empatJam: number[];
}

export interface RekapLembur {
  kerjaDates: string[];
  liburDates: string[];
  rows: RekapLemburRow[];
}

export function rekapLembur({ employees, dates, liburDates, hours }: RekapLemburInput): RekapLembur {
  const kerjaDates = dates.filter((d) => !liburDates.has(d));
  const libur = dates.filter((d) => liburDates.has(d));
  const rows = employees.map((employee) => {
    const jam = (d: string) => hours.get(hoursKey(employee.id, d)) ?? 0;
    const kerja = kerjaDates.map(jam);
    const splits = kerja.map((h) => splitLembur(h, false));
    return {
      employee,
      kerja,
      libur: libur.map(jam),
      normal: splits.map((s) => s.normal),
      empatJam: splits.map((s) => s.empatJam),
    };
  });
  return { kerjaDates, liburDates: libur, rows };
}

export interface RekapLemburTotals {
  /** total jam lembur hari kerja (MASTER) */
  kerja: number;
  /** total jam lembur hari libur (MASTER = REKAP NORMAL) */
  libur: number;
  /** bagian hari kerja di REKAP NORMAL */
  normalKerja: number;
  /** total REKAP 4 JAM */
  empatJam: number;
}

export function rekapTotals({ rows }: RekapLembur): RekapLemburTotals {
  const total = (pick: (r: RekapLemburRow) => number[]) => sumJam(rows.flatMap(pick));
  return {
    kerja: total((r) => r.kerja),
    libur: total((r) => r.libur),
    normalKerja: total((r) => r.normal),
    empatJam: total((r) => r.empatJam),
  };
}
