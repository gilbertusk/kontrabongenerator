import { describe, expect, it } from "vitest";
import {
  dateRange,
  defaultLiburDates,
  hoursKey,
  isSunday,
  periodLabel,
  rekapLembur,
  rekapTotals,
  splitLembur,
  type LemburEmployee,
} from "./lembur";

describe("splitLembur (hari kerja)", () => {
  it.each([
    [0, 0, 0],
    [1, 1, 0],
    [3, 3, 0],
    [4, 0, 4],
    [5, 1, 4],
    [7, 3, 4],
    [8, 0, 8],
    [11, 0, 11],
    [4.5, 0.5, 4],
  ])("%s jam -> Normal %s, 4 Jam %s", (hours, normal, empatJam) => {
    expect(splitLembur(hours, false)).toEqual({ normal, empatJam });
  });

  it("Normal + 4 Jam selalu sama dengan jam lembur hari kerja", () => {
    for (let h = 0; h <= 14; h += 0.5) {
      const { normal, empatJam } = splitLembur(h, false);
      expect(normal + empatJam).toBe(h);
    }
  });
});

describe("splitLembur (hari libur)", () => {
  it("semua jam masuk penuh ke Normal", () => {
    expect(splitLembur(2, true)).toEqual({ normal: 2, empatJam: 0 });
    expect(splitLembur(4, true)).toEqual({ normal: 4, empatJam: 0 });
    expect(splitLembur(9, true)).toEqual({ normal: 9, empatJam: 0 });
    expect(splitLembur(0, true)).toEqual({ normal: 0, empatJam: 0 });
  });
});

describe("tanggal periode", () => {
  it("dateRange: semua tanggal dari awal sampai akhir, melewati pergantian bulan", () => {
    const dates = dateRange("2026-10-24", "2026-11-23");
    expect(dates).toHaveLength(31);
    expect(dates.slice(0, 3)).toEqual(["2026-10-24", "2026-10-25", "2026-10-26"]);
    expect(dates.slice(7, 10)).toEqual(["2026-10-31", "2026-11-01", "2026-11-02"]);
    expect(dates[30]).toBe("2026-11-23");
  });

  it("isSunday & defaultLiburDates: hari Minggu jadi hari libur", () => {
    expect(isSunday("2026-10-25")).toBe(true);
    expect(isSunday("2026-11-02")).toBe(false);
    expect(defaultLiburDates(dateRange("2026-10-24", "2026-11-23"))).toEqual([
      "2026-10-25",
      "2026-11-01",
      "2026-11-08",
      "2026-11-15",
      "2026-11-22",
    ]);
  });

  it("periodLabel: 24 Okt - 23 Nov 2026 (tahun berbeda ditulis dua-duanya)", () => {
    expect(periodLabel(["2026-10-24", "2026-11-23"])).toBe("24 Okt - 23 Nov 2026");
    expect(periodLabel(["2026-12-24", "2027-01-23"])).toBe("24 Des 2026 - 23 Jan 2027");
    expect(periodLabel([])).toBe("");
  });
});

describe("rekapLembur", () => {
  const employees: LemburEmployee[] = [
    { id: "9100001", nama: "ANDI", dept: "4 PRODUKSI" },
    { id: "9100002", nama: "BUDI", dept: "4 PPIC" },
  ];
  const dates = dateRange("2026-10-24", "2026-10-27"); // Sab, Min, Sen, Sel
  const hours = new Map([
    [hoursKey("9100001", "2026-10-24"), 2],
    [hoursKey("9100001", "2026-10-25"), 6],
    [hoursKey("9100001", "2026-10-26"), 5],
    [hoursKey("9100002", "2026-10-27"), 8],
  ]);

  it("memisahkan kolom hari kerja & hari libur, lalu membagi jam sesuai aturan", () => {
    const rekap = rekapLembur({ employees, dates, liburDates: new Set(["2026-10-25"]), hours });
    expect(rekap.kerjaDates).toEqual(["2026-10-24", "2026-10-26", "2026-10-27"]);
    expect(rekap.liburDates).toEqual(["2026-10-25"]);
    expect(rekap.rows.map((r) => [r.employee.nama, r.kerja, r.libur, r.normal, r.empatJam])).toEqual([
      ["ANDI", [2, 5, 0], [6], [2, 1, 0], [0, 4, 0]],
      ["BUDI", [0, 0, 8], [0], [0, 0, 0], [0, 0, 8]],
    ]);
    expect(rekapTotals(rekap)).toEqual({ kerja: 15, libur: 6, normalKerja: 3, empatJam: 12 });
  });

  it("tanggal yang dicentang sebagai libur pindah ke blok Hari Libur", () => {
    const rekap = rekapLembur({
      employees,
      dates,
      liburDates: new Set(["2026-10-25", "2026-10-26"]),
      hours,
    });
    expect(rekap.liburDates).toEqual(["2026-10-25", "2026-10-26"]);
    expect(rekapTotals(rekap)).toEqual({ kerja: 10, libur: 11, normalKerja: 2, empatJam: 8 });
  });
});
