import { formatRupiah, type PaymentGroup } from "@/lib/invoiceJs";
import type { RekapRow } from "@/lib/parseRekapPengeluaran";

type Props = {
  groups: readonly PaymentGroup<RekapRow>[];
  selectedIds: ReadonlySet<string>;
  onToggleGroup: (group: PaymentGroup<RekapRow>) => void;
};

/** Centang per metode pembayaran: semua transaksinya ikut / tidak ikut ditagihkan. */
export default function PaymentFilter({ groups, selectedIds, onToggleGroup }: Props) {
  return (
    <section>
      <div className="block-head">
        <h2 className="block-title">Metode Pembayaran</h2>
      </div>
      <ul className="pay-list">
        {groups.map((group) => {
          const picked = group.items.filter((row) => selectedIds.has(row.id)).length;
          const isPartial = picked > 0 && picked < group.count;
          return (
            <li key={group.key}>
              <label>
                <input
                  type="checkbox"
                  checked={picked === group.count}
                  ref={(el) => {
                    if (el) el.indeterminate = isPartial;
                  }}
                  onChange={() => onToggleGroup(group)}
                />
                <span className="name">{group.pembayaran}</span>
                <span className="count mono">
                  {picked === group.count ? group.count : `${picked}/${group.count}`}
                </span>
                <span className="total mono">{formatRupiah(group.total)}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="field-note">
        Hilangkan centang supaya transaksi dengan metode itu tidak ditagihkan. Nomor invoice
        diurutkan ulang otomatis.
      </p>
    </section>
  );
}
