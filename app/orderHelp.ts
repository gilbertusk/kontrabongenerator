import type { OrderRule } from "@/lib/orderRows";

/**
 * Otomatis: aturan urutan template (lihat `lib/orderRows.ts`). Manual: urutan
 * dari user, lewat seret-lepas baris atau nomor urut yang diketik.
 */
export type OrderMode = "auto" | "manual";

const AUTO_HELP: Record<OrderRule, string> = {
  "tanggal-po": "Urut tanggal lama ke baru; No. PO sama dijadikan satu blok.",
  "tanggal-flight": "Urut tanggal lama ke baru; tanggal sama diurut menurut Flight Number.",
};

const MANUAL_HELP =
  "Seret baris lewat ⠿ atau ketik nomor urut. Nomor yang dikosongkan tidak ikut di-export.";

/** Penjelasan singkat urutan invoice yang sedang berlaku. */
export function orderHelp(mode: OrderMode, rule: OrderRule): string {
  return mode === "manual"
    ? MANUAL_HELP
    : `${AUTO_HELP[rule]} Seret baris lewat ⠿ untuk atur sendiri.`;
}
