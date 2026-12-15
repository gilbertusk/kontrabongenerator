import { dayName, dayOfMonth, shortDate } from "@/lib/lembur";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const BULAN_PENDEK: Record<string, string> = {
  "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr", "05": "Mei", "06": "Jun",
  "07": "Jul", "08": "Agu", "09": "Sep", "10": "Okt", "11": "Nov", "12": "Des",
};

type Props = {
  dates: readonly string[];
  libur: ReadonlySet<string>;
  onToggle: (dateIso: string) => void;
};

/** Kalender periode; tanggal yang ditekan = hari libur (lembur masuk penuh ke Rekap Normal). */
export default function LiburPicker({ dates, libur, onToggle }: Props) {
  if (dates.length === 0) return null;
  const leadingBlanks = WEEKDAYS.indexOf(dayName(dates[0]));
  return (
    <div className="libur-cal" role="group" aria-label="Hari libur">
      {WEEKDAYS.map((w) => (
        <span key={w} className="wd" aria-hidden>
          {w}
        </span>
      ))}
      {Array.from({ length: leadingBlanks }, (_, i) => (
        <span key={`blank-${i}`} aria-hidden />
      ))}
      {dates.map((d, i) => {
        const isLibur = libur.has(d);
        const day = dayOfMonth(d);
        const showMonth = i === 0 || day === 1;
        return (
          <button
            key={d}
            type="button"
            className={`day${isLibur ? " on" : ""}`}
            aria-pressed={isLibur}
            aria-label={`${dayName(d)} ${shortDate(d)}, hari libur`}
            title={`${dayName(d)} ${shortDate(d)}: ${isLibur ? "hari libur" : "hari kerja"}`}
            onClick={() => onToggle(d)}
          >
            {showMonth && <span className="m">{BULAN_PENDEK[d.slice(5, 7)]}</span>}
            {day}
          </button>
        );
      })}
    </div>
  );
}
