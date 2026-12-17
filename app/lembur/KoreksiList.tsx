import { shortDate } from "@/lib/lembur";
import { formatJam, type KoreksiEntry } from "@/lib/lemburKoreksi";

type Props = {
  entries: readonly KoreksiEntry[];
  onBatal: (key: string) => void;
  onBatalSemua: () => void;
};

const jamText = (jam: number) => (jam ? formatJam(jam) : "-");

/** Daftar jam yang dikoreksi: otomatis dari MASTER LEMBUR (tanda M) atau diketik di tabel. */
export default function KoreksiList({ entries, onBatal, onBatalSemua }: Props) {
  return (
    <section>
      <div className="block-head">
        <h2 className="block-title">Koreksi Jam ({entries.length})</h2>
        {entries.length > 0 && (
          <button type="button" className="linkbtn" onClick={onBatalSemua}>
            Kembalikan semua
          </button>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="field-note">
          Klik angka di tabel untuk mengoreksi jam lembur dari mesin, pengganti koreksi manual di sheet harian.
        </p>
      ) : (
        <ul className="koreksi-list">
          {entries.map((e) => (
            <li key={e.key}>
              <span className="who" title={e.nama}>
                {e.nama}
              </span>
              <span className="when">
                {shortDate(e.dateIso)}
                {e.isFromMaster && (
                  <abbr className="src" title="Diambil otomatis dari MASTER LEMBUR">
                    M
                  </abbr>
                )}
              </span>
              <span
                className="mono change"
                title={`Data mesin ${jamText(e.mesin)} jam, ${e.isFromMaster ? "di MASTER LEMBUR" : "dikoreksi jadi"} ${jamText(e.jam)} jam`}
              >
                {jamText(e.mesin)} → <b>{jamText(e.jam)}</b>
              </span>
              <button
                type="button"
                className="linkbtn"
                aria-label={`Batalkan koreksi ${e.nama} ${shortDate(e.dateIso)}`}
                onClick={() => onBatal(e.key)}
              >
                batal
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
