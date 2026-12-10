import { describe, expect, it } from "vitest";
import {
  formatRupiah,
  formatTanggalPanjang,
  groupByPayment,
  invoiceDate,
  invoiceDescription,
  invoiceFileName,
  invoiceNumber,
  invoiceTerbilang,
  isGajiTukang,
  numberInvoices,
  orderForInvoicing,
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
  const file = (overrides: Partial<InvoiceJsLine>, seq = 1, period = NOV) =>
    invoiceFileName(numberInvoices([line(overrides)], period, seq)[0]);

  it("NNN_NamaToko_TanggalBulan.pdf seperti contoh 001_Shopee_01_nov.pdf", () => {
    expect(file({})).toBe("001_Shopee_01_nov.pdf");
    expect(file({ toko: "Bulan Terang Electric", dateIso: "2026-11-30" }, 85)).toBe(
      "085_Bulan_Terang_Electric_30_nov.pdf"
    );
  });

  it("bagian dalam kurung dan tanda baca dibuang, sama seperti nama file contoh", () => {
    expect(file({ toko: "Luxara Indonesia (Tokped)", dateIso: "2026-11-11" }, 37)).toBe(
      "037_Luxara_Indonesia_11_nov.pdf"
    );
    expect(file({ toko: "Mitra 10 (PT Catur Mitra Sejati Sentosa)", dateIso: "2026-11-18" }, 60)).toBe(
      "060_Mitra_10_18_nov.pdf"
    );
    expect(file({ toko: "BBM & Pemeliharaan Kendaraan", dateIso: "2026-11-26" }, 78)).toBe(
      "078_BBM_Pemeliharaan_Kendaraan_26_nov.pdf"
    );
    expect(file({ toko: 'PT. A/B: "C"*?', dateIso: "2026-08-03" }, 2, { year: 2026, month: 8 })).toBe(
      "002_PT_A_B_C_03_agu.pdf"
    );
  });

  it("toko panjang dipotong, toko kosong tidak meninggalkan garis bawah ganda", () => {
    expect(file({ toko: "PT Rumah Mahardika Karsya Sejahtera Abadi Makmur Jaya" }, 3)).toBe(
      "003_PT_Rumah_Mahardika_Karsya_Sejahtera_Abad_01_nov.pdf"
    );
    expect(file({ toko: "" }, 4)).toBe("004_01_nov.pdf");
  });
});

describe("outputNames", () => {
  it("nama file hasil mengikuti bulan sheet", () => {
    expect(outputNames(NOV)).toEqual({
      zip: "Invoice JS - Shile Ballad Nov 2026.zip",
      combined: "Invoice JS - Shile Ballad Nov 2026.pdf",
      ringkasan: "Ringkasan Invoice JS - Shile Ballad Nov 2026.pdf",
      rekap: "Rekap Invoice JS November 2026.xlsx",
      folder: "Invoice JS - Shile Ballad Nov 2026 per invoice",
    });
    expect(outputNames({ year: 2026, month: 8 }).combined).toBe("Invoice JS - Shile Ballad Agu 2026.pdf");
  });
});

describe("Gaji Tukang", () => {
  const gaji = line({
    dateIso: "2026-11-06",
    toko: "Gaji Tukang",
    barang: "Periode 30 Okt 2026 - 06 Nov 2026",
    nominal: 16533263,
  });

  it("dikenali dari Nama Toko, bukan dari kata 'tukang' di tempat lain", () => {
    expect(isGajiTukang(gaji)).toBe(true);
    expect(isGajiTukang(line({ toko: " gaji  tukang " }))).toBe(true);
    expect(isGajiTukang(line({ toko: "Lalamove", barang: "Antar Tukang dari Bal Prepedan Ke pik 2" }))).toBe(false);
    expect(isGajiTukang(line({ toko: "Mitra Bangunan", barang: "Silent Tukang Asam" }))).toBe(false);
  });

  it("orderForInvoicing: belanja dulu sesuai urutan baris, Gaji Tukang di akhir", () => {
    const rows = [
      line({ toko: "A" }),
      { ...gaji, barang: "Periode 1" },
      line({ toko: "B" }),
      { ...gaji, barang: "Periode 2" },
      line({ toko: "C" }),
    ];
    expect(orderForInvoicing(rows).map((r) => (r.toko === "Gaji Tukang" ? r.barang : r.toko))).toEqual([
      "A",
      "B",
      "C",
      "Periode 1",
      "Periode 2",
    ]);
    expect(rows.map((r) => r.toko)).toEqual(["A", "Gaji Tukang", "B", "Gaji Tukang", "C"]);
  });

  it("deskripsi 'Gaji Tukang Periode ...', tanggal 2 digit, terbilang diakhiri Rupiah", () => {
    expect(invoiceDescription(gaji)).toBe("Gaji Tukang Periode 30 Okt 2026 - 06 Nov 2026");
    expect(invoiceDescription({ ...gaji, barang: "Gaji Tukang Periode X" })).toBe("Gaji Tukang Periode X");
    expect(invoiceDate(gaji)).toBe("06 November 2026");
    expect(invoiceTerbilang(gaji)).toBe(
      "Enam Belas Juta Lima Ratus Tiga Puluh Tiga Ribu Dua Ratus Enam Puluh Tiga Rupiah"
    );
  });

  it("invoice belanja tetap: deskripsi Nama Barang, tanggal tanpa nol, terbilang tanpa Rupiah", () => {
    const belanja = line({ dateIso: "2026-11-05", barang: "Lakban Bening 12 Roll", nominal: 101724.84 });
    expect(invoiceDescription(belanja)).toBe("Lakban Bening 12 Roll");
    expect(invoiceDescription(line({ barang: "" }))).toBe("Shopee");
    expect(invoiceDate(belanja)).toBe("5 November 2026");
    expect(invoiceTerbilang(belanja)).toBe(
      "Seratus Satu Ribu Tujuh Ratus Dua Puluh Empat Koma Delapan Empat"
    );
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
