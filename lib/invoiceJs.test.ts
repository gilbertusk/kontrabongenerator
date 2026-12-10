import { describe, expect, it } from "vitest";
import {
  formatRupiah,
  formatTanggalPanjang,
  groupByPayment,
  invoiceFileName,
  invoiceNumber,
  numberInvoices,
  outputNames,
  recapByPayment,
  sumNominal,
  type InvoiceJsLine,
} from "./invoiceJs";

const NOV = { year: 2026, month: 11 };

function line(overrides: Partial<InvoiceJsLine> = {}): InvoiceJsLine {
  return {
    dateIso: "2026-11-01",
    toko: "Shopee",
    barang: "Nero Saklar2 Gang & 1 Gang",
    nominal: 80080,
    pembayaran: "Kas Noto",
    ...overrides,
  };
}

describe("invoiceNumber", () => {
  it("INV/JS/MM/YYYY/NNN, NNN minimal 3 digit", () => {
    expect(invoiceNumber(NOV, 1)).toBe("INV/JS/11/2026/001");
    expect(invoiceNumber({ year: 2026, month: 10 }, 54)).toBe("INV/JS/10/2026/054");
    expect(invoiceNumber({ year: 2027, month: 1 }, 1000)).toBe("INV/JS/01/2027/1000");
  });
});

describe("numberInvoices", () => {
  it("nomor berurutan mengikuti urutan baris, mulai dari nomor awal", () => {
    const invoices = numberInvoices([line({ toko: "A" }), line({ toko: "B" }), line({ toko: "C" })], NOV, 54);
    expect(invoices.map((i) => [i.seq, i.number, i.toko])).toEqual([
      [54, "INV/JS/11/2026/054", "A"],
      [55, "INV/JS/11/2026/055", "B"],
      [56, "INV/JS/11/2026/056", "C"],
    ]);
  });
});

describe("formatTanggalPanjang", () => {
  it("tanggal tanpa nol di depan + nama bulan Indonesia", () => {
    expect(formatTanggalPanjang("2026-11-01")).toBe("1 November 2026");
    expect(formatTanggalPanjang("2026-10-27")).toBe("27 Oktober 2026");
    expect(formatTanggalPanjang("2026-08-11")).toBe("11 Agustus 2026");
  });
});

describe("formatRupiah", () => {
  it.each([
    [10000, "Rp 10,000"],
    [13000, "Rp 13,000"],
    [101724.84, "Rp 101,724.84"],
    [1234.5, "Rp 1,234.50"],
    [362073989.84, "Rp 362,073,989.84"],
    [999.999, "Rp 1,000"],
    [0, "Rp 0"],
  ])("%s -> %s", (amount, expected) => {
    expect(formatRupiah(amount)).toBe(expected);
  });
});

describe("invoiceFileName", () => {
  const [inv] = numberInvoices([line()], NOV, 1);

  it("nomor invoice + toko + tanggal singkat", () => {
    expect(invoiceFileName(inv)).toBe("INV-JS-11-2026-001 Shopee 01 Nov.pdf");
  });

  it("karakter terlarang di nama file dibuang, toko panjang dipotong", () => {
    const [odd] = numberInvoices([line({ toko: 'PT A/B: "C"*?', dateIso: "2026-08-03" })], { year: 2026, month: 8 }, 2);
    expect(invoiceFileName(odd)).toBe("INV-JS-08-2026-002 PT A B C 03 Agu.pdf");

    const [long] = numberInvoices([line({ toko: "PT Rumah Mahardika Karsya Sejahtera Abadi Makmur Jaya" })], NOV, 3);
    expect(invoiceFileName(long)).toBe("INV-JS-11-2026-003 PT Rumah Mahardika Karsya Sejahtera Abad 01 Nov.pdf");
  });

  it("toko kosong tidak meninggalkan spasi ganda", () => {
    const [blank] = numberInvoices([line({ toko: "" })], NOV, 4);
    expect(invoiceFileName(blank)).toBe("INV-JS-11-2026-004 01 Nov.pdf");
  });
});

describe("outputNames", () => {
  it("nama file hasil mengikuti bulan sheet", () => {
    expect(outputNames(NOV)).toEqual({
      zip: "Invoice JS - Shile Ballad Nov 2026.zip",
      combined: "Invoice JS - Shile Ballad Nov 2026.pdf",
      ringkasan: "Ringkasan Invoice JS - Shile Ballad Nov 2026.pdf",
      folder: "Invoice JS - Shile Ballad Nov 2026 per invoice",
    });
    expect(outputNames({ year: 2026, month: 8 }).combined).toBe("Invoice JS - Shile Ballad Agu 2026.pdf");
  });
});

describe("recapByPayment & sumNominal", () => {
  const lines = [
    line({ pembayaran: "Kas kecil", nominal: 100000.5 }),
    line({ pembayaran: "Transfer Rek Shille", nominal: 5000000 }),
    line({ pembayaran: "Kas Kecil", nominal: 76724.34 }),
    line({ pembayaran: "", nominal: 1000 }),
  ];

  it("metode dengan ejaan sama (beda huruf besar/kecil) digabung, urut total terbesar", () => {
    expect(recapByPayment(lines)).toEqual([
      { pembayaran: "Transfer Rek Shille", count: 1, total: 5000000 },
      { pembayaran: "Kas kecil", count: 2, total: 176724.84 },
      { pembayaran: "Tanpa keterangan", count: 1, total: 1000 },
    ]);
  });

  it("groupByPayment menyertakan baris tiap kelompok, urut seperti di file", () => {
    const groups = groupByPayment(lines);
    expect(groups.map((g) => [g.key, g.items.map((l) => l.nominal)])).toEqual([
      ["transfer rek shille", [5000000]],
      ["kas kecil", [100000.5, 76724.34]],
      ["", [1000]],
    ]);
  });

  it("jumlah total dibulatkan 2 desimal", () => {
    expect(sumNominal(lines)).toBe(5177724.84);
  });
});
