/** Format tampilan: nominal di tabel dan tanggal `<input type="date">` ("YYYY-MM-DD"). */

/** Dibuat sekali saja: dipakai di setiap sel nominal tabel. */
const AMOUNT_FORMAT = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 1539996 -> "1.539.996,00" */
export function formatAmount(n: number): string {
  return AMOUNT_FORMAT.format(n || 0);
}

/** Tanggal hari ini (waktu lokal browser) sebagai nilai input date. */
export function todayInputValue(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** "2026-09-25" -> "25/09/2026" (format yang dipakai di dokumen kontrabon). */
export function toDocumentDate(inputValue: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inputValue);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : inputValue;
}
