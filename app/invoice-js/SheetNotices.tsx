import { formatRupiah, periodLabelLong, rowsWithoutRincian, sumNominal } from "@/lib/invoiceJs";
import type { RekapSheet } from "@/lib/parseRekapPengeluaran";

type Props = {
  sheet: RekapSheet | undefined;
};

const MAX_ROWS_LISTED = 10;

function rowList(excelRows: readonly number[]): string {
  const more = excelRows.length > MAX_ROWS_LISTED ? ", dst." : "";
  return excelRows.slice(0, MAX_ROWS_LISTED).join(", ") + more;
}

/** Invoice yang jadi 1 baris karena kolom Rincian tidak ada atau selnya kosong. */
function RincianNotice({ sheet }: { sheet: RekapSheet }) {
  const missing = rowsWithoutRincian(sheet.rows);
  if (missing.length === 0) return null;
  if (!sheet.hasRincianColumn) {
    return (
      <p className="notice alert" role="alert">
        Sheet ini <b>tidak punya kolom Rincian</b>, jadi setiap invoice hanya 1 baris (Nama Barang, Qty 1,
        harga = Nominal). Kalau bon berisi beberapa barang, upload file yang punya kolom Rincian, dengan format{" "}
        <span className="mono">Nama barang (qty x harga)</span>, satu barang per baris di sel.
      </p>
    );
  }
  return (
    <p className="notice alert" role="alert">
      <b>{missing.length} transaksi</b> belum punya Rincian yang terbaca, jadi invoice-nya 1 baris (baris
      Excel {rowList(missing)}).
    </p>
  );
}

/** Hasil pengecekan sheet: Rincian, total vs baris Total, tanggal dibalik, baris dilewati. */
export default function SheetNotices({ sheet }: Props) {
  if (!sheet || sheet.rows.length === 0) return null;

  const readTotal = sumNominal(sheet.rows);
  const swapped = sheet.rows.filter((r) => r.isDateSwapped).length;
  const outside = sheet.rows.filter((r) => r.isOutsideMonth).length;
  const month = periodLabelLong(sheet);
  const isTotalMatch = sheet.sheetTotal === readTotal;
  const hasWarning =
    swapped > 0 || outside > 0 || sheet.warnings.length > 0 || (sheet.sheetTotal !== null && !isTotalMatch);

  return (
    <>
      <RincianNotice sheet={sheet} />
      {isTotalMatch && (
        <p className="notice ok">
          <b>{sheet.rows.length} transaksi</b> terbaca, totalnya{" "}
          <b className="mono">{formatRupiah(readTotal)}</b>, sama dengan baris Total di sheet.
        </p>
      )}
      {hasWarning && (
        <p className="notice">
          {sheet.sheetTotal !== null && !isTotalMatch && (
            <>
              Total transaksi terbaca <b>{formatRupiah(readTotal)}</b>, tapi baris Total di sheet{" "}
              <b>{formatRupiah(sheet.sheetTotal)}</b>. Cek baris yang dilewati.{" "}
            </>
          )}
          {swapped > 0 && (
            <>
              <b>{swapped} tanggal</b> tersimpan di Excel dengan hari & bulan tertukar, sudah
              dibalik sesuai {month} (ditandai DIBALIK).{" "}
            </>
          )}
          {outside > 0 && (
            <>
              <b>{outside} transaksi</b> bertanggal di luar {month} (ditandai LUAR BULAN).{" "}
            </>
          )}
          {sheet.warnings.join(" ")}
        </p>
      )}
    </>
  );
}
