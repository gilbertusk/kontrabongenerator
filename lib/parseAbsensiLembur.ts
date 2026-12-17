import * as XLSX from "xlsx";
import { LemburEmployee, dateRange, dayOfMonth, hoursKey, roundJam, shortDate } from "./lembur";
import { MAX_JAM_SEHARI } from "./lemburKoreksi";

/**
 * Baca spreadsheet absensi (sheet "Database" = data mesin absen, satu baris
 * per karyawan per hari) untuk menu Rekap Lembur.
 *
 * Kolom dicari dari nama header: No. ID, Nama, Lembur, Departemen, dan
 * Periode (YYMMDD) atau Tanggal. Kalau ada sheet "Index Data" (NO. MESIN,
 * NAMA, DIVISI), Nama & Dept. diambil dari sana, sama seperti MASTER LEMBUR.
 * Kalau ada sheet MASTER LEMBUR, angka jamnya yang beda dari data mesin
 * (koreksi manual di sheet harian) dikembalikan sebagai koreksi awal.
 * Semua dibaca di browser; tidak ada data karyawan yang dikirim ke server.
 */

/** Batas panjang periode supaya tabel tetap terbaca (satu periode 24-23 = 28-31 hari). */
export const MAX_PERIOD_DAYS = 45;
const HEADER_SCAN_ROWS = 10;
const MAX_ROWS_LISTED = 10;
const EXCEL_EPOCH = Date.UTC(1899, 11, 30);
const DAY_MS = 86_400_000;

export interface AbsensiLembur {
  sheetName: string;
  /** urut Dept., lalu nama */
  employees: LemburEmployee[];
  /** semua tanggal dari data paling awal sampai paling akhir */
  dates: string[];
  /** hoursKey -> jam lembur dari data mesin (hanya yang > 0) */
  hours: Map<string, number>;
  /**
   * hoursKey -> jam di MASTER LEMBUR yang beda dari data mesin (biasanya
   * koreksi manual di sheet harian); dipakai sebagai koreksi awal di tabel
   */
  masterKoreksi: Map<string, number>;
  warnings: string[];
}

/** Kesalahan yang pesannya bisa langsung ditampilkan ke user. */
export class AbsensiError extends Error {}

type Row = unknown[];
type Columns = Map<string, number>;

/** "No. ID" -> "no id", "NO. MESIN" -> "no mesin" */
function normHeader(cell: unknown): string {
  return String(cell ?? "").toLowerCase().replace(/[.\s]+/g, " ").trim();
}

function text(cell: unknown): string {
  return String(cell ?? "").replace(/\s+/g, " ").trim();
}

/** Baris header (di 10 baris pertama) yang memuat semua kolom wajib. */
function findHeader(rows: readonly Row[], required: readonly string[], oneOf: readonly string[] = []) {
  for (let index = 0; index < Math.min(rows.length, HEADER_SCAN_ROWS); index++) {
    const columns: Columns = new Map();
    rows[index].forEach((cell, c) => {
      const name = normHeader(cell);
      if (name && !columns.has(name)) columns.set(name, c);
    });
    const hasAll = required.every((h) => columns.has(h));
    if (hasAll && (oneOf.length === 0 || oneOf.some((h) => columns.has(h)))) return { index, columns };
  }
  return null;
}

function sheetRows(ws: XLSX.WorkSheet): Row[] {
  return XLSX.utils.sheet_to_json<Row>(ws, { header: 1, raw: true, defval: null, blankrows: true });
}

/** 261024 -> "2026-10-24" */
function periodeToIso(cell: unknown): string | null {
  const match = /^(\d{2})(\d{2})(\d{2})$/.exec(text(cell));
  if (!match) return null;
  const [yyyy, mm, dd] = [2000 + Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(yyyy, mm - 1, dd));
  // tanggal yang tidak ada (mis. 31 Feb) bergeser ke bulan berikutnya: tolak
  if (date.getUTCMonth() !== mm - 1 || date.getUTCDate() !== dd) return null;
  return date.toISOString().slice(0, 10);
}

