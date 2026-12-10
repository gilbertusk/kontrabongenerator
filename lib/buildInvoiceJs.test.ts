import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { buildInvoiceJsZip } from "./buildInvoiceJs";
import type { InvoiceJsLine } from "./invoiceJs";
import { pdfPageTexts } from "./pdfText.testutil";

const lines: InvoiceJsLine[] = [
  { dateIso: "2026-11-01", toko: "Shopee", barang: "Nero Saklar", nominal: 80080, pembayaran: "Kas Noto" },
  { dateIso: "2026-11-03", toko: "MAPEI", barang: "Cat/Flinkole Shell", nominal: 400000, pembayaran: "Transfer Rek Shille" },
  { dateIso: "2026-11-05", toko: "JS", barang: "Lakban Bening 12 Roll", nominal: 101724.84, pembayaran: "Kas kecil" },
];

describe("buildInvoiceJsZip", () => {
  it("ZIP berisi PDF gabungan, ringkasan, dan folder PDF per invoice", async () => {
    const { buffer, filename, invoiceCount, total } = await buildInvoiceJsZip({
      period: { year: 2026, month: 11 },
      startSeq: 10,
      lines,
    });
    expect(filename).toBe("Invoice JS - Shile Ballad Nov 2026.zip");
    expect(invoiceCount).toBe(3);
    expect(total).toBe(581804.84);

    const zip = await JSZip.loadAsync(buffer);
    const files = Object.keys(zip.files).filter((name) => !zip.files[name].dir).sort();
    expect(files).toEqual([
      "Invoice JS - Shile Ballad Nov 2026 per invoice/INV-JS-11-2026-010 Shopee 01 Nov.pdf",
      "Invoice JS - Shile Ballad Nov 2026 per invoice/INV-JS-11-2026-011 MAPEI 03 Nov.pdf",
      "Invoice JS - Shile Ballad Nov 2026 per invoice/INV-JS-11-2026-012 JS 05 Nov.pdf",
      "Invoice JS - Shile Ballad Nov 2026.pdf",
      "Ringkasan Invoice JS - Shile Ballad Nov 2026.pdf",
    ]);

    const combined = await zip.file("Invoice JS - Shile Ballad Nov 2026.pdf")!.async("uint8array");
    expect((await PDFDocument.load(combined)).getPageCount()).toBe(3);

    const single = await zip
      .file("Invoice JS - Shile Ballad Nov 2026 per invoice/INV-JS-11-2026-012 JS 05 Nov.pdf")!
      .async("uint8array");
    const [page] = await pdfPageTexts(single);
    expect(page).toContain("No. Invoice: INV/JS/11/2026/012");
    expect(page).toContain("Rp 101,724.84");
  });
});
