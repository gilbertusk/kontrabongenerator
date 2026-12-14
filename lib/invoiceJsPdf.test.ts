import { PDFDocument, StandardFonts } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { numberInvoices, type InvoiceJsLine } from "./invoiceJs";
import { buildInvoicesPdf } from "./invoiceJsPdf";
import { buildRingkasanPdf } from "./ringkasanJsPdf";
import { printable, wrapText } from "./pdfDraw";
import { pdfPageTexts, pdfTextItems } from "./pdfText.testutil";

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
    // Harga Satuan, Jumlah, Total Tagihan; dua spasi setelah "Rp" seperti contoh
    expect(lines.filter((l) => l === "Rp  80,080")).toHaveLength(3);
    // seperti contoh: nama toko tidak dicetak di bawah deskripsi
    expect(lines).not.toContain("Shopee");
  });

  it("tata letak sama dengan contoh Invoice_JS_November_2026_semua.pdf (INV 001)", async () => {
    const shopee = line({
      items: [
        { nama: "Nero Saklar Casa X2 X21021 Grey (Saklar Double / Saklar Seri / Saklar 2 Gang)", qty: 1, harga: 45100 },
        { nama: "Nero Saklar Casa X2 X21011 Grey (Saklar Tunggal / Saklar Engkel / Saklar 1 Gang)", qty: 1, harga: 31980 },
      ],
    });
    const [items] = await pdfTextItems(await buildInvoicesPdf(numberInvoices([shopee], NOV, 1), "x"));
    // [teks, ukuran font, tepi kiri, garis dasar dari atas] diukur dari PDF contoh
    const expected: [string, number, number, number][] = [
      ["JS", 50, 25.9, 72.7],
      ["INVOICE", 18, 489.5, 43.7],
      ["No. Invoice: INV/JS/11/2026/001", 10, 419.5, 62.8],
      ["Tanggal: 1 November 2026", 10, 443.4, 80.2],
      ["DITAGIHKAN KEPADA:", 10, 20.4, 123.7],
      ["SHILE BALLAD", 12, 20.7, 138.9],
      ["No.", 10, 24.1, 172.4],
      ["Deskripsi", 10, 151.1, 172.4],
      ["Qty", 10, 326.5, 172.4],
      ["Harga Satuan", 10, 384.4, 172.4],
      ["Jumlah", 10, 497.8, 172.4],
      ["Nero Saklar Casa X2 X21021 Grey (Saklar Double /", 10, 48.6, 198.3],
      ["Saklar Seri / Saklar 2 Gang)", 10, 48.6, 210.3],
      ["1", 10, 30.2, 204.3],
      ["1", 10, 332.9, 204.3],
      ["Rp  45,100", 10, 414.2, 204.3],
      ["Rp  45,100", 10, 515.7, 204.3],
      ["Nero Saklar Casa X2 X21011 Grey (Saklar Tunggal /", 10, 48.6, 239.3],
      ["Saklar Engkel / Saklar 1 Gang)", 10, 48.6, 251.3],
      ["2", 10, 30.2, 245.3],
      ["Rp  31,980", 10, 414.2, 245.3],
      ["Rp  31,980", 10, 515.7, 245.3],
      ["TOTAL TAGIHAN", 10, 20.4, 273.5],
      ["Rp  80,080", 10, 515.1, 273.5],
      ["Terbilang: Delapan Puluh Ribu Delapan Puluh", 10, 20.4, 312.2],
    ];
    const near = (a: number, b: number) => Math.abs(a - b) < 0.15;
    for (const [text, size, x, top] of expected) {
      const found = items.some((it) => it.text === text && it.size === size && near(it.x, x) && near(it.top, top));
      expect(found, `${text} @ ${x},${top}`).toBe(true);
    }
    for (const [text, top] of [["Hormat kami,", 356.2], ["Diterima / Disetujui,", 356.2], ["(JS)", 472.3], ["(SHILE)", 472.3]] as const) {
      expect(items.some((it) => it.text === text && near(it.top, top)), text).toBe(true);
    }
  });

  it("rincian yang tidak muat dengan baris biasa dirapatkan supaya tetap 1 halaman (seperti INV 064 contoh)", async () => {
    const ac = (nama: string, qty: number, harga: number) => ({ nama, qty, harga });
    const items = [
      ac("AC Indoor MCD-48CRDN2 (unit)", 6, 6900000),
      ac("AC Outdoor MOUD-48CRDN2 (unit)", 6, 14950000),
      ac("T-MBQ4-04A1 (unit)", 6, 1150000),
      ac('Insulated Copper Tube 3/8", 5/8" (meter)', 70, 270000),
      ac("Cable for Connecting Indoor and Outdoor Units 4x2.5 mm2 (meter)", 82, 65000),
      ac("PVC Tape (roll)", 30, 22000),
      ac("PVC Drain Pipe DN20 (meter)", 40, 46000),
      ac("PVC Drain Pipe DN25 (meter)", 25, 46000),
      ac("Galvanized Threaded Rod (pcs)", 6, 200000),
      ac("Supplement Refrigerant (pcs)", 6, 250000),
      ac("Drilling Holes and Cutting Grooves (kali)", 6, 150000),
      ac("Material Freight", 1, 1000000),
    ];
    const pages = await pdfTextItems(
      await buildInvoicesPdf(numberInvoices([line({ nominal: 189232800, items })], NOV, 64), "x")
    );
    expect(pages).toHaveLength(1);
    const at = (text: string, x: number, top: number) =>
      pages[0].some((it) => it.text === text && Math.abs(it.x - x) < 0.15 && Math.abs(it.top - top) < 0.15);
    // garis dasar diukur dari halaman 64 PDF contoh
    expect(at("AC Indoor MCD-48CRDN2 (unit)", 48.6, 193.3)).toBe(true);
    expect(at("AC Outdoor MOUD-48CRDN2 (unit)", 48.6, 213.3)).toBe(true);
    expect(at("Cable for Connecting Indoor and Outdoor Units 4x2.5", 48.6, 273.3)).toBe(true);
    expect(at("mm2 (meter)", 48.6, 285.3)).toBe(true);
    expect(at("82", 330.1, 279.3)).toBe(true);
    expect(at("Rp  5,330,000", 501.8, 279.3)).toBe(true);
    expect(at("Material Freight", 48.6, 425.3)).toBe(true);
    expect(at("TOTAL TAGIHAN", 20.4, 443.5)).toBe(true);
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
    expect(lines.filter((l) => l === "Rp  16,533,263")).toHaveLength(3);
  });

  it("rincian bon: satu baris per barang (qty & harga asli), Total Tagihan tetap Nominal", async () => {
    const shopee = line({
      nominal: 80080,
      items: [
        { nama: "Nero Saklar 2 Gang", qty: 1, harga: 45100 },
        { nama: "Kabel NYAF 4 mm (meter)", qty: 12, harga: 21900 },
        { nama: "Karton (kg)", qty: 147.7, harga: 2500 },
      ],
    });
    const [text] = await pdfPageTexts(await buildInvoicesPdf(numberInvoices([shopee], NOV, 1), "x"));
    const lines = text.split("\n");
    expect(lines).toEqual(expect.arrayContaining(["1", "2", "3", "12", "147.7"]));
    expect(lines).toEqual(expect.arrayContaining(["Nero Saklar 2 Gang", "Kabel NYAF 4 mm (meter)", "Karton (kg)"]));
    expect(lines.filter((l) => l === "Rp  45,100")).toHaveLength(2);
    expect(lines).toEqual(expect.arrayContaining(["Rp  21,900", "Rp  262,800", "Rp  2,500", "Rp  369,250"]));
    // Total Tagihan = yang dibayar, bukan jumlah baris barang
    expect(lines.filter((l) => l === "Rp  80,080")).toHaveLength(1);
    expect(lines).toContain("Terbilang: Delapan Puluh Ribu Delapan Puluh");
    expect(lines).not.toContain("Nero Saklar2 Gang & 1 Gang");
  });

  it("rincian yang tidak muat satu halaman berlanjut ke halaman berikutnya", async () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ nama: `Barang nomor ${i + 1}`, qty: 1, harga: 1000 }));
    const bytes = await buildInvoicesPdf(numberInvoices([line({ nominal: 40000, items })], NOV, 7), "x");
    const pages = await pdfPageTexts(bytes);
    expect(pages.length).toBeGreaterThan(1);
    const last = pages[pages.length - 1].split("\n");
    expect(pages[0]).not.toContain("TOTAL TAGIHAN");
    expect(last).toEqual(expect.arrayContaining(["TOTAL TAGIHAN", "Rp  40,000", "(SHILE)", "Barang nomor 40"]));
    expect(last).toContain("No. Invoice: INV/JS/11/2026/007 (lanjutan)");
    expect(last).toContain("Deskripsi");
    const all = pages.join("\n").split("\n");
    expect(all.filter((l) => /^Barang nomor \d+$/.test(l))).toHaveLength(40);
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