/** Nomor seri tanggal Excel / Date -> "YYYY-MM-DD" */
function tanggalToIso(cell: unknown): string | null {
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  if (typeof cell !== "number" || cell < 20_000 || cell > 80_000) return null;
  return new Date(EXCEL_EPOCH + Math.floor(cell) * DAY_MS).toISOString().slice(0, 10);
}

const TIME_TEXT = /^\d+:\d{2}(:\d{2})?$/;

/**
 * Sel Lembur berformat jam Excel (h:mm, [h]:mm) menyimpan pecahan hari
 * (2:30 = 0,104); ubah jadi jam supaya tidak terbaca 0,1 jam.
 */
function lemburValue(ws: XLSX.WorkSheet, address: string, raw: unknown): unknown {
  const cell = ws[address] as XLSX.CellObject | undefined;
  if (typeof cell?.v === "number" && typeof cell.w === "string" && TIME_TEXT.test(cell.w.trim())) return cell.v * 24;
  return raw;
}

/** Isi kolom Lembur -> jam; null = kosong, NaN = tidak terbaca. */
export function parseJam(cell: unknown): number | null {
  if (typeof cell === "number") return cell > 0 ? roundJam(cell) : cell === 0 ? null : NaN;
  const value = text(cell);
  if (value === "" || value === "-") return null;
  const time = /^(\d{1,2}):([0-5]\d)$/.exec(value);
  if (time) return roundJam(Number(time[1]) + Number(time[2]) / 60) || null;
  if (/^\d+([.,]\d+)?$/.test(value)) return roundJam(Number(value.replace(",", "."))) || null;
  return NaN;
}

function rowList(excelRows: readonly number[]): string {
  const more = excelRows.length > MAX_ROWS_LISTED ? ", dst." : "";
  return excelRows.slice(0, MAX_ROWS_LISTED).join(", ") + more;
}

interface IndexEntry {
  nama: string;
  dept: string;
}

const ABSENSI_HEADER = { required: ["no id", "nama", "lembur"], oneOf: ["periode", "tanggal"] };
const INDEX_HEADER = { required: ["no mesin", "nama", "divisi"], oneOf: [] };
const MASTER_HEADER = { required: ["nik", "nama"], oneOf: [] };
type HeaderSpec = typeof ABSENSI_HEADER | typeof INDEX_HEADER;

const isDatabaseName = (name: string) => name.trim().toLowerCase() === "database";
const isMasterName = (name: string) => /^master\s*lembur$/i.test(name.trim());

interface LocatedSheets {
  absensi: string;
  index: string | null;
  master: string | null;
}

/**
 * Cari sheet absensi ("Database" dulu) dan Index Data dari 10 baris pertama
 * tiap sheet saja; file absensi bisa berisi puluhan sheet harian yang besar.
 */
function locateSheets(buffer: ArrayBuffer | Uint8Array): LocatedSheets {
  const preview = XLSX.read(buffer, { type: "array", sheetRows: HEADER_SCAN_ROWS });
  const matches = (name: string, spec: HeaderSpec) =>
    findHeader(sheetRows(preview.Sheets[name]), spec.required, spec.oneOf) !== null;
  const byDatabaseFirst = [...preview.SheetNames].sort((a, b) => Number(isDatabaseName(b)) - Number(isDatabaseName(a)));
  const absensi = byDatabaseFirst.find((name) => matches(name, ABSENSI_HEADER));
  if (!absensi) {
    throw new AbsensiError(
      'Tidak ada sheet absensi. Butuh sheet (mis. "Database") dengan kolom No. ID, Nama, Lembur, dan Periode atau Tanggal.'
    );
  }
  return {
    absensi,
    index: preview.SheetNames.find((name) => matches(name, INDEX_HEADER)) ?? null,
    master: preview.SheetNames.find((name) => isMasterName(name) && matches(name, MASTER_HEADER)) ?? null,
  };
}

