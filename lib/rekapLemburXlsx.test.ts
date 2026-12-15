import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { dateRange, hoursKey, rekapLembur, type LemburEmployee } from "./lembur";
import { LEMBUR_SHEETS, buildRekapLemburXlsx, rekapLemburFileName } from "./rekapLemburXlsx";

const employees: LemburEmployee[] = [
  { id: "9100001", nama: "ANDI", dept: "4 PPIC" },
  { id: "A-17", nama: "BUDI", dept: "" },
];
const dates = dateRange("2026-10-24", "2026-10-27"); // 25 Okt = Minggu
const hours = new Map([
  [hoursKey("9100001", "2026-10-24"), 2],
  [hoursKey("9100001", "2026-10-25"), 6],
  [hoursKey("9100001", "2026-10-26"), 5],
  [hoursKey("A-17", "2026-10-27"), 8],
]);

function readBack(liburDates: string[]) {
  const rekap = rekapLembur({ employees, dates, liburDates: new Set(liburDates), hours });
  const wb = XLSX.read(buildRekapLemburXlsx(rekap), { type: "array" });
  const value = (sheet: string, ref: string) => wb.Sheets[sheet][ref]?.v;
  const row = (sheet: string, r: number, cols: string[]) => cols.map((c) => value(sheet, `${c}${r}`) ?? "");
  const merges = (sheet: string) => (wb.Sheets[sheet]["!merges"] ?? []).map((m) => XLSX.utils.encode_range(m)).sort();
  return { wb, value, row, merges };
}

const COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

describe("buildRekapLemburXlsx", () => {
  it("tiga sheet dengan nama seperti di spreadsheet lembur", () => {
    const { wb } = readBack(["2026-10-25"]);
    expect(wb.SheetNames).toEqual([LEMBUR_SHEETS.master, LEMBUR_SHEETS.normal, LEMBUR_SHEETS.empatJam]);
  });

  it("MASTER LEMBUR: blok Hari Kerja (+Total), kolom kosong, blok Hari Libur (+Total), baris TOTAL", () => {
    const { row, merges } = readBack(["2026-10-25"]);
    const sheet = LEMBUR_SHEETS.master;
    expect(row(sheet, 1, COLS)).toEqual(["", "", "", "Hari Kerja", "", "", "", "", "Hari Libur", ""]);
    expect(row(sheet, 2, COLS)).toEqual(["Nik", "Nama", "Dept.", 24, 26, 27, "Total", "", 25, "Total"]);
    // Nik angka ditulis sebagai angka; jam 0 dibiarkan kosong, Total tetap angka
    expect(row(sheet, 3, COLS)).toEqual([9100001, "ANDI", "4 PPIC", 2, 5, "", 7, "", 6, 6]);
    expect(row(sheet, 4, COLS)).toEqual(["A-17", "BUDI", "", "", "", 8, 8, "", "", 0]);
    expect(row(sheet, 5, COLS)).toEqual(["", "", "", "TOTAL", "", "", 15, "", "TOTAL", 6]);
    // judul blok digabung di atas tanggal + Total; label TOTAL digabung di bawah tanggal (1 tanggal = tanpa gabung)
    expect(merges(sheet)).toEqual(["D1:G1", "D5:F5", "I1:J1"]);
  });

  it("REKAP LEMBUR NORMAL: hari kerja dibagi aturan, hari libur penuh", () => {
    const { row } = readBack(["2026-10-25"]);
    const sheet = LEMBUR_SHEETS.normal;
    expect(row(sheet, 2, COLS)).toEqual(["Nik", "Nama", "Dept.", 24, 26, 27, "Total", "", 25, "Total"]);
    expect(row(sheet, 3, COLS)).toEqual([9100001, "ANDI", "4 PPIC", 2, 1, "", 3, "", 6, 6]);
    expect(row(sheet, 4, COLS)).toEqual(["A-17", "BUDI", "", "", "", "", 0, "", "", 0]);
    expect(row(sheet, 5, COLS)).toEqual(["", "", "", "TOTAL", "", "", 3, "", "TOTAL", 6]);
  });

  it("REKAP LEMBUR 4 JAM: hanya blok Hari Kerja", () => {
    const { row, merges } = readBack(["2026-10-25"]);
    const sheet = LEMBUR_SHEETS.empatJam;
    expect(row(sheet, 1, COLS)).toEqual(["", "", "", "Hari Kerja", "", "", "", "", "", ""]);
    expect(row(sheet, 3, COLS)).toEqual([9100001, "ANDI", "4 PPIC", "", 4, "", 4, "", "", ""]);
    expect(row(sheet, 4, COLS)).toEqual(["A-17", "BUDI", "", "", "", 8, 8, "", "", ""]);
    expect(row(sheet, 5, COLS)).toEqual(["", "", "", "TOTAL", "", "", 12, "", "", ""]);
    expect(merges(sheet)).toEqual(["D1:G1", "D5:F5"]);
  });

  it("tanpa hari libur: blok Hari Libur tidak ditulis", () => {
    const { row } = readBack([]);
    expect(row(LEMBUR_SHEETS.master, 2, COLS)).toEqual(["Nik", "Nama", "Dept.", 24, 25, 26, 27, "Total", "", ""]);
  });

  it("Nik dengan nol di depan tetap teks supaya sama dengan sumbernya", () => {
    const rekap = rekapLembur({
      employees: [{ id: "00123", nama: "NOL", dept: "" }],
      dates,
      liburDates: new Set(),
      hours: new Map(),
    });
    const wb = XLSX.read(buildRekapLemburXlsx(rekap), { type: "array" });
    expect(wb.Sheets[LEMBUR_SHEETS.master].A3.v).toBe("00123");
  });

  it("nama file memuat periode", () => {
    expect(rekapLemburFileName(dateRange("2026-10-24", "2026-11-23"))).toBe("Rekap Lembur 24 Okt - 23 Nov 2026.xlsx");
  });
});
