import { describe, expect, it } from "vitest";
import { hoursKey } from "./lembur";
import { MAX_JAM_SEHARI, applyKoreksi, formatJam, listKoreksi, parseJamInput, setKoreksi } from "./lemburKoreksi";

const ANDI = "9100001";
const k24 = hoursKey(ANDI, "2026-10-24");
const k25 = hoursKey(ANDI, "2026-10-25");
const mesin = new Map([[k24, 8]]);

describe("parseJamInput", () => {
  it.each([
    ["", 0],
    ["0", 0],
    ["7", 7],
    [" 2,5 ", 2.5],
    ["2.5", 2.5],
    ["2:30", 2.5],
    [String(MAX_JAM_SEHARI), MAX_JAM_SEHARI],
  ])("%j -> %j jam", (text, jam) => {
    expect(parseJamInput(text)).toBe(jam);
  });

  it.each(["abc", "-1", "25", "2:75"])("%j tidak valid", (text) => {
    expect(parseJamInput(text)).toBeNull();
  });
});

describe("formatJam", () => {
  it("koma desimal & titik ribuan seperti Excel Indonesia", () => {
    expect([0, 2, 2.5, 1039, 1151.25].map(formatJam)).toEqual(["0", "2", "2,5", "1.039", "1.151,25"]);
  });
});

describe("koreksi jam lembur", () => {
  it("koreksi menimpa data mesin; 0 berarti tidak lembur", () => {
    const koreksi = setKoreksi(setKoreksi(new Map(), mesin, k24, 7), mesin, k25, 4);
    expect(Object.fromEntries(applyKoreksi(mesin, koreksi))).toEqual({ [k24]: 7, [k25]: 4 });
    const nol = setKoreksi(new Map(), mesin, k24, 0);
    expect(applyKoreksi(mesin, nol).has(k24)).toBe(false);
  });

  it("mengisi nilai yang sama dengan data mesin = membatalkan koreksi", () => {
    const koreksi = setKoreksi(new Map(), mesin, k24, 7);
    expect(setKoreksi(koreksi, mesin, k24, 8).size).toBe(0);
    expect(setKoreksi(new Map(), mesin, k25, 0).size).toBe(0);
  });

  it("tidak mengubah map asal", () => {
    const koreksi = new Map<string, number>();
    setKoreksi(koreksi, mesin, k24, 7);
    expect(koreksi.size).toBe(0);
    expect(mesin.get(k24)).toBe(8);
  });

  it("daftar koreksi urut sesuai karyawan lalu tanggal, dengan jam mesin & jam baru", () => {
    const employees = [
      { id: "B", nama: "BUDI", dept: "" },
      { id: ANDI, nama: "ANDI", dept: "" },
    ];
    let koreksi = setKoreksi(new Map(), mesin, k25, 4);
    koreksi = setKoreksi(koreksi, mesin, k24, 7);
    koreksi = setKoreksi(koreksi, mesin, hoursKey("B", "2026-10-30"), 1);
    expect(listKoreksi(koreksi, mesin, employees)).toEqual([
      { key: hoursKey("B", "2026-10-30"), nama: "BUDI", dateIso: "2026-10-30", mesin: 0, jam: 1, isFromMaster: false },
      { key: k24, nama: "ANDI", dateIso: "2026-10-24", mesin: 8, jam: 7, isFromMaster: false },
      { key: k25, nama: "ANDI", dateIso: "2026-10-25", mesin: 0, jam: 4, isFromMaster: false },
    ]);
  });

  it("menandai koreksi yang masih sama dengan angka MASTER LEMBUR", () => {
    const employees = [{ id: ANDI, nama: "ANDI", dept: "" }];
    const fromMaster = new Map([[k24, 7], [k25, 4]]);
    // k25 sudah diubah lagi di tabel, jadi bukan angka MASTER lagi
    const koreksi = new Map([[k24, 7], [k25, 2]]);
    expect(listKoreksi(koreksi, mesin, employees, fromMaster).map((e) => e.isFromMaster)).toEqual([true, false]);
  });
});
