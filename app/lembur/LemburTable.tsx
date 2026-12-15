"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { dayName, dayOfMonth, hoursKey, shortDate, sumJam, type RekapLemburRow } from "@/lib/lembur";
import { formatJam, parseJamInput } from "@/lib/lemburKoreksi";
import LemburRow, { buildView, cellText, type Move } from "./LemburRow";

type Props = {
  rows: readonly RekapLemburRow[];
  dates: readonly string[];
  libur: ReadonlySet<string>;
  hours: ReadonlyMap<string, number>;
  mesin: ReadonlyMap<string, number>;
  koreksi: ReadonlyMap<string, number>;
  /** pencarian / "Hanya yang lembur" aktif: baris TOTAL hanya menjumlah yang tampil */
  isFiltered: boolean;
  onKoreksi: (key: string, jam: number) => void;
};

type Cell = { id: string; col: number };

const TOTAL_HEADERS = [
  { label: "Kerja", title: "Total jam lembur hari kerja (MASTER LEMBUR)" },
  { label: "Libur", title: "Total jam lembur hari libur (masuk penuh ke Rekap Normal)" },
  { label: "Normal", title: "Rekap Normal, bagian hari kerja" },
  { label: "4 Jam", title: "Rekap 4 Jam (hari kerja saja)" },
];

/** Sel tujuan tombol panah / Home / End; null = bukan tombol navigasi atau sudah di tepi. */
function nextCell(key: string, row: number, col: number, rowCount: number, colCount: number): [number, number] | null {
  const target: Record<string, [number, number]> = {
    ArrowUp: [row - 1, col],
    ArrowDown: [row + 1, col],
    ArrowLeft: [row, col - 1],
    ArrowRight: [row, col + 1],
    Home: [row, 0],
    End: [row, colCount - 1],
  };
  const next = target[key];
  if (!next) return null;
  const [r, c] = next;
  return r >= 0 && r < rowCount && c >= 0 && c < colCount ? next : null;
}

/**
 * Tabel karyawan x tanggal. Satu sel saja yang masuk urutan Tab; pindah sel
 * dengan panah, Enter / klik untuk mengubah angka.
 */
export default function LemburTable(props: Props) {
  const { rows, dates, libur, isFiltered } = props;
  const [editing, setEditing] = useState<Cell | null>(null);
  const [active, setActive] = useState<Cell | null>(null);
  const [inputError, setInputError] = useState("");
  const tableRef = useRef<HTMLTableElement>(null);
  const focusAfter = useRef<Cell | null>(null);
  // nilai terbaru untuk callback yang identitasnya tetap (supaya memo baris bekerja)
  const latest = useRef({ rows, dates, onKoreksi: props.onKoreksi });
  useEffect(() => {
    latest.current = { rows, dates, onKoreksi: props.onKoreksi };
  });

  const focusCell = useCallback((cell: Cell) => {
    tableRef.current
      ?.querySelector<HTMLButtonElement>(`button[data-id="${CSS.escape(cell.id)}"][data-col="${cell.col}"]`)
      ?.focus();
  }, []);

  useEffect(() => {
    const target = focusAfter.current;
    if (!target || editing) return;
    focusAfter.current = null;
    focusCell(target);
  }, [editing, focusCell]);

  const onCellClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    const { id, col } = e.currentTarget.dataset;
    if (id === undefined || col === undefined) return;
    setActive({ id, col: Number(col) });
    setEditing({ id, col: Number(col) });
  }, []);

  const onCommit = useCallback((id: string, col: number, text: string, move: Move) => {
    const { rows: shown, dates: days, onKoreksi } = latest.current;
    const jam = parseJamInput(text);
    if (jam === null) {
      setInputError(`"${text.trim()}" bukan jam yang valid, jadi sel tidak diubah. Isi 0-24, mis. 2, 2,5, atau 2:30.`);
      if (move === "down") return false;
      setEditing(null);
      return true;
    }
    setInputError("");
    onKoreksi(hoursKey(id, days[col]), jam);
    const next = move === "down" ? shown[shown.findIndex((r) => r.employee.id === id) + 1] : undefined;
    const target = next ? { id: next.employee.id, col } : { id, col };
    setActive(target);
    if (move === "down" && !next) focusAfter.current = target;
    setEditing(next ? target : null);
    return true;
  }, []);

  const onCancel = useCallback((id: string, col: number) => {
    focusAfter.current = { id, col };
    setInputError("");
    setActive({ id, col });
    setEditing(null);
  }, []);

  const onGridKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTableSectionElement>) => {
      const button = e.target;
      if (!(button instanceof HTMLButtonElement) || !button.classList.contains("jam")) return;
      const { rows: shown, dates: days } = latest.current;
      const row = shown.findIndex((r) => r.employee.id === button.dataset.id);
      const next = nextCell(e.key, row, Number(button.dataset.col), shown.length, days.length);
      if (!next) return;
      e.preventDefault();
      const cell = { id: shown[next[0]].employee.id, col: next[1] };
      setActive(cell);
      focusCell(cell);
    },
    [focusCell]
  );

  const views = rows.map((row) => buildView(row, props));
  const liburMask = dates.map((d) => (libur.has(d) ? "1" : "0")).join("");
  const columnTotals = dates.map((_, col) => sumJam(views.map((v) => v.cells[col])));
  const grand = [0, 1, 2, 3].map((i) => sumJam(rows.map((r) => sumJam([r.kerja, r.libur, r.normal, r.empatJam][i]))));
  const tabStop = active && rows.some((r) => r.employee.id === active.id) ? active : { id: rows[0]?.employee.id, col: 0 };

  return (
    <>
      {inputError && (
        <p className="notice alert" role="alert">
          {inputError}
        </p>
      )}
      <div className="table-wrap">
        <table
          ref={tableRef}
          className="invoices lembur"
          aria-label="Jam lembur per karyawan per tanggal. Pindah sel dengan panah, Enter untuk mengubah angka."
        >
          <thead>
            <tr>
              <th className="nik">Nik</th>
              <th className="nama">Nama</th>
              <th className="dept">Dept.</th>
              {dates.map((d) => (
                <th
                  key={d}
                  className={`d${libur.has(d) ? " libur" : ""}`}
                  title={`${dayName(d)} ${shortDate(d)}${libur.has(d) ? " (hari libur)" : ""}`}
                >
                  {dayOfMonth(d)}
                  <small>{dayName(d)}</small>
                </th>
              ))}
              {TOTAL_HEADERS.map(({ label, title }, i) => (
                <th key={label} className={`tot t${i}`} title={title}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody onKeyDown={onGridKeyDown}>
            {views.map((view) => {
              const { id } = view.row.employee;
              return (
                <LemburRow
                  key={id}
                  view={view}
                  dates={dates}
                  liburMask={liburMask}
                  editingCol={editing?.id === id ? editing.col : -1}
                  activeCol={tabStop.id === id ? tabStop.col : -1}
                  onCellClick={onCellClick}
                  onCommit={onCommit}
                  onCancel={onCancel}
                />
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="nik" />
              <td className="nama" title={isFiltered ? "Jumlah karyawan yang tampil saja" : undefined}>
                {isFiltered ? "TOTAL (yang tampil)" : "TOTAL"}
              </td>
              <td className="dept" />
              {columnTotals.map((jam, col) => (
                <td key={dates[col]} className={`d mono${liburMask[col] === "1" ? " libur" : ""}`}>
                  {cellText(jam)}
                </td>
              ))}
              {grand.map((jam, i) => (
                <td key={i} className={`tot t${i} mono`}>
                  {formatJam(jam)}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