/** Daftar karyawan MASTER LEMBUR (Nik, Nama, Dept.) sesuai urutan di sheet. */
function readMasterList(ws: XLSX.WorkSheet | undefined): LemburEmployee[] {
  if (!ws) return [];
  const rows = sheetRows(ws);
  const header = findHeader(rows, MASTER_HEADER.required);
  if (!header) return [];
  const col = (key: string) => header.columns.get(key);
  const list = new Map<string, LemburEmployee>();
  for (const row of rows.slice(header.index + 1)) {
    const id = text(row[col("nik") as number]);
    const nama = text(row[col("nama") as number]);
    const dept = col("dept") === undefined ? "" : text(row[col("dept") as number]);
    // "#N/A" dari rumus XLOOKUP yang gagal dianggap kosong
    if (id && nama && !list.has(id)) list.set(id, { id, nama, dept: dept.startsWith("#") ? "" : dept });
  }
  return [...list.values()];
}

/**
 * Kolom tanggal di header MASTER LEMBUR: angka hari (24, 26, ...) atau tanggal
 * Excel. Angka hari yang muncul dua kali di periode (> 31 hari) tidak bisa
 * dipastikan tanggalnya, jadi dilewati dan dikembalikan di `ambiguousDays`.
 */
function masterDateColumns(header: Row, dates: readonly string[]) {
  const byDay = new Map<number, string[]>();
  for (const d of dates) byDay.set(dayOfMonth(d), [...(byDay.get(dayOfMonth(d)) ?? []), d]);
  const columns = new Map<number, string>();
  const ambiguousDays = new Set<number>();
  header.forEach((cell, c) => {
    const exact = tanggalToIso(cell);
    if (exact) {
      if (dates.includes(exact)) columns.set(c, exact);
      return;
    }
    if (typeof cell !== "number" || !Number.isInteger(cell)) return;
    const sameDay = byDay.get(cell) ?? [];
    if (sameDay.length === 1) columns.set(c, sameDay[0]);
    else if (sameDay.length > 1) ambiguousDays.add(cell);
  });
  return { columns, ambiguousDays: [...ambiguousDays] };
}

/** Jam di satu sel MASTER LEMBUR; null = tidak bisa dipakai (error, rumus tanpa nilai, teks). */
function masterJam(ws: XLSX.WorkSheet, address: string): number | null {
  const cell = ws[address] as XLSX.CellObject | undefined;
  if (!cell) return 0;
  if (cell.t === "e") return null;
  if (cell.v === undefined || cell.v === null) return cell.f ? null : 0;
  const jam = parseJam(lemburValue(ws, address, cell.v));
  return Number.isNaN(jam) ? null : jam ?? 0;
}

interface MasterHours {
  /** Nik -> (tanggal -> jam) */
  byId: Map<string, Map<string, number>>;
  /** angka hari yang muncul dua kali di periode; kolomnya tidak dibaca */
  ambiguousDays: number[];
  /** header ada, tapi tidak satu pun kolom tanggal cocok dengan periode */
  hasNoDateColumns: boolean;
  /** hoursKey yang isinya lebih dari 24 jam (salah ketik); tidak dipakai */
  tooLong: string[];
}

/** MASTER LEMBUR: jam per Nik per tanggal untuk tanggal di periode absensi. */
function readMasterHours(ws: XLSX.WorkSheet | undefined, dates: readonly string[]): MasterHours {
  const result: MasterHours = { byId: new Map(), ambiguousDays: [], hasNoDateColumns: false, tooLong: [] };
  const rows = ws ? sheetRows(ws) : [];
  const header = findHeader(rows, MASTER_HEADER.required);
  if (!ws || !header) return result;
  const { columns, ambiguousDays } = masterDateColumns(rows[header.index], dates);
  result.ambiguousDays = ambiguousDays;
  result.hasNoDateColumns = columns.size === 0 && ambiguousDays.length === 0;
  const { s: start } = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
  rows.slice(header.index + 1).forEach((row, i) => {
    const id = text(row[header.columns.get("nik") as number]);
    if (!id || result.byId.has(id)) return;
    const byDate = new Map<string, number>();
    columns.forEach((dateIso, c) => {
      const jam = masterJam(ws, XLSX.utils.encode_cell({ r: start.r + header.index + 1 + i, c: start.c + c }));
      if (jam !== null && jam > MAX_JAM_SEHARI) result.tooLong.push(hoursKey(id, dateIso));
      else if (jam !== null) byDate.set(dateIso, jam);
    });
    result.byId.set(id, byDate);
  });
  return result;
}

