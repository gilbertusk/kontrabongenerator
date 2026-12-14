"use client";

import { useState } from "react";
import {
  parseRekapWorkbook,
  type RekapParseResult,
  type RekapRow,
  type RekapSheet,
} from "@/lib/parseRekapPengeluaran";
import {
  CUSTOMER,
  formatRupiah,
  groupByPayment,
  invoiceNumber,
  orderForInvoicing,
  outputNames,
  sumNominal,
  type InvoiceJsLine,
  type PaymentGroup,
} from "@/lib/invoiceJs";
import { MAX_INVOICES, MAX_SEQ } from "@/lib/invoiceJsRequest";
import Intro from "../Intro";
import AppTopbar from "../AppTopbar";
import FileDrop from "../FileDrop";
import SummaryCallout from "../_internal-use/SummaryCallout";
import GenerateBar from "../_internal-use/GenerateBar";
import { useSelection } from "../_internal-use/useSelection";
import { useGenerateFile } from "../_internal-use/useGenerateFile";
import InvoiceJsTable from "./InvoiceJsTable";
import PaymentFilter from "./PaymentFilter";
import SheetNotices from "./SheetNotices";

/** Nilai yang selalu sama di setiap invoice (tidak bisa diubah di web). */
const FIXED_VALUES = [
  { label: "Ditagihkan kepada", value: CUSTOMER },
  { label: "Isi tabel", value: "Kolom Rincian, atau 1 baris" },
  { label: "Total Tagihan", value: "= Nominal (yang dibayar)" },
  { label: "Gaji Tukang", value: "Nomor paling akhir" },
  { label: "Kertas", value: "Letter" },
  { label: "Isi ZIP", value: "PDF, ringkasan, rekap xlsx" },
];

/** "54" -> 54; kosong / bukan angka / di luar 1..MAX_SEQ -> null. */
function parseStartSeq(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= 1 && n <= MAX_SEQ ? n : null;
}

/** Sheet dengan bulan paling akhir: yang biasanya mau ditagihkan. */
function latestSheet(sheets: readonly RekapSheet[]): RekapSheet | undefined {
  return [...sheets].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month))[0];
}

function findBlocker(
  parsed: RekapParseResult | null,
  sheet: RekapSheet | undefined,
  selectedCount: number,
  startSeq: number | null
): string {
  if (!parsed) return "Belum ada file rekap pengeluaran yang dibaca.";
  if (!sheet) return "Tidak ada sheet rekap bulanan yang terbaca.";
  if (sheet.rows.length === 0) return "Sheet ini tidak punya transaksi.";
  if (selectedCount === 0) return "Belum ada transaksi yang dicentang.";
  if (startSeq === null) return `Nomor awal harus bilangan bulat 1-${MAX_SEQ}.`;
  if (selectedCount > MAX_INVOICES) return `Maksimal ${MAX_INVOICES} invoice sekali generate.`;
  return "";
}

const toLine = ({ dateIso, toko, barang, nominal, pembayaran, excelRow, items }: RekapRow): InvoiceJsLine => ({
  dateIso,
  toko,
  barang,
  nominal,
  pembayaran,
  excelRow,
  ...(items.length > 0 && { items }),
});

