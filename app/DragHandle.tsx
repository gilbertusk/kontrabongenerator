import type { DragEvent, KeyboardEvent } from "react";

type Props = {
  /** nama baris untuk pembaca layar, mis. "invoice LMN-261100016" */
  label: string;
  draggable: boolean;
  onDragStart: (e: DragEvent<HTMLElement>) => void;
  onDragEnd: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
};

/** Titik-titik 2x3 sebagai pegangan seret. */
const DOTS = [2, 6, 10].flatMap((y) => [2, 6].map((x) => ({ x, y })));

/**
 * Pegangan seret di kiri baris tabel (lihat `useRowDrag`). Sengaja `span`,
 * bukan `button`: Firefox tidak mengizinkan elemen `button` diseret.
 */
export default function DragHandle({ label, ...handlers }: Props) {
  return (
    <span
      role="button"
      tabIndex={0}
      className="drag-handle"
      aria-label={`Pindahkan ${label} (seret, atau tombol panah atas/bawah)`}
      title="Seret untuk memindah baris"
      {...handlers}
    >
      <svg width="8" height="12" viewBox="0 0 8 12" aria-hidden="true">
        {DOTS.map(({ x, y }) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" />
        ))}
      </svg>
    </span>
  );
}
