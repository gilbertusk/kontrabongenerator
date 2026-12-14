import { formatRupiah, isGajiTukang, rincianOf } from "@/lib/invoiceJs";
import type { RekapRow } from "@/lib/parseRekapPengeluaran";
import { formatAngka } from "@/lib/rincianBon";

/** "2026-11-01" -> "01/11/2026" */
function displayDate(dateIso: string): string {
  const [y, m, d] = dateIso.split("-");
  return `${d}/${m}/${y}`;
}

/** Tanggal seperti yang terbaca di Excel sebelum hari & bulannya dibalik. */
function swappedOriginal(dateIso: string): string {
  const [y, m, d] = dateIso.split("-");
  return `${m}/${d}/${y}`;
}

type Props = {
  rows: readonly RekapRow[];
  selectedIds: ReadonlySet<string>;
  /** nomor invoice untuk baris yang dicentang */
  numbers: ReadonlyMap<string, string>;
  isAllSelected: boolean;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
};

/** Barang di bon (kolom Rincian) yang akan jadi baris-baris invoice. */
function RincianList({ row }: { row: RekapRow }) {
  const items = rincianOf(row);
  if (!items.length) return null;
  return (
    <ul className="rincian">
      {items.map((item, i) => {
        const text = `${formatAngka(item.qty)} × ${item.nama}`;
        return (
          <li key={i} title={`${text} @ ${formatRupiah(item.harga)}`}>
            {text}
          </li>
        );
      })}
    </ul>
  );
}

/** Transaksi di sheet bulan terpilih (urut nomor invoice); yang dicentang jadi invoice. */
export default function InvoiceJsTable({
  rows,
  selectedIds,
  numbers,
  isAllSelected,
  onToggle,
  onToggleAll,
}: Props) {
  return (
    <div className="table-wrap">
      <table className="invoices invoice-js">
        <thead>
          <tr>
            <th className="cb">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={onToggleAll}
                aria-label="Pilih semua transaksi"
              />
            </th>
            <th>No. Invoice</th>
            <th>Tanggal</th>
            <th>Toko / Penerima</th>
            <th>Nama Barang</th>
            <th className="num active">Nominal</th>
            <th>Pembayaran</th>
            <th className="excel-row" title="Nomor baris di Excel">
              Baris
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isSelected = selectedIds.has(row.id);
            return (
              <tr key={row.id} className={isSelected ? "" : "off"}>
                <td className="cb">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggle(row.id)}
                    aria-label={`Pilih ${row.toko} ${displayDate(row.dateIso)}`}
                  />
                </td>
                <td className="mono inv-no">{numbers.get(row.id) ?? ""}</td>
                <td className="mono">
                  {displayDate(row.dateIso)}
                  {row.isDateSwapped && (
                    <span
                      className="badge"
                      title={`Di Excel terbaca ${swappedOriginal(row.dateIso)}; hari & bulan dibalik sesuai bulan sheet`}
                    >
                      DIBALIK
                    </span>
                  )}
                  {row.isOutsideMonth && (
                    <span className="badge warn" title="Tanggal ini di luar bulan sheet; cek di Excel">
                      LUAR BULAN
                    </span>
                  )}
                </td>
                <td className="desc" title={row.toko}>
                  {row.toko}
                  {isGajiTukang(row) && (
                    <span className="badge" title="Gaji Tukang dapat nomor invoice paling akhir">
                      GAJI
                    </span>
                  )}
                </td>
                <td className="desc wide">
                  <span title={row.barang}>{row.barang}</span>
                  <RincianList row={row} />
                </td>
                <td className="num mono active">{formatRupiah(row.nominal)}</td>
                <td>{row.pembayaran}</td>
                <td className="excel-row mono">{row.excelRow}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
