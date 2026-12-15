import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { hoursKey } from "./lembur";
import { AbsensiError, MAX_PERIOD_DAYS, parseAbsensiWorkbook } from "./parseAbsensiLembur";

function workbook(sheets: Record<string, unknown[][]>): Buffer {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

/** Nomor seri tanggal Excel. */
function serial(y: number, m: number, d: number): number {
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000;
}

// kolom seperti sheet "Database" (export mesin absen)
const DB_HEADER = [
  "Periode", "Emp No.", "No. ID", "Nama", "Tanggal", "Tanggal", "Jam Masuk", "Jam Pulang",
  "Scan Masuk", "Scan Pulang", "Terlambat", "Lembur", "Jml Jam Kerja", "Departemen",
];

function dbRow(periode: number, id: number, nama: string, lembur: unknown, dept = "4 PPIC"): unknown[] {
  return [periode, 1, id, nama, "", "N1", "8:00", "17:00", "", "", "", lembur, "", dept];
}

const INDEX_DATA = [
  [],
  [null, 46371.17],
  ["NO. ", "NO. MESIN", "NAMA", "NIK", "DIVISI", "POSITION"],
  [1, 9100001, "ANDI PRATAMA", 10000001, "4 PRODUKSI", "OPERATOR"],
  [2, 9100002, "SARI WULANDARI", 1, "1 SALES ", "SALES"],
];

describe("parseAbsensiWorkbook", () => {
  it("membaca sheet Database: periode 24-23 lengkap, jam lembur per karyawan per tanggal", () => {
    const db = [
      DB_HEADER,
      dbRow(261024, 9100001, "ANDI", 2),
      dbRow(261026, 9100001, "ANDI", ""),
      dbRow(261123, 9100001, "ANDI", 7),
      dbRow(261102, 9100002, "SARI", 3, "1 SALES"),
    ];
    const result = parseAbsensiWorkbook(workbook({ "(02)": [["harian"]], Database: db }));
    expect(result.sheetName).toBe("Database");
    expect(result.dates).toHaveLength(31);
    expect([result.dates[0], result.dates[30]]).toEqual(["2026-10-24", "2026-11-23"]);
    expect(Object.fromEntries(result.hours)).toEqual({
      [hoursKey("9100001", "2026-10-24")]: 2,
      [hoursKey("9100001", "2026-11-23")]: 7,
      [hoursKey("9100002", "2026-11-02")]: 3,
    });
    // urut Dept., lalu nama
    expect(result.employees).toEqual([
      { id: "9100002", nama: "SARI", dept: "1 SALES" },
      { id: "9100001", nama: "ANDI", dept: "4 PPIC" },
    ]);
    expect(result.warnings).toEqual([]);
  });

  it("Nama & Dept. diambil dari sheet Index Data (No. Mesin) kalau ada", () => {
    const db = [DB_HEADER, dbRow(261024, 9100001, "ANDI", 2, "4 MAGANG"), dbRow(261025, 9100099, "BARU", 1, "")];
    const result = parseAbsensiWorkbook(workbook({ "Index Data": INDEX_DATA, Database: db }));
    expect(result.employees).toEqual([
      { id: "9100001", nama: "ANDI PRATAMA", dept: "4 PRODUKSI" },
      { id: "9100099", nama: "BARU", dept: "" },
    ]);
    expect(result.warnings).toEqual(["1 karyawan tanpa Dept. (BARU)."]);
  });

  it("kalau ada sheet MASTER LEMBUR: daftar & urutan karyawan ikut Master, karyawan baru di Database ditambah di akhir", () => {
    const master = [
      [null, null, null, "Hari Kerja "],
      ["Nik", "Nama", "Dept.", 24, 26, "Total"],
      [9100002, "SARI WULANDARI", "1 SALES ", null, null, 0],
      [9100003, "DEDI KURNIAWAN", "#N/A", 1, null, 1],
      [9100001, "ANDI PRATAMA", "4 PRODUKSI", null, null, 0],
      [null, null, null, "TOTAL"],
    ];
    const db = [
      DB_HEADER,
      dbRow(261024, 9100001, "ANDI", 2),
      dbRow(261024, 9100009, "KARYAWAN BARU", 1, "2 DESAIN"),
      dbRow(261025, 9100002, "SARI", 0, "1 SALES"),
    ];
    const result = parseAbsensiWorkbook(
      workbook({ "Index Data": INDEX_DATA, Database: db, "MASTER LEMBUR": master })
    );
    expect(result.employees).toEqual([
      { id: "9100002", nama: "SARI WULANDARI", dept: "1 SALES" },
      { id: "9100003", nama: "DEDI KURNIAWAN", dept: "" },
      { id: "9100001", nama: "ANDI PRATAMA", dept: "4 PRODUKSI" },
      { id: "9100009", nama: "KARYAWAN BARU", dept: "2 DESAIN" },
    ]);
    // jam tetap dari Database, bukan dari MASTER LEMBUR
    expect(result.hours.has(hoursKey("9100003", "2026-10-24"))).toBe(false);
    expect(result.warnings).toEqual([
      "1 karyawan tanpa Dept. (DEDI KURNIAWAN).",
      "1 karyawan di MASTER LEMBUR tidak punya data absensi; isi jam lemburnya di tabel kalau ada (DEDI KURNIAWAN).",
    ]);
  });

  it("jam lembur boleh teks: 2:30 -> 2,5 jam, 3,5 -> 3,5; yang tidak terbaca diberi peringatan", () => {
    const db = [
      DB_HEADER,
      dbRow(261024, 9100001, "ANDI", "2:30"),
      dbRow(261025, 9100001, "ANDI", "3,5"),
      dbRow(261026, 9100001, "ANDI", "lembur"),
    ];
    const result = parseAbsensiWorkbook(workbook({ Database: db }));
    expect(result.hours.get(hoursKey("9100001", "2026-10-24"))).toBe(2.5);
    expect(result.hours.get(hoursKey("9100001", "2026-10-25"))).toBe(3.5);
    expect(result.hours.has(hoursKey("9100001", "2026-10-26"))).toBe(false);
    expect(result.warnings).toEqual([
      '1 isi Lembur tidak terbaca dan dilewati (baris 4). Isi harus jam, mis. "2" atau "2:30".',
    ]);
  });

  it("kolom Lembur berformat jam Excel (h:mm) dibaca sebagai jam, bukan pecahan hari", () => {
    const db = [DB_HEADER, dbRow(261024, 9100001, "ANDI", 0), dbRow(261025, 9100001, "ANDI", 0)];
    const ws = XLSX.utils.aoa_to_sheet(db);
    ws.L2 = { t: "n", v: 2.5 / 24, z: "h:mm" };
    ws.L3 = { t: "n", v: 30 / 24, z: "[h]:mm" };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Database");
    const result = parseAbsensiWorkbook(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
    expect(result.hours.get(hoursKey("9100001", "2026-10-24"))).toBe(2.5);
    expect(result.hours.get(hoursKey("9100001", "2026-10-25"))).toBe(30);
  });

  it("Periode dengan tanggal yang tidak ada (31 Feb) dilewati dengan peringatan, bukan hilang diam-diam", () => {
    const db = [DB_HEADER, dbRow(260227, 9100001, "ANDI", 2), dbRow(260231, 9100001, "ANDI", 5)];
    const result = parseAbsensiWorkbook(workbook({ Database: db }));
    expect(result.dates.at(-1)).toBe("2026-02-27");
    expect(result.warnings).toEqual(["1 baris tanpa tanggal yang terbaca dilewati (baris 3)."]);
  });

  it("dua baris di tanggal yang sama untuk satu karyawan: jamnya dijumlah dan diberi tahu", () => {
    const db = [DB_HEADER, dbRow(261024, 9100001, "ANDI", 2), dbRow(261024, 9100001, "ANDI", 1)];
    const result = parseAbsensiWorkbook(workbook({ Database: db }));
    expect(result.hours.get(hoursKey("9100001", "2026-10-24"))).toBe(3);
    expect(result.warnings).toEqual(["1 karyawan punya lebih dari satu baris di tanggal yang sama; jamnya dijumlah (ANDI 24 Okt)."]);
  });

  it("tanpa kolom Periode: tanggal dibaca dari kolom Tanggal (tanggal Excel)", () => {
    const db = [
      ["No. ID", "Nama", "Tanggal", "Lembur", "Departemen"],
      [9100001, "ANDI", serial(2026, 10, 24), 2, "4 PPIC"],
      [9100001, "ANDI", serial(2026, 10, 26), 4, "4 PPIC"],
    ];
    const result = parseAbsensiWorkbook(workbook({ Absen: db }));
    expect(result.dates).toEqual(["2026-10-24", "2026-10-25", "2026-10-26"]);
    expect(result.hours.get(hoursKey("9100001", "2026-10-26"))).toBe(4);
  });

  it("baris tanpa tanggal yang terbaca dilewati dengan peringatan", () => {
    const db = [DB_HEADER, dbRow(261024, 9100001, "ANDI", 2), dbRow(0, 9100001, "ANDI", 5)];
    const result = parseAbsensiWorkbook(workbook({ Database: db }));
    expect(result.warnings).toEqual(["1 baris tanpa tanggal yang terbaca dilewati (baris 3)."]);
  });

  it("file tanpa sheet absensi atau periode terlalu panjang ditolak dengan pesan jelas", () => {
    expect(() => parseAbsensiWorkbook(workbook({ Lain: [["Tanggal", "Nominal"]] }))).toThrow(AbsensiError);
    expect(() => parseAbsensiWorkbook(workbook({ Lain: [["Tanggal", "Nominal"]] }))).toThrow(/No\. ID, Nama, Lembur/);
    expect(() => parseAbsensiWorkbook(workbook({ Database: [DB_HEADER] }))).toThrow(/tidak berisi data/);
    const long = [DB_HEADER, dbRow(261001, 9100001, "ANDI", 1), dbRow(261231, 9100001, "ANDI", 1)];
    expect(() => parseAbsensiWorkbook(workbook({ Database: long }))).toThrow(
      new RegExp(`92 hari.*maksimal ${MAX_PERIOD_DAYS} hari`)
    );
  });
});
