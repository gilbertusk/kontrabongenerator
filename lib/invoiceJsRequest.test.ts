import { describe, expect, it } from "vitest";
import { MAX_INVOICES, validateInvoiceJsRequest } from "./invoiceJsRequest";

const row = {
  dateIso: "2026-11-01",
  toko: "  Shopee ",
  barang: "Nero Saklar",
  nominal: 101724.84000001,
  pembayaran: "Kas Noto",
};

function body(overrides: Record<string, unknown> = {}) {
  return { year: 2026, month: 11, startSeq: 1, rows: [row], ...overrides };
}

function errorOf(input: unknown): string {
  const result = validateInvoiceJsRequest(input);
  return result.ok ? "" : result.error;
}

describe("validateInvoiceJsRequest", () => {
  it("permintaan valid: teks dirapikan, nominal dibulatkan 2 desimal", () => {
    expect(validateInvoiceJsRequest(body())).toEqual({
      ok: true,
      value: {
        period: { year: 2026, month: 11 },
        startSeq: 1,
        lines: [{ dateIso: "2026-11-01", toko: "Shopee", barang: "Nero Saklar", nominal: 101724.84, pembayaran: "Kas Noto" }],
      },
    });
  });

  it("nomor baris Excel (untuk Rekap xlsx) ikut disimpan kalau ada, ditolak kalau tidak valid", () => {
    const result = validateInvoiceJsRequest(body({ rows: [{ ...row, excelRow: 18 }] }));
    expect(result.ok && result.value.lines[0].excelRow).toBe(18);
    const withoutRow = validateInvoiceJsRequest(body());
    expect(withoutRow.ok && "excelRow" in withoutRow.value.lines[0]).toBe(false);
    for (const excelRow of [0, 1.5, "18", 2_000_000]) {
      expect(errorOf(body({ rows: [{ ...row, excelRow }] }))).toBe("Baris 1: nomor baris Excel tidak valid.");
    }
  });

  it("rincian bon ikut disimpan kalau ada; nama dirapikan, angka dibulatkan", () => {
    const items = [{ nama: "  Flinkote (galon) ", qty: 2, harga: 200000.004 }];
    const result = validateInvoiceJsRequest(body({ rows: [{ ...row, items }] }));
    expect(result.ok && result.value.lines[0].items).toEqual([{ nama: "Flinkote (galon)", qty: 2, harga: 200000 }]);
    const empty = validateInvoiceJsRequest(body({ rows: [{ ...row, items: [] }] }));
    expect(empty.ok && "items" in empty.value.lines[0]).toBe(false);
  });

  it("menolak rincian yang tidak valid", () => {
    const bad = (items: unknown) => errorOf(body({ rows: [{ ...row, items }] }));
    const message = "Baris 1: rincian barang tidak valid.";
    expect(bad("Flinkote")).toBe(message);
    expect(bad([{ nama: "", qty: 1, harga: 1 }])).toBe(message);
    expect(bad([{ nama: "A", qty: 0, harga: 1 }])).toBe(message);
    expect(bad([{ nama: "A", qty: 0.001, harga: 1 }])).toBe(message);
    expect(bad([{ nama: "A", qty: 1_000_000, harga: 999_999_999_999 }])).toBe(message);
    expect(bad([{ nama: "A", qty: 1, harga: -1 }])).toBe(message);
    expect(bad([{ nama: "A", qty: 1, harga: "1000" }])).toBe(message);
    expect(bad([{ nama: "x".repeat(301), qty: 1, harga: 1 }])).toBe(message);
    expect(bad(Array.from({ length: 41 }, () => ({ nama: "A", qty: 1, harga: 1 })))).toBe(message);
  });

  it("menolak body, bulan, tahun, dan nomor awal yang tidak valid", () => {
    expect(errorOf(null)).toBe("Body permintaan tidak valid.");
    expect(errorOf([])).toBe("Body permintaan tidak valid.");
    expect(errorOf(body({ month: 13 }))).toBe("Bulan/tahun sheet tidak valid.");
    expect(errorOf(body({ year: "2026" }))).toBe("Bulan/tahun sheet tidak valid.");
    expect(errorOf(body({ startSeq: 0 }))).toBe("Nomor awal harus bilangan bulat 1-99999.");
    expect(errorOf(body({ startSeq: 1.5 }))).toBe("Nomor awal harus bilangan bulat 1-99999.");
  });

  it("menolak daftar transaksi kosong atau terlalu banyak", () => {
    expect(errorOf(body({ rows: [] }))).toBe("Pilih minimal 1 transaksi.");
    expect(errorOf(body({ rows: "x" }))).toBe("Pilih minimal 1 transaksi.");
    expect(errorOf(body({ rows: Array(MAX_INVOICES + 1).fill(row) }))).toBe(
      `Terlalu banyak invoice (${MAX_INVOICES + 1}); maksimal ${MAX_INVOICES} sekali generate.`
    );
  });

  it("menolak baris transaksi yang tidak valid, dengan nomor barisnya", () => {
    expect(errorOf(body({ rows: [row, { ...row, dateIso: "2026-02-30" }] }))).toBe("Baris 2: tanggal tidak valid.");
    expect(errorOf(body({ rows: [{ ...row, nominal: 0 }] }))).toBe("Baris 1 (Shopee): nominal harus angka lebih dari 0.");
    expect(errorOf(body({ rows: [{ ...row, nominal: "5000" }] }))).toBe("Baris 1 (Shopee): nominal harus angka lebih dari 0.");
    expect(errorOf(body({ rows: [{ ...row, toko: "x".repeat(151) }] }))).toBe("Baris 1: Nama Toko maks. 150 karakter.");
    expect(errorOf(body({ rows: [{ ...row, barang: "x".repeat(401) }] }))).toBe("Baris 1: Nama Barang maks. 400 karakter.");
    expect(errorOf(body({ rows: [{ ...row, toko: " ", barang: "" }] }))).toBe("Baris 1: Nama Toko dan Nama Barang kosong.");
    expect(errorOf(body({ rows: ["x"] }))).toBe("Baris 1: data tidak valid.");
  });
});
