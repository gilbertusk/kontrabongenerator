import { describe, expect, it } from "vitest";
import {
  alignToExportOrder,
  applyOrder,
  moveId,
  orderRows,
  reorderByDrag,
} from "./orderRows";
import { orderRuleOf } from "./templates";

/** Baris invoice minimal; tanggal "YYYY-MM-DD" atau "" (tak terbaca). */
function inv(invoiceNo: string, date: string, poCustomer: string, flightNumber: string) {
  return { invoiceNo, dateValue: date ? Date.parse(date) : NaN, poCustomer, flightNumber };
}

const invoiceNos = (rows: readonly { invoiceNo: string }[]) => rows.map((r) => r.invoiceNo);

describe("orderRows aturan tanggal-po (BAL)", () => {
  it("tanggal lama dulu; tanggal sama -> nomor invoice; No. PO sama jadi satu blok", () => {
    const rows = [
      inv("INV-05", "2026-11-14", "PO-A", "KLL11/0106"),
      inv("INV-02", "2026-11-09", "PO-A", "KLL11/0168"),
      inv("INV-03", "2026-11-10", "PO-B", "KLL11/0001"),
      inv("INV-01", "2026-11-09", "", "KLL11/0107"),
    ];
    expect(invoiceNos(orderRows(rows, "tanggal-po"))).toEqual([
      "INV-01",
      "INV-02",
      "INV-05",
      "INV-03",
    ]);
  });

  it("tanpa aturan = tanggal-po", () => {
    const rows = [
      inv("INV-05", "2026-11-14", "PO-A", ""),
      inv("INV-03", "2026-11-10", "", ""),
      inv("INV-02", "2026-11-09", "PO-A", ""),
    ];
    expect(invoiceNos(orderRows(rows))).toEqual(["INV-02", "INV-05", "INV-03"]);
  });
});

describe("orderRows aturan tanggal-flight (JOLIE & JULIUS)", () => {
  it("tanggal lama dulu; tanggal sama -> Flight Number kecil dulu", () => {
    const rows = [
      inv("LMN-029", "2026-11-06", "011026", "KLL11/0054"),
      inv("LMN-038", "2026-11-09", "031126", "KLL11/0168"),
      inv("LMN-030", "2026-11-06", "011026", "KLL11/0053"),
      inv("LMN-039", "2026-11-09", "031126", "KLL11/0107"),
    ];
    expect(invoiceNos(orderRows(rows, "tanggal-flight"))).toEqual([
      "LMN-030",
      "LMN-029",
      "LMN-039",
      "LMN-038",
    ]);
  });

  it("Flight Number dibandingkan sebagai angka, bukan huruf per huruf", () => {
    const rows = [
      inv("A", "2026-11-10", "", "KLL11/0164"),
      inv("B", "2026-11-10", "", "KLL10/1064"),
      inv("C", "2026-11-10", "", "KLL9/0999"),
    ];
    expect(invoiceNos(orderRows(rows, "tanggal-flight"))).toEqual(["C", "B", "A"]);
  });

  it("No. PO sama tidak dikumpulkan; urutan murni tanggal", () => {
    const rows = [
      inv("LMN-067", "2026-11-14", "031126", "KLL11/0106"),
      inv("LMN-042", "2026-11-10", "291026", "KLL10/1064"),
      inv("LMN-039", "2026-11-09", "031126", "KLL11/0107"),
    ];
    expect(invoiceNos(orderRows(rows, "tanggal-flight"))).toEqual([
      "LMN-039",
      "LMN-042",
      "LMN-067",
    ]);
  });

  it("Flight Number kosong di belakang; sama-sama kosong -> nomor invoice", () => {
    const rows = [
      inv("LMN-012", "2026-11-06", "", ""),
      inv("LMN-011", "2026-11-06", "", " "),
      inv("LMN-020", "2026-11-06", "", "KLL11/0900"),
    ];
    expect(invoiceNos(orderRows(rows, "tanggal-flight"))).toEqual([
      "LMN-020",
      "LMN-011",
      "LMN-012",
    ]);
  });

  it("tanggal tak terbaca ditaruh paling bawah", () => {
    const rows = [
      inv("LMN-001", "", "", "KLL11/0001"),
      inv("LMN-002", "2026-11-30", "", "KLL11/0999"),
    ];
    expect(invoiceNos(orderRows(rows, "tanggal-flight"))).toEqual(["LMN-002", "LMN-001"]);
  });
});

