import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { cleanText, detectSheetMonth, parseRekapWorkbook } from "./parseRekapPengeluaran";

/** Nomor seri tanggal Excel (seperti yang tersimpan di sel bertipe tanggal). */
function serial(y: number, m: number, d: number): number {
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86_400_000;
}

function workbook(sheets: Record<string, unknown[][]>): Buffer {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  }
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

const HEADER = ["Tanggal", "Nama Toko", "Nama Barang", "Nominal ", "Pembayaran", "Foto Bon", "Keterangan"];
const HEADER_ZH = ["日期", "店铺名称", "商品名称", "金额", "付款方式", "收据照片", "备注"];

const NOV = [
  ["NOVEMBER 2026"],
  HEADER,
  HEADER_ZH,
  ["01/11/2026", "Shopee", "Nero Saklar2 Gang & 1 Gang", 80080, "Kas Noto"],
  ["5/11/2026", "JS", "Lakban", 101724.84000001, "Kas  kecil"],
  ["", "", "", "", ""],
  ["28/11/2026", "Beli Sayur", "Biaya Pembelian Sayur Shille", 180000, "Transfer Rek  Shille"],
  ["Total ", "", "", 362073989.84000003],
];

describe("parseRekapWorkbook", () => {
  it("membaca sheet bulanan: tanggal teks d/m/y, nominal dibulatkan 2 desimal, baris Total", () => {
    const { sheets } = parseRekapWorkbook(workbook({ "Nov 2026": NOV }));
    expect(sheets).toHaveLength(1);
    const nov = sheets[0];
    expect(nov).toMatchObject({ name: "Nov 2026", year: 2026, month: 11, sheetTotal: 362073989.84 });
    expect(nov.rows.map((r) => [r.excelRow, r.dateIso, r.toko, r.nominal, r.pembayaran])).toEqual([
      [4, "2026-11-01", "Shopee", 80080, "Kas Noto"],
      [5, "2026-11-05", "JS", 101724.84, "Kas kecil"],
      [7, "2026-11-28", "Beli Sayur", 180000, "Transfer Rek Shille"],
    ]);
    expect(nov.rows[0].barang).toBe("Nero Saklar2 Gang & 1 Gang");
    expect(nov.rows.every((r) => !r.isDateSwapped && !r.isOutsideMonth)).toBe(true);
    expect(nov.warnings).toEqual([]);
    expect(nov.hasRincianColumn).toBe(false);
  });

  it("tanggal bertipe Date yang hari/bulannya tertukar diperbaiki sesuai bulan sheet", () => {
    const okt = [
      ["Oktober 2026 (2026年10月)"],
      HEADER,
      HEADER_ZH,
      // diketik 02/10/2026, tapi Excel menyimpannya sebagai 10 Februari 2026
      [serial(2026, 2, 10), "Gaji Tukang (工人工资)", "Periode 25 Sep - 02 Okt (周期)", 12474765, "Transfer rekening Jolie (Jolie账户转账)"],
      // tanggal Date yang memang sudah benar
      [serial(2026, 10, 15), "Madura", "Tali", 25000, "Kas Noto"],
      ["31/10/2026", "PT Sinar Laut Abadi (永恒海光有限公司)", "Baut Tanam (预埋螺栓)", 38850, "Kas Noto (Noto现金)"],
    ];
    const [sheet] = parseRekapWorkbook(workbook({ "Okt 2026": okt })).sheets;
    expect(sheet.rows.map((r) => [r.dateIso, r.isDateSwapped, r.toko, r.barang, r.pembayaran])).toEqual([
      ["2026-10-02", true, "Gaji Tukang", "Periode 25 Sep - 02 Okt", "Transfer rekening Jolie"],
      ["2026-10-15", false, "Madura", "Tali", "Kas Noto"],
      ["2026-10-31", false, "PT Sinar Laut Abadi", "Baut Tanam", "Kas Noto"],
    ]);
  });

  it("kolom dicari dari nama header, termasuk sheet yang punya kolom No di depan", () => {
    const sept = [
      ["September 2026 (2026年9月)"],
      ["No", "Tanggal", "Nama ", "Nama Barang", "Nominal ", "Pembayaran", "Status"],
      ["编号", "日期", "名称", "商品名称", "金额", "付款方式", "状态"],
      [1, "02/09/2026", "Kapuk Baja", "Holo Galvanis", 31090000, "Transfer idr 3", "Done"],
      ["TOTAL (合计)", "", "", "", 31090000],
    ];
    const [sheet] = parseRekapWorkbook(workbook({ "Sept 2026": sept })).sheets;
    expect(sheet).toMatchObject({ month: 9, year: 2026, sheetTotal: 31090000 });
    expect(sheet.rows).toHaveLength(1);
    expect(sheet.rows[0]).toMatchObject({ dateIso: "2026-09-02", toko: "Kapuk Baja", nominal: 31090000 });
  });

  it("baris catatan tanpa nominal & baris tanpa tanggal dilewati dengan peringatan", () => {
    const agust = [
      ["Agustus 2026 (2026年8月)"],
      HEADER,
      HEADER_ZH,
      ["20/8/2026", "Wirya", "Listrik & Air", 415213, "Transfer bu liris"],
      ["Invoice Deposit 3 Bulan (3个月押金发票)", "", "", "", ""],
      ["", "Toko Tanpa Tanggal", "Barang", 5000, "Kas"],
      ["21/8/2026", "Toko", "Nominal kosong", "", "Kas"],
    ];
    const [sheet] = parseRekapWorkbook(workbook({ "Agust 2026": agust })).sheets;
    expect(sheet.rows.map((r) => r.excelRow)).toEqual([4]);
    expect(sheet.warnings).toEqual([
      "1 baris catatan tanpa tanggal & nominal dilewati (baris 5).",
      "1 baris bernominal tanpa tanggal yang terbaca dilewati (baris 6).",
      "1 baris bertanggal tanpa nominal dilewati (baris 7).",
    ]);
  });

  it("kolom Rincian (opsional) dibaca jadi daftar barang; yang tidak terbaca diberi peringatan", () => {
    const nov = [
      ["NOVEMBER 2026"],
      [...HEADER, "Rincian (sesuai bon)"],
      ["01/11/2026", "Shopee", "Saklar", 80080, "Kas Noto", "", "", "Nero Saklar 2 Gang (1 x 45.100)\nNero Saklar 1 Gang (1 x 31.980)"],
      ["03/11/2026", "MAPEI", "Flinkote", 400000, "Transfer Rek Shille", "", "", "Flinkote (galon) (2 x 200,000)"],
      ["03/11/2026", "Toko Madura", "Gas", 21000, "Kas Noto"],
      ["04/11/2026", "Parkir", "Parkir", 39000, "Kas Noto", "", "", "Parkir 4-9 Nov"],
    ];
    const [sheet] = parseRekapWorkbook(workbook({ "Nov 2026": nov })).sheets;
    expect(sheet.hasRincianColumn).toBe(true);
    expect(sheet.rows.map((r) => r.items)).toEqual([
      [
        { nama: "Nero Saklar 2 Gang", qty: 1, harga: 45100 },
        { nama: "Nero Saklar 1 Gang", qty: 1, harga: 31980 },
      ],
      [{ nama: "Flinkote (galon)", qty: 2, harga: 200000 }],
      [],
      [],
    ]);
    expect(sheet.warnings).toEqual([
      'Rincian baris 6 tidak terbaca, invoice dibuat 1 baris: "Parkir 4-9 Nov" tidak sesuai format "Nama barang (qty x harga)".',
    ]);
  });

  it("tanggal di luar bulan sheet ditandai, tidak dibuang", () => {
    const rows = [["NOVEMBER 2026"], HEADER, ["15/12/2026", "Toko", "Barang", 1000, "Kas"]];
    const [sheet] = parseRekapWorkbook(workbook({ "Nov 2026": rows })).sheets;
    expect(sheet.rows[0]).toMatchObject({ dateIso: "2026-12-15", isOutsideMonth: true });
  });

  it("sheet gabungan / tanpa bulan / tanpa header dilewati", () => {
    const result = parseRekapWorkbook(
      workbook({
        "Nov 2026": NOV,
        Gabungan: [["Gabungan Agustus - Oktober 2026"], ["Tanggal", "Nama Toko", "Nama Barang", "Nominal "]],
        Catatan: [["apa saja"]],
      })
    );
    expect(result.sheets.map((s) => s.name)).toEqual(["Nov 2026"]);
    expect(result.skippedSheets).toEqual(["Gabungan", "Catatan"]);
  });
});

