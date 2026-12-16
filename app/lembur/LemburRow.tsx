"use client";

import { memo, useRef } from "react";
import { dayName, hoursKey, shortDate, sumJam, type RekapLemburRow } from "@/lib/lembur";
import { formatJam } from "@/lib/lemburKoreksi";

export type Move = "down" | null;

export interface RowView {
  row: RekapLemburRow;
  /** jam per tanggal (urut kalender) setelah koreksi */
  cells: number[];
  /** jam per tanggal dari data mesin */
  mesin: number[];
  edited: boolean[];
  /** penanda perubahan untuk memo baris */
  sig: string;
}

export interface CellSources {
  dates: readonly string[];
  hours: ReadonlyMap<string, number>;
  mesin: ReadonlyMap<string, number>;
  koreksi: ReadonlyMap<string, number>;
}

export const cellText = (jam: number) => (jam ? formatJam(jam) : "");

export function buildView(row: RekapLemburRow, { dates, hours, mesin, koreksi }: CellSources): RowView {
  const keys = dates.map((d) => hoursKey(row.employee.id, d));
  const cells = keys.map((k) => hours.get(k) ?? 0);
  const edited = keys.map((k) => koreksi.has(k));
  const totals = [row.kerja, row.libur, row.normal, row.empatJam].map(sumJam);
  const sig = [row.employee.nama, row.employee.dept, cells.join(","), edited.map(Number).join(""), totals.join(",")].join("|");
  return { row, cells, mesin: keys.map((k) => mesin.get(k) ?? 0), edited, sig };
}

type JamInputProps = {
  initial: number;
  label: string;
  onCommit: (text: string, move: Move) => boolean;
  onCancel: () => void;
};

/** Kotak isian satu sel. Enter = simpan & turun, Esc = batal, klik di luar = simpan. */
function JamInput({ initial, label, onCommit, onCancel }: JamInputProps) {
  const doneRef = useRef(false);
  function finish(run: () => boolean) {
    if (doneRef.current) return;
    doneRef.current = run();
  }
  return (
    <input
      className="jam-input mono"
      autoFocus
      inputMode="decimal"
      aria-label={label}
      defaultValue={cellText(initial)}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(() => onCommit(e.currentTarget.value, "down"));
        } else if (e.key === "Escape") {
          finish(() => (onCancel(), true));
        }
      }}
      onBlur={(e) => finish(() => (onCommit(e.currentTarget.value, null), true))}
    />
  );
}

function cellLabel(nama: string, dateIso: string, jam: number, mesin: number, isEdited: boolean): string {
  const base = `${nama}, ${dayName(dateIso)} ${shortDate(dateIso)}`;
  if (!isEdited) return `${base}: ${jam ? `${formatJam(jam)} jam` : "tidak lembur"}`;
  return `${base}: dikoreksi jadi ${formatJam(jam)} jam (data mesin ${formatJam(mesin)} jam)`;
}

type RowProps = {
  view: RowView;
  dates: readonly string[];
  liburMask: string;
  /** kolom yang sedang diisi di baris ini; -1 = tidak ada */
  editingCol: number;
  /** satu-satunya sel yang bisa dicapai dengan Tab (navigasi panah); -1 = tidak di baris ini */
  activeCol: number;
  onCellClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onCommit: (id: string, col: number, text: string, move: Move) => boolean;
  onCancel: (id: string, col: number) => void;
};

function LemburRowView({ view, dates, liburMask, editingCol, activeCol, onCellClick, onCommit, onCancel }: RowProps) {
  const { row, cells, mesin, edited } = view;
  const { id, nama, dept } = row.employee;
  return (
    <tr>
      <td className="nik mono">{id}</td>
      <td className="nama" title={nama}>
        {nama}
      </td>
      <td className="dept" title={dept}>
        {dept}
      </td>
      {cells.map((jam, col) => {
        const cls = `d${liburMask[col] === "1" ? " libur" : ""}${edited[col] ? " edited" : ""}`;
        const label = cellLabel(nama, dates[col], jam, mesin[col], edited[col]);
        return (
          <td key={dates[col]} className={cls}>
            {editingCol === col ? (
              <JamInput
                initial={jam}
                label={label}
                onCommit={(text, move) => onCommit(id, col, text, move)}
                onCancel={() => onCancel(id, col)}
              />
            ) : (
              <button
                type="button"
                className="jam mono"
                data-id={id}
                data-col={col}
                tabIndex={activeCol === col ? 0 : -1}
                aria-label={label}
                title={label}
                onClick={onCellClick}
              >
                {cellText(jam)}
              </button>
            )}
          </td>
        );
      })}
      {[row.kerja, row.libur, row.normal, row.empatJam].map((values, i) => (
        <td key={i} className={`tot t${i} mono`}>
          {formatJam(sumJam(values))}
        </td>
      ))}
    </tr>
  );
}

/** Satu baris karyawan; digambar ulang hanya kalau isinya berubah. */
const LemburRow = memo(
  LemburRowView,
  (a, b) =>
    a.view.sig === b.view.sig &&
    a.editingCol === b.editingCol &&
    a.activeCol === b.activeCol &&
    a.liburMask === b.liburMask &&
    a.dates === b.dates &&
    a.onCellClick === b.onCellClick &&
    a.onCommit === b.onCommit &&
    a.onCancel === b.onCancel
);

export default LemburRow;