export default function InvoiceJsPage() {
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<RekapParseResult | null>(null);
  const [parseError, setParseError] = useState("");
  const [sheetName, setSheetName] = useState("");
  const [startSeqText, setStartSeqText] = useState("1");
  const { selectedIds, toggle, selectOnly } = useSelection();
  const file = useGenerateFile();

  const sheets = parsed?.sheets ?? [];
  const sheet = sheets.find((s) => s.name === sheetName);
  const rows = sheet?.rows ?? [];
  // urutan nomor invoice: belanja sesuai baris Excel, Gaji Tukang paling akhir
  const orderedRows = orderForInvoicing(rows);
  const selectedRows = orderedRows.filter((r) => selectedIds.has(r.id));
  const startSeq = parseStartSeq(startSeqText);
  const numbers = new Map(
    sheet && startSeq !== null
      ? selectedRows.map((r, i) => [r.id, invoiceNumber(sheet, startSeq + i)] as const)
      : []
  );
  const firstNo = numbers.get(selectedRows[0]?.id ?? "");
  const lastNo = numbers.get(selectedRows[selectedRows.length - 1]?.id ?? "");
  const total = sumNominal(selectedRows);
  const isAllSelected = rows.length > 0 && selectedRows.length === rows.length;
  const blocker = findBlocker(parsed, sheet, selectedRows.length, startSeq);

  function chooseSheet(next: RekapSheet | undefined) {
    file.clearMessages();
    setSheetName(next?.name ?? "");
    selectOnly(next?.rows.map((r) => r.id) ?? []);
    setStartSeqText("1");
  }

  async function handleFile(upload: File) {
    setParseError("");
    setFileName(upload.name);
    try {
      const result = parseRekapWorkbook(await upload.arrayBuffer());
      const initial = latestSheet(result.sheets);
      setParsed(result);
      chooseSheet(initial);
      if (!initial) {
        setParseError(
          'Tidak ada sheet rekap bulanan. Nama sheet harus memuat bulan & tahun (mis. "Nov 2026") dan ada kolom Tanggal & Nominal.'
        );
      }
    } catch (e) {
      console.error(e);
      setParsed(null);
      chooseSheet(undefined);
      setParseError("Gagal membaca file. Pastikan ini file .xlsx rekap pengeluaran Shile.");
    }
  }

  function toggleGroup(group: PaymentGroup<RekapRow>) {
    const ids = group.items.map((r) => r.id);
    const isAllPicked = ids.every((id) => selectedIds.has(id));
    const next = new Set(selectedIds);
    ids.forEach((id) => (isAllPicked ? next.delete(id) : next.add(id)));
    selectOnly(next);
  }

  function handleGenerate() {
    if (blocker || !sheet || startSeq === null) {
      file.setErrorMsg(blocker);
      return;
    }
    file.generate(
      "/api/invoice-js",
      { year: sheet.year, month: sheet.month, startSeq, rows: selectedRows.map(toLine) },
      outputNames(sheet).zip,
      "Cek PDF-nya sebelum dicetak atau dikirim ke Shile."
    );
  }

  const rangeText = firstNo && lastNo ? (firstNo === lastNo ? firstNo : `${firstNo} s.d. ${lastNo}`) : "";
  const skipped = parsed?.skippedSheets.length ? `Sheet dilewati: ${parsed.skippedSheets.join(", ")}.` : "";

  return (
    <>
      <Intro />
      <div className="app">
        <AppTopbar active="invoice-js" />

        <div className="workspace">
          <aside className="sidebar">
            <section>
              <FileDrop title="Rekap Pengeluaran Shile" fileName={fileName} onFile={handleFile} />
              {parseError && <p className="helper">{parseError}</p>}
              {skipped && <p className="field-note">{skipped}</p>}
            </section>

            {sheets.length > 0 && (
              <section>
                <div className="block-head">
                  <h2 className="block-title">Detail Invoice</h2>
                </div>
                <div className="form">
                  <div>
                    <label className="field-label" htmlFor="f-sheet">
                      Sheet bulan
                    </label>
                    <select
                      id="f-sheet"
                      value={sheetName}
                      onChange={(e) => chooseSheet(sheets.find((s) => s.name === e.target.value))}
                    >
                      {sheets.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name} ({s.rows.length} transaksi)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="f-start">
                      Nomor urut awal (NNN)
                    </label>
                    <input
                      id="f-start"
                      type="text"
                      inputMode="numeric"
                      value={startSeqText}
                      onChange={(e) => setStartSeqText(e.target.value)}
                    />
                    {rangeText && <p className="field-note mono">{rangeText}</p>}
                  </div>
                </div>
              </section>
            )}

            {rows.length > 0 && (
              <PaymentFilter
                groups={groupByPayment(rows)}
                selectedIds={selectedIds}
                onToggleGroup={toggleGroup}
              />
            )}

            <section>
              <div className="block-head">
                <h2 className="block-title">Nilai Tetap di Invoice</h2>
              </div>
              <dl className="kv">
                {FIXED_VALUES.map(({ label, value }) => (
                  <div key={label} className="kv-row">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <SummaryCallout
              blocker={blocker}
              readyText={`${selectedRows.length} invoice · ${formatRupiah(total)}`}
            />
          </aside>

          <main className="content">
            <SheetNotices sheet={sheet} />

            <div className="content-head">
              <h1>
                Invoice JS
                <span className="tag mono">[{CUSTOMER} : PDF]</span>
              </h1>
              <div className="head-actions">
                <button
                  className="linkbtn strong"
                  onClick={() => selectOnly(rows.map((r) => r.id))}
                  disabled={rows.length === 0 || isAllSelected}
                >
                  Pilih semua
                </button>
                <button
                  className="linkbtn"
                  onClick={() => selectOnly([])}
                  disabled={selectedRows.length === 0}
                >
                  Batalkan semua
                </button>
              </div>
            </div>

            {rows.length > 0 ? (
              <InvoiceJsTable
                rows={orderedRows}
                selectedIds={selectedIds}
                numbers={numbers}
                isAllSelected={isAllSelected}
                onToggle={toggle}
                onToggleAll={() => selectOnly(isAllSelected ? [] : rows.map((r) => r.id))}
              />
            ) : (
              <div className="placeholder">
                {sheet
                  ? "Sheet ini tidak punya transaksi."
                  : "Upload file rekap pengeluaran Shile (.xlsx) untuk membuat invoice JS."}
              </div>
            )}
          </main>
        </div>

        <GenerateBar
          stats={[
            { label: "Terpilih", value: `${selectedRows.length} / ${rows.length} transaksi` },
            { label: "Invoice", value: rangeText ? rangeText.replace(/INV\/JS\/\d+\/\d+\//g, "") : "-" },
            { label: "Total tagihan", value: formatRupiah(total), isTotal: true },
          ]}
          hint="1 transaksi = 1 invoice; barang diambil dari kolom Rincian kalau ada. Gaji Tukang dapat nomor paling akhir. ZIP berisi PDF gabungan, ringkasan, Rekap xlsx, dan PDF per invoice."
          errorMsg={file.errorMsg}
          successMsg={file.successMsg}
          buttonLabel="Generate & Download Invoice (ZIP)"
          isGenerating={file.isGenerating}
          isDisabled={!!blocker}
          onGenerate={handleGenerate}
        />
      </div>
    </>
  );
}
