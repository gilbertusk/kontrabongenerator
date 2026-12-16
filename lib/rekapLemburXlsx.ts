import * as XLSX from "xlsx";
import { RekapLembur, RekapLemburRow, dayOfMonth, periodLabel, sumJam } from "./lembur";

/**
 * File hasil menu Rekap Lembur: MASTER LEMBUR, REKAP LEMBUR NORMAL, dan
 * REKAP LEMBUR 4 JAM dengan tata letak seperti spreadsheet lembur:
 * Nik | Nama | Dept. | tanggal hari kerja... | Total | (kosong) |
 * tanggal hari libur... | Total, lalu baris TOTAL di bawah karyawan terakhir.
 * Isinya angka (bukan rumus); jam 0 dibiarkan kosong.
 */

export const LEMBUR_SHEETS = {
  master: "MASTER LEMBUR",
  normal: "REKAP LEMBUR NORMAL",
  empatJam: "REKAP LEMBUR 4 JAM",
} as const;

const FIRST_DATE_COL = 3;
const WIDTHS = { nik: 10, nama: 30, dept: 24, date: 5, total: 7, spacer: 3 };

type Cell = string | number;

interface Block {
  title: string;
  dates: readonly string[];
  values: (row: RekapLemburRow) => number[];
}

/** Nik angka (No. ID mesin) ditulis sebagai angka seperti di spreadsheet; "00123" tetap teks. */
function nikCell(id: string): Cell {
  return /^\d{1,15}$/.test(id) && String(Number(id)) === id ? Number(id) : id;
}

function blankZero(n: number): Cell {
  return n === 0 ? "" : n;
}

function buildSheet(rekap: RekapLembur, blocks: readonly Block[]): XLSX.WorkSheet {
  const used = blocks.filter((b) => b.dates.length > 0);
  const titleRow: Cell[] = ["", "", ""];
  const headerRow: Cell[] = ["Nik", "Nama", "Dept."];
  const totalRow: Cell[] = ["", "", ""];
  const bodyRows: Cell[][] = rekap.rows.map((r) => [nikCell(r.employee.id), r.employee.nama, r.employee.dept]);
  const merges: XLSX.Range[] = [];
  const widths = [WIDTHS.nik, WIDTHS.nama, WIDTHS.dept];
  const totalRowIndex = bodyRows.length + 2;

  used.forEach((block, i) => {
    if (i > 0) {
      [titleRow, headerRow, totalRow, ...bodyRows].forEach((row) => row.push(""));
      widths.push(WIDTHS.spacer);
    }
    const start = titleRow.length;
    const totalCol = start + block.dates.length;
    titleRow.push(block.title, ...Array(block.dates.length).fill(""));
    headerRow.push(...block.dates.map(dayOfMonth), "Total");
    widths.push(...block.dates.map(() => WIDTHS.date), WIDTHS.total);

    let grandTotal = 0;
    rekap.rows.forEach((r, k) => {
      const values = block.values(r);
      const total = sumJam(values);
      grandTotal += total;
      bodyRows[k].push(...values.map(blankZero), total);
    });
    totalRow.push("TOTAL", ...Array(block.dates.length - 1).fill(""), sumJam([grandTotal]));

    merges.push({ s: { r: 0, c: start }, e: { r: 0, c: totalCol } });
    if (block.dates.length > 1) {
      merges.push({ s: { r: totalRowIndex, c: start }, e: { r: totalRowIndex, c: totalCol - 1 } });
    }
  });

  const sheet = XLSX.utils.aoa_to_sheet([titleRow, headerRow, ...bodyRows, totalRow]);
  sheet["!merges"] = merges;
  sheet["!cols"] = widths.map((wch) => ({ wch }));
  return sheet;
}

/** Excel 3 sheet (MASTER, REKAP NORMAL, REKAP 4 JAM) dari rekap lembur. */
export function buildRekapLemburXlsx(rekap: RekapLembur): ArrayBuffer {
  const kerja = (values: (r: RekapLemburRow) => number[]): Block => ({
    title: "Hari Kerja",
    dates: rekap.kerjaDates,
    values,
  });
  const libur: Block = { title: "Hari Libur", dates: rekap.liburDates, values: (r) => r.libur };

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, buildSheet(rekap, [kerja((r) => r.kerja), libur]), LEMBUR_SHEETS.master);
  XLSX.utils.book_append_sheet(book, buildSheet(rekap, [kerja((r) => r.normal), libur]), LEMBUR_SHEETS.normal);
  XLSX.utils.book_append_sheet(book, buildSheet(rekap, [kerja((r) => r.empatJam)]), LEMBUR_SHEETS.empatJam);
  return XLSX.write(book, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer;
}

/** "Rekap Lembur 24 Okt - 23 Nov 2026.xlsx" */
export function rekapLemburFileName(dates: readonly string[]): string {
  return `Rekap Lembur ${periodLabel(dates)}.xlsx`;
}
