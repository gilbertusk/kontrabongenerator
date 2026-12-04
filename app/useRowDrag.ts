import { useState } from "react";
import type { DragEvent, KeyboardEvent } from "react";
import type { DropPosition, DropTarget } from "@/lib/orderRows";

/**
 * Seret-lepas baris tabel lewat pegangan di kiri baris (drag & drop HTML5),
 * plus tombol panah atas/bawah saat pegangannya difokus. `ids` = urutan baris
 * yang sedang tampil; `onMove` dipanggil saat baris dilepas di posisi baru.
 */
export function useRowDrag(
  ids: readonly string[],
  onMove: (id: string, target: DropTarget) => void
) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  function reset() {
    setDragId(null);
    setDropTarget(null);
  }

  /** Panah atas/bawah: tukar dengan baris di atas/bawahnya. */
  function nudge(id: string, step: -1 | 1) {
    const neighbour = ids[ids.indexOf(id) + step];
    if (neighbour) {
      onMove(id, { id: neighbour, position: step < 0 ? "before" : "after" });
    }
  }

  function handleProps(id: string) {
    return {
      draggable: true,
      onDragStart(e: DragEvent<HTMLElement>) {
        e.dataTransfer.effectAllowed = "move";
        // Firefox baru mau memulai drag kalau ada data yang dibawa
        e.dataTransfer.setData("text/plain", id);
        const row = e.currentTarget.closest("tr");
        if (row) e.dataTransfer.setDragImage(row, 12, row.offsetHeight / 2);
        setDragId(id);
      },
      onDragEnd: reset,
      onKeyDown(e: KeyboardEvent<HTMLElement>) {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
        e.preventDefault();
        nudge(id, e.key === "ArrowUp" ? -1 : 1);
      },
    };
  }

  function rowProps(id: string) {
    return {
      onDragOver(e: DragEvent<HTMLTableRowElement>) {
        // bukan seret baris (mis. file dari Explorer): biarkan perilaku bawaan
        if (dragId === null) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        const rect = e.currentTarget.getBoundingClientRect();
        const position: DropPosition =
          e.clientY < rect.top + rect.height / 2 ? "before" : "after";
        if (dropTarget?.id !== id || dropTarget.position !== position) {
          setDropTarget({ id, position });
        }
      },
      onDrop(e: DragEvent<HTMLTableRowElement>) {
        if (dragId === null) return;
        e.preventDefault();
        if (dropTarget) onMove(dragId, dropTarget);
        reset();
      },
    };
  }

  /** Kelas CSS baris: yang sedang diseret, dan garis posisi lepasnya. */
  function rowClass(id: string): string {
    if (id === dragId) return "dragging";
    if (dragId !== null && dropTarget?.id === id) return `drop-${dropTarget.position}`;
    return "";
  }

  return { handleProps, rowProps, rowClass };
}