/**
 * Angka MASTER LEMBUR yang beda dari data mesin. Baris MASTER yang kosong
 * semua padahal mesin mencatat lembur (mis. pencarian nama di sheet gagal)
 * tidak dipakai; Nik-nya dikembalikan di `ignored`.
 */
function masterCorrections(master: ReadonlyMap<string, ReadonlyMap<string, number>>, mesin: ReadonlyMap<string, number>) {
  const koreksi = new Map<string, number>();
  const ignored: string[] = [];
  master.forEach((byDate, id) => {
    const mesinJam = (dateIso: string) => mesin.get(hoursKey(id, dateIso)) ?? 0;
    const isEmpty = [...byDate.values()].every((jam) => jam === 0);
    if (isEmpty && [...byDate.keys()].some((d) => mesinJam(d) > 0)) {
      ignored.push(id);
      return;
    }
    byDate.forEach((jam, dateIso) => {
      if (jam !== mesinJam(dateIso)) koreksi.set(hoursKey(id, dateIso), jam);
    });
  });
  return { koreksi, ignored };
}

/** Sheet "Index Data": NO. MESIN -> nama & divisi. */
function readIndexData(ws: XLSX.WorkSheet | undefined): Map<string, IndexEntry> {
  const index = new Map<string, IndexEntry>();
  if (!ws) return index;
  const rows = sheetRows(ws);
  const header = findHeader(rows, INDEX_HEADER.required);
  if (!header) return index;
  const col = (key: string) => header.columns.get(key) as number;
  for (const row of rows.slice(header.index + 1)) {
    const id = text(row[col("no mesin")]);
    if (id) index.set(id, { nama: text(row[col("nama")]), dept: text(row[col("divisi")]) });
  }
  return index;
}

/** Baris-baris sheet absensi + posisi header-nya. */
function readAbsensiSheet(wb: XLSX.WorkBook, name: string) {
  const ws = wb.Sheets[name];
  const rows = sheetRows(ws);
  const header = findHeader(rows, ABSENSI_HEADER.required, ABSENSI_HEADER.oneOf);
  if (!header) throw new AbsensiError(`Kolom sheet "${name}" tidak terbaca.`);
  const { s: start } = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
  return { name, ws, rows, header, firstRow: start.r, firstCol: start.c };
}

function compareEmployees(a: LemburEmployee, b: LemburEmployee): number {
  if (!a.dept !== !b.dept) return a.dept ? -1 : 1;
  const opts = { numeric: true, sensitivity: "base" } as const;
  return a.dept.localeCompare(b.dept, "id", opts) || a.nama.localeCompare(b.nama, "id", opts);
}

interface Attendance {
  /** No. ID -> nama & departemen terakhir di data absensi */
  people: Map<string, IndexEntry>;
  hours: Map<string, number>;
  /** hoursKey yang muncul di lebih dari satu baris */
  doubled: Set<string>;
  skipped: { noDate: number[]; badJam: number[] };
  firstDate: string;
  lastDate: string;
}

