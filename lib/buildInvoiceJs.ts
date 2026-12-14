import JSZip from "jszip";
import {
  CUSTOMER,
  ISSUER,
  InvoiceJsLine,
  InvoicePeriod,
  invoiceFileName,
  numberInvoices,
  outputNames,
  sumNominal,
} from "./invoiceJs";
import { buildInvoicesPdf } from "./invoiceJsPdf";
import { buildRekapXlsx } from "./rekapInvoiceJsXlsx";
import { buildRingkasanPdf } from "./ringkasanJsPdf";

export interface InvoiceJsRequest {
  period: InvoicePeriod;
  /** nomor urut invoice pertama (NNN) */
  startSeq: number;
  /** transaksi yang ditagihkan, dalam urutan nomor invoice */
  lines: InvoiceJsLine[];
}

export interface InvoiceJsZip {
  buffer: Buffer;
  filename: string;
  invoiceCount: number;
  total: number;
}

/**
 * Satu ZIP berisi: PDF gabungan (tiap invoice mulai halaman baru), PDF ringkasan,
 * Rekap xlsx, dan folder berisi PDF per invoice.
 */
export async function buildInvoiceJsZip(request: InvoiceJsRequest): Promise<InvoiceJsZip> {
  const invoices = numberInvoices(request.lines, request.period, request.startSeq);
  const names = outputNames(request.period);
  const zip = new JSZip();

  zip.file(names.combined, await buildInvoicesPdf(invoices, names.combined.replace(/\.pdf$/, "")));
  zip.file(names.ringkasan, await buildRingkasanPdf(invoices, request.period));
  zip.file(names.rekap, buildRekapXlsx(invoices, request.period));
  const folder = zip.folder(names.folder);
  if (!folder) throw new Error(`Gagal membuat folder ${names.folder} di ZIP.`);
  for (const invoice of invoices) {
    folder.file(invoiceFileName(invoice), await buildInvoicesPdf([invoice], invoice.number));
  }

  const buffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    comment: `Invoice ${ISSUER} kepada ${CUSTOMER}`,
  });
  return { buffer, filename: names.zip, invoiceCount: invoices.length, total: sumNominal(invoices) };
}