describe("orderRuleOf", () => {
  it("BAL pakai blok PO; JOLIE & JULIUS pakai Flight Number", () => {
    expect(orderRuleOf("BAL")).toBe("tanggal-po");
    expect(orderRuleOf("JOLIE")).toBe("tanggal-flight");
    expect(orderRuleOf("JULIUS")).toBe("tanggal-flight");
  });
});

const IDS = ["a", "b", "c", "d", "e"];

describe("moveId", () => {
  it("memindah ke sebelum / sesudah baris target", () => {
    expect(moveId(IDS, "d", "b", "before")).toEqual(["a", "d", "b", "c", "e"]);
    expect(moveId(IDS, "d", "b", "after")).toEqual(["a", "b", "d", "c", "e"]);
    expect(moveId(IDS, "a", "e", "after")).toEqual(["b", "c", "d", "e", "a"]);
    expect(moveId(IDS, "e", "a", "before")).toEqual(["e", "a", "b", "c", "d"]);
  });

  it("tidak berubah kalau dilepas di tempatnya sendiri", () => {
    expect(moveId(IDS, "c", "c", "before")).toEqual(IDS);
    expect(moveId(IDS, "c", "b", "after")).toEqual(IDS);
    expect(moveId(IDS, "c", "d", "before")).toEqual(IDS);
  });

  it("id yang tidak dikenal diabaikan", () => {
    expect(moveId(IDS, "x", "b", "before")).toEqual(IDS);
    expect(moveId(IDS, "b", "x", "before")).toEqual(IDS);
  });

  it("tidak mengubah array input", () => {
    const input = Object.freeze([...IDS]);
    moveId(input, "a", "e", "after");
    expect(input).toEqual(IDS);
  });
});

describe("applyOrder", () => {
  const rows = IDS.map((id) => ({ id }));

  it("menyusun baris sesuai daftar id", () => {
    expect(applyOrder(rows, ["c", "a", "e", "b", "d"]).map((r) => r.id)).toEqual([
      "c",
      "a",
      "e",
      "b",
      "d",
    ]);
  });

  it("null = urutan asal", () => {
    expect(applyOrder(rows, null).map((r) => r.id)).toEqual(IDS);
  });

  it("baris yang tidak ada di daftar ditaruh di belakang, urutan asalnya", () => {
    expect(applyOrder(rows, ["d", "zz", "b"]).map((r) => r.id)).toEqual([
      "d",
      "b",
      "a",
      "c",
      "e",
    ]);
  });
});

describe("alignToExportOrder", () => {
  it("slot baris yang di-export diisi urutan export, baris lain tetap", () => {
    // tampil a b c d e; export (nomor yang diketik) d, b; a/c/e tidak ikut
    expect(alignToExportOrder(IDS, ["d", "b"])).toEqual(["a", "d", "c", "b", "e"]);
  });

  it("urutan export yang sudah sama dengan tampilan tidak berubah", () => {
    expect(alignToExportOrder(IDS, ["b", "c", "e"])).toEqual(IDS);
  });

  it("id export yang tidak tampil diabaikan", () => {
    expect(alignToExportOrder(IDS, ["zz", "c", "a"])).toEqual(["c", "b", "a", "d", "e"]);
  });
});

describe("reorderByDrag", () => {
  it("baris pindah dan nomor urut mengikuti posisi barunya", () => {
    // export b, c, e; e diseret ke atas b
    expect(reorderByDrag(IDS, ["b", "c", "e"], "e", { id: "b", position: "before" })).toEqual({
      order: ["a", "e", "b", "c", "d"],
      numbers: { e: "1", b: "2", c: "3" },
    });
  });

  it("baris yang tidak di-export ikut pindah tapi tetap tanpa nomor", () => {
    expect(reorderByDrag(IDS, ["b", "c"], "a", { id: "c", position: "after" })).toEqual({
      order: ["b", "c", "a", "d", "e"],
      numbers: { b: "1", c: "2" },
    });
  });

  it("nomor yang sudah diketik dihormati sebelum dipindah", () => {
    // tampil a b c d e, nomor yang diketik: d=1, b=2 -> slot b/d diisi d, b
    expect(reorderByDrag(IDS, ["d", "b"], "e", { id: "a", position: "before" })).toEqual({
      order: ["e", "a", "d", "c", "b"],
      numbers: { d: "1", b: "2" },
    });
  });

  it("null kalau tidak ada yang pindah", () => {
    expect(reorderByDrag(IDS, ["a", "b"], "b", { id: "b", position: "after" })).toBeNull();
    expect(reorderByDrag(IDS, ["a", "b"], "b", { id: "a", position: "after" })).toBeNull();
  });
});
