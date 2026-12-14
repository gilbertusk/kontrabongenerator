/** Nama bulan Indonesia & Inggris, untuk membaca teks seperti "Agust 2026" atau "25 Sep". */
const MONTH_NAMES: readonly (readonly string[])[] = [
  ["januari", "january"],
  ["februari", "february"],
  ["maret", "march"],
  ["april"],
  ["mei", "may"],
  ["juni", "june"],
  ["juli", "july"],
  ["agustus", "august"],
  ["september"],
  ["oktober", "october"],
  ["november"],
  ["desember", "december"],
];

/** "agust" -> 8, "Sept" -> 9; minimal 3 huruf, null kalau bukan nama bulan. */
export function monthOfWord(word: string): number | null {
  const lower = word.toLowerCase();
  if (lower.length < 3) return null;
  const index = MONTH_NAMES.findIndex((names) => names.some((n) => n.startsWith(lower)));
  return index === -1 ? null : index + 1;
}