describe("detectSheetMonth", () => {
  it.each([
    ["Nov 2026", "", { month: 11, year: 2026 }],
    ["Agust 2026", "", { month: 8, year: 2026 }],
    ["Sept 2026", "", { month: 9, year: 2026 }],
    ["Okt 2026", "", { month: 10, year: 2026 }],
    ["Sheet1", "Desember 2026 (2026年12月)", { month: 12, year: 2026 }],
    ["Mei 2027", "", { month: 5, year: 2027 }],
  ])("%s / %s", (name, title, expected) => {
    expect(detectSheetMonth(name, title)).toEqual(expected);
  });

  it("dua bulan atau tanpa tahun = tidak dikenali", () => {
    expect(detectSheetMonth("Gabungan", "Gabungan Agustus - Oktober 2026")).toBeNull();
    expect(detectSheetMonth("November", "")).toBeNull();
  });
});

describe("cleanText", () => {
  it("membuang bagian berhuruf Mandarin dan merapikan spasi", () => {
    expect(cleanText("PT Kapuk Naga Indah (Kapuk美龙有限公司)")).toBe("PT Kapuk Naga Indah");
    expect(cleanText("Lawyer Retention (2026年9月Star律师顾问费) Star")).toBe("Lawyer Retention Star");
    expect(cleanText("Transfer Rek  Shille")).toBe("Transfer Rek Shille");
    expect(cleanText("Kabel Nym 3x2,5 (NYM电缆 3x2.5)")).toBe("Kabel Nym 3x2,5");
    expect(cleanText("Tunggu (sementara)")).toBe("Tunggu (sementara)");
    expect(cleanText("工人工资")).toBe("");
  });
});