function readAttendance(sheet: ReturnType<typeof readAbsensiSheet>): Attendance {
  const { columns } = sheet.header;
  const cell = (row: Row, key: string) => (columns.has(key) ? row[columns.get(key) as number] : null);
  const result: Attendance = {
    people: new Map(),
    hours: new Map(),
    doubled: new Set(),
    skipped: { noDate: [], badJam: [] },
    firstDate: "",
    lastDate: "",
  };
  const seenDays = new Set<string>();

  sheet.rows.slice(sheet.header.index + 1).forEach((row, i) => {
    const id = text(cell(row, "no id"));
    if (!id) return;
    const excelRow = sheet.firstRow + sheet.header.index + i + 2;
    const date = periodeToIso(cell(row, "periode")) ?? tanggalToIso(cell(row, "tanggal"));
    if (!date) {
      result.skipped.noDate.push(excelRow);
      return;
    }
    const prev = result.people.get(id);
    result.people.set(id, {
      nama: text(cell(row, "nama")) || prev?.nama || id,
      dept: text(cell(row, "departemen")) || prev?.dept || "",
    });
    if (!result.firstDate || date < result.firstDate) result.firstDate = date;
    if (!result.lastDate || date > result.lastDate) result.lastDate = date;

    const key = hoursKey(id, date);
    if (seenDays.has(key)) result.doubled.add(key);
    seenDays.add(key);
    const lemburAddress = XLSX.utils.encode_cell({
      r: excelRow - 1,
      c: sheet.firstCol + (columns.get("lembur") as number),
    });
    const jam = parseJam(lemburValue(sheet.ws, lemburAddress, cell(row, "lembur")));
    if (Number.isNaN(jam)) result.skipped.badJam.push(excelRow);
    else if (jam !== null) result.hours.set(key, roundJam((result.hours.get(key) ?? 0) + jam));
  });
  return result;
}

/**
 * Karyawan di rekap: urutan MASTER LEMBUR kalau ada, lalu karyawan absensi
 * yang belum ada di Master (urut Dept., nama). Nama & Dept. dari Index Data dulu.
 */
function assembleEmployees(
  people: ReadonlyMap<string, IndexEntry>,
  index: ReadonlyMap<string, IndexEntry>,
  master: readonly LemburEmployee[]
): LemburEmployee[] {
  const resolve = (id: string, fallback: IndexEntry): LemburEmployee => ({
    id,
    nama: index.get(id)?.nama || fallback.nama,
    dept: index.get(id)?.dept || fallback.dept,
  });
  const inMaster = new Set(master.map((e) => e.id));
  const fromMaster = master.map((e) => {
    const db = people.get(e.id);
    return resolve(e.id, { nama: e.nama || db?.nama || e.id, dept: e.dept || db?.dept || "" });
  });
  const others = [...people]
    .filter(([id]) => !inMaster.has(id))
    .map(([id, db]) => resolve(id, db))
    .sort(compareEmployees);
  return [...fromMaster, ...others];
}

function buildWarnings(attendance: Attendance, employees: readonly LemburEmployee[], master: readonly LemburEmployee[]): string[] {
  const { skipped, doubled, hours, people } = attendance;
  const namaOf = new Map(employees.map((e) => [e.id, e.nama]));
  const names = (list: readonly LemburEmployee[]) => list.slice(0, MAX_ROWS_LISTED).map((e) => e.nama).join(", ");
  const doubledKeys = [...doubled].filter((k) => hours.has(k)).map((k) => k.split("|"));
  const noDept = employees.filter((e) => !e.dept);
  const noAttendance = employees.filter((e) => !people.has(e.id) && master.some((m) => m.id === e.id));
  return [
    skipped.noDate.length ? `${skipped.noDate.length} baris tanpa tanggal yang terbaca dilewati (baris ${rowList(skipped.noDate)}).` : "",
    skipped.badJam.length
      ? `${skipped.badJam.length} isi Lembur tidak terbaca dan dilewati (baris ${rowList(skipped.badJam)}). Isi harus jam, mis. "2" atau "2:30".`
      : "",
    doubledKeys.length
      ? `${new Set(doubledKeys.map(([id]) => id)).size} karyawan punya lebih dari satu baris di tanggal yang sama; jamnya dijumlah (${doubledKeys
          .slice(0, MAX_ROWS_LISTED)
          .map(([id, date]) => `${namaOf.get(id)} ${shortDate(date)}`)
          .join(", ")}).`
      : "",
    noDept.length ? `${noDept.length} karyawan tanpa Dept. (${names(noDept)}).` : "",
    noAttendance.length
      ? `${noAttendance.length} karyawan di MASTER LEMBUR tidak punya data absensi di Database, jadi jam lemburnya hanya dari MASTER LEMBUR (${names(noAttendance)}).`
      : "",
  ].filter(Boolean);
}

