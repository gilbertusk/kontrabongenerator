import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { numberInvoices, type InvoiceJsLine } from "./invoiceJs";
import { buildInvoicesPdf } from "./invoiceJsPdf";
import { buildRingkasanPdf } from "./ringkasanJsPdf";
import { printable, wrapText } from "./pdfDraw";
import { pdfPageTexts } from "./pdfText.testutil";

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

describe("buildInvoicesPdf", () => {
  it("satu halaman Letter per invoice dengan isi seperti contoh invoice JS", async () => {
    const invoices = numberInvoices([line()], NOV, 1);
    const bytes = await buildInvoicesPdf(invoices, "INV/JS/11/2026/001");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    expect(doc.getTitle()).toBe("INV/JS/11/2026/001");

    const [text] = await pdfPageTexts(bytes);
    const lines = text.split("\n");
    for (const expected of [
      "JS",
      "INVOICE",
      "No. Invoice: INV/JS/11/2026/001",
      "Tanggal: 1 November 2026",
      "DITAGIHKAN KEPADA:",
      "SHILE BALLAD",
      "Nero Saklar2 Gang & 1 Gang",
      "TOTAL TAGIHAN",
      "Terbilang: Delapan Puluh Ribu Delapan Puluh",
      "Hormat kami,",
      "Diterima / Disetujui,",
      "(JS)",
      "(SHILE)",
    ]) {
      expect(lines).toContain(expected);
    }
    // Harga Satuan, Jumlah, Total Tagihan
    expect(lines.filter((l) => l === "Rp 80,080")).toHaveLength(3);
    // seperti contoh: nama toko tidak dicetak di bawah deskripsi
    expect(lines).not.toContain("Shopee");
  });

  it("invoice Gaji Tukang: 'Gaji Tukang Periode ...', tanggal 2 digit, terbilang diakhiri Rupiah", async () => {
    const gaji = line({
      dateIso: "2026-11-06",
      toko: "Gaji Tukang",
      barang: "Periode 30 Okt 2026 - 06 Nov 2026",
      nominal: 16533263,
    });
    const [text] = await pdfPageTexts(await buildInvoicesPdf(numberInvoices([gaji], NOV, 86), "gaji"));
    const lines = text.split("\n");
    expect(lines).toContain("No. Invoice: INV/JS/11/2026/086");
    expect(lines).toContain("Tanggal: 06 November 2026");
    expect(lines).toContain("Gaji Tukang Periode 30 Okt 2026 - 06 Nov 2026");
    expect(lines).toContain(
      "Terbilang: Enam Belas Juta Lima Ratus Tiga Puluh Tiga Ribu Dua Ratus Enam Puluh Tiga Rupiah"
    );
    expect(lines.filter((l) => l === "Rp 16,533,263")).toHaveLength(3);
  });

  it("beberapa invoice = beberapa halaman, masing-masing dengan nomornya", async () => {
    const invoices = numberInvoices([line(), line({ toko: "MAPEI" }), line({ toko: "Visa" })], NOV, 7);
    const texts = await pdfPageTexts(await buildInvoicesPdf(invoices, "gabungan"));
    expect(texts).toHaveLength(3);
    expect(texts.map((t) => t.match(/INV\/JS\/11\/2026\/\d+/)?.[0])).toEqual([
      "INV/JS/11/2026/007",
      "INV/JS/11/2026/008",
      "INV/JS/11/2026/009",
    ]);
  });

  it("deskripsi panjang dipecah jadi beberapa baris, huruf di luar font diganti ?", async () => {
    const barang =
      "Biaya Lembur Supir & Kenek Saat Pengantaran 4 jam dan Penjemputan 1 Jam (per jam 25.000) ≥ ✓";
    const [text] = await pdfPageTexts(await buildInvoicesPdf(numberInvoices([line({ barang })], NOV, 1), "x"));
    const lines = text.split("\n");
    // baris deskripsi digambar berurutan, lalu Qty "1"
    const first = lines.findIndex((l) => l.startsWith("Biaya"));
    const descLines = lines.slice(first, lines.indexOf("1", first));
    expect(descLines.length).toBeGreaterThan(1);
    expect(descLines.join(" ")).toBe(barang.replace("≥", "?").replace("✓", "?"));
  });
});

describe("buildRingkasanPdf", () => {
  const lines = Array.from({ length: 89 }, (_, i) =>
    line({
      toko: `Toko ${i + 1}`,
      nominal: i === 8 ? 101724.84 : 10000,
      pembayaran: i % 3 === 0 ? "Transfer Rek Shille" : "Kas Noto",
      dateIso: `2026-11-${String((i % 30) + 1).padStart(2, "0")}`,
    })
  );
  const invoices = numberInvoices(lines, NOV, 1);

  it("total, rekap per metode, daftar semua invoice, dan tanda tangan", async () => {
    const texts = await pdfPageTexts(await buildRingkasanPdf(invoices, NOV));
    expect(texts.length).toBeGreaterThan(1);
    const all = texts.join("\n").split("\n");

    expect(all).toContain("RINGKASAN INVOICE JS");
    expect(all).toContain("Periode November 2026 · ditagihkan kepada SHILE BALLAD");
    expect(all).toContain("Rp 981,724.84");
    expect(all).toContain("89 invoice: INV/JS/11/2026/001 s.d. INV/JS/11/2026/089");
    expect(all).toContain("Transfer Rek Shille");
    expect(all).toContain("Kas Noto");
    for (const inv of invoices) expect(all).toContain(inv.number);
    expect(all).toContain("(JS)");
    expect(all).toContain("(SHILE)");
    // header daftar diulang di setiap halaman yang memuat daftar + nomor halaman
    const listPages = texts.filter((t) => t.includes("INV/JS/11/2026/050") || t.includes("INV/JS/11/2026/089"));
    expect(listPages.length).toBeGreaterThan(0);
    for (const page of listPages) expect(page.split("\n")).toContain("No. Invoice");
    texts.forEach((t, i) => expect(t).toContain(`Halaman ${i + 1} dari ${texts.length}`));
  });
});

describe("pdfDraw helpers", () => {
  it("wrapText memecah per kata dan memotong kata yang terlalu panjang", () => {
    const measure = (s: string) => s.length;
    expect(wrapText("satu dua tiga empat", measure, 9)).toEqual(["satu dua", "tiga", "empat"]);
    expect(wrapText("abcdefghijkl", measure, 5)).toEqual(["abcde", "fghij", "kl"]);
    expect(wrapText("", measure, 5)).toEqual([""]);
  });

  it("printable mengganti huruf yang tidak ada di font standar", async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    expect(printable(font, "Kabel 3x2,5 – 10m² “ok” 工人 ✓\nbaru")).toBe("Kabel 3x2,5 – 10m² “ok” ?? ? baru");
  });
});
