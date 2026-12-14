import * as XLSX from "xlsx";
import {
  InvoicePeriod,
  JsInvoice,
  invoiceDate,
  invoiceDescription,
  invoiceFileName,
  periodLabel,
  rincianOf,
  sumNominal,
} from "./invoiceJs";
import { formatRincian } from "./rincianBon";

/**
 * Rekap Invoice JS (xlsx) untuk dicocokkan dengan Excel rekap pengeluaran:
 * satu baris per invoice + baris TOTAL, kolom seperti file rekap contoh.
 * Deskripsi berisi rincian bon ("Nama (qty x harga); ...") kalau ada.
 */

const HEADERS = [
  "No. Invoice",
  "Tanggal",
  "Nama Toko",
  "Deskripsi",
  "Nominal Invoice",
  "Pembayaran",
  "Baris Excel",
  "File PDF",
] as const;
const COLUMN_WIDTHS = [20, 18, 26, 48, 16, 22, 11, 44];
const NOMINAL_COL = HEADERS.indexOf("Nominal Invoice");

const moneyFormat = (n: number) => (Number.isInteger(n) ? "#,##0" : "#,##0.00");

export function buildRekapXlsx(invoices: readonly JsInvoice[], period: InvoicePeriod): Buffer {
  const total = sumNominal(invoices);
  const rows: (string | number)[][] = [
    [...HEADERS],
    ...invoices.map((inv) => [
      inv.number,
      invoiceDate(inv),
      inv.toko,
      rincianOf(inv).length ? formatRincian(rincianOf(inv)) : invoiceDescription(inv),
      inv.nominal,
      inv.pembayaran,
      inv.excelRow ?? "",
      invoiceFileName(inv),
    ]),
    ["TOTAL", "", "", "", total, "", "", ""],
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  rows.slice(1).forEach((row, i) => {
    const cell = sheet[XLSX.utils.encode_cell({ r: i + 1, c: NOMINAL_COL })];
    if (cell) cell.z = moneyFormat(row[NOMINAL_COL] as number);
  });
  sheet["!cols"] = COLUMN_WIDTHS.map((wch) => ({ wch }));

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, `Rekap Invoice ${periodLabel(period)}`);
  return XLSX.write(book, { type: "buffer", bookType: "xlsx", compression: true }) as Buffer;
}
