import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { numberInvoices, type InvoiceJsLine } from "./invoiceJs";
import { buildRekapXlsx } from "./rekapInvoiceJsXlsx";

const NOV = { year: 2026, month: 11 };

const lines: InvoiceJsLine[] = [
  {
    dateIso: "2026-11-01",
    toko: "Shopee",
    barang: "Nero Saklar",
    nominal: 80080,
    pembayaran: "Kas Noto",
    excelRow: 4,
    items: [
      { nama: "Nero Saklar 2 Gang", qty: 1, harga: 45100 },
      { nama: "Nero Saklar 1 Gang", qty: 1, harga: 31980 },
    ],
  },
  { dateIso: "2026-11-05", toko: "JS", barang: "Lakban Bening 12 Roll", nominal: 101724.84, pembayaran: "Kas kecil" },
  {
    dateIso: "2026-11-06",
    toko: "Gaji Tukang",
    barang: "Periode 30 Okt 2026 - 06 Nov 2026",
    nominal: 16533263,
    pembayaran: "Transfer Rek Shille",
    excelRow: 18,
  },
];

describe("buildRekapXlsx", () => {
  const invoices = numberInvoices(lines, NOV, 1);
  const wb = XLSX.read(buildRekapXlsx(invoices, NOV), { type: "buffer", cellNF: true });

  it("satu sheet berisi satu baris per invoice + baris TOTAL", () => {
    expect(wb.SheetNames).toEqual(["Rekap Invoice Nov 2026"]);
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: "" });
    expect(rows).toEqual([
      ["No. Invoice", "Tanggal", "Nama Toko", "Deskripsi", "Nominal Invoice", "Pembayaran", "Baris Excel", "File PDF"],
      [
        "INV/JS/11/2026/001",
        "1 November 2026",
        "Shopee",
        "Nero Saklar 2 Gang (1 x 45,100); Nero Saklar 1 Gang (1 x 31,980)",
        80080,
        "Kas Noto",
        4,
        "001_Shopee_01_nov.pdf",
      ],
      ["INV/JS/11/2026/002", "5 November 2026", "JS", "Lakban Bening 12 Roll", 101724.84, "Kas kecil", "", "002_JS_05_nov.pdf"],
      [
        "INV/JS/11/2026/003",
        "06 November 2026",
        "Gaji Tukang",
        "Gaji Tukang Periode 30 Okt 2026 - 06 Nov 2026",
        16533263,
        "Transfer Rek Shille",
        18,
        "003_Gaji_Tukang_06_nov.pdf",
      ],
      ["TOTAL", "", "", "", 16715067.84, "", "", ""],
    ]);
  });

  it("nominal pakai format ribuan; desimal hanya untuk yang punya sen", () => {
    const sheet = wb.Sheets[wb.SheetNames[0]];
    expect(sheet.E2.z).toBe("#,##0");
    expect(sheet.E3.z).toBe("#,##0.00");
    expect(sheet.E5.z).toBe("#,##0.00");
  });
});
