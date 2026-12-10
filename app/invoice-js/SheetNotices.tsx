import { formatRupiah, periodLabelLong, sumNominal } from "@/lib/invoiceJs";
import type { RekapSheet } from "@/lib/parseRekapPengeluaran";

type Props = {
  sheet: RekapSheet | undefined;
};

/** Hasil pengecekan sheet: total vs baris Total, tanggal dibalik, baris dilewati. */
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