/** Peringatan soal angka MASTER LEMBUR yang tidak bisa / tidak dipakai sebagai koreksi. */
function masterWarnings(master: MasterHours, ignored: readonly string[], employees: readonly LemburEmployee[]): string[] {
  const namaOf = new Map(employees.map((e) => [e.id, e.nama]));
  const emptyInMaster = employees.filter((e) => ignored.includes(e.id));
  const tooLong = master.tooLong.slice(0, MAX_ROWS_LISTED).map((key) => {
    const [id, dateIso] = key.split("|");
    return `${namaOf.get(id) ?? id} ${shortDate(dateIso)}`;
  });
  return [
    master.hasNoDateColumns
      ? "MASTER LEMBUR tidak punya kolom tanggal yang cocok dengan periode Database, jadi koreksi di sheet harian tidak terbaca."
      : "",
    master.ambiguousDays.length
      ? `Tanggal ${master.ambiguousDays.join(", ")} muncul dua kali di periode Database, jadi kolomnya di MASTER LEMBUR tidak dibaca; cek jam tanggal itu di tabel.`
      : "",
    master.tooLong.length
      ? `${master.tooLong.length} sel di MASTER LEMBUR lebih dari ${MAX_JAM_SEHARI} jam dan tidak dipakai (${tooLong.join(", ")}).`
      : "",
    emptyInMaster.length
      ? `${emptyInMaster.length} karyawan kosong semua di MASTER LEMBUR padahal punya jam lembur di Database; jam dari Database yang dipakai (${emptyInMaster
          .slice(0, MAX_ROWS_LISTED)
          .map((e) => e.nama)
          .join(", ")}).`
      : "",
  ].filter(Boolean);
}

export function parseAbsensiWorkbook(buffer: ArrayBuffer | Uint8Array): AbsensiLembur {
  const located = locateSheets(buffer);
  const wanted = [located.absensi, located.index, located.master].filter((n): n is string => n !== null);
  const wb = XLSX.read(buffer, { type: "array", sheets: wanted });
  const sheet = readAbsensiSheet(wb, located.absensi);
  const attendance = readAttendance(sheet);

  if (attendance.people.size === 0) throw new AbsensiError(`Sheet "${sheet.name}" tidak berisi data karyawan.`);
  const { firstDate, lastDate } = attendance;
  const days = (Date.parse(lastDate) - Date.parse(firstDate)) / DAY_MS + 1;
  if (days > MAX_PERIOD_DAYS) {
    throw new AbsensiError(
      `Data absensi mencakup ${days} hari (${firstDate} s.d. ${lastDate}); maksimal ${MAX_PERIOD_DAYS} hari. Upload data satu periode (24 - 23) saja.`
    );
  }

  const index = readIndexData(located.index ? wb.Sheets[located.index] : undefined);
  const masterSheet = located.master ? wb.Sheets[located.master] : undefined;
  const master = readMasterList(masterSheet);
  const employees = assembleEmployees(attendance.people, index, master);
  const dates = dateRange(firstDate, lastDate);
  const masterHours = readMasterHours(masterSheet, dates);
  const fromMaster = masterCorrections(masterHours.byId, attendance.hours);
  return {
    sheetName: sheet.name,
    employees,
    dates,
    hours: attendance.hours,
    masterKoreksi: fromMaster.koreksi,
    warnings: [
      ...buildWarnings(attendance, employees, master),
      ...masterWarnings(masterHours, fromMaster.ignored, employees),
    ],
  };
}
