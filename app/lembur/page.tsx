"use client";

import { useState } from "react";
import { periodLabel, sumJam, type RekapLemburRow } from "@/lib/lembur";
import { formatJam, listKoreksi } from "@/lib/lemburKoreksi";
import { buildRekapLemburXlsx, rekapLemburFileName } from "@/lib/rekapLemburXlsx";
import Intro from "../Intro";
import AppTopbar from "../AppTopbar";
import FileDrop from "../FileDrop";
import SummaryCallout from "../_internal-use/SummaryCallout";
import GenerateBar from "../_internal-use/GenerateBar";
import { saveBlobAsFile } from "../downloadFile";
import KoreksiList from "./KoreksiList";
import LemburTable from "./LemburTable";
import LiburPicker from "./LiburPicker";
import { useRekapLembur } from "./useRekapLembur";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Aturan pembagian, sama dengan rumus di REKAP LEMBUR NORMAL & 4 JAM. */
const ATURAN = [
  { label: "Hari kerja 1-3 jam", value: "Normal penuh" },
  { label: "Hari kerja 4 jam", value: "4 Jam: 4" },
  { label: "Hari kerja 5-7 jam", value: "Normal jam-4, 4 Jam: 4" },
  { label: "Hari kerja 8 jam ke atas", value: "4 Jam penuh" },
  { label: "Hari libur", value: "Normal penuh" },
];

const jam = (n: number) => `${formatJam(n)} jam`;

function matchesFilter(row: RekapLemburRow, query: string, isOnlyLembur: boolean): boolean {
  if (isOnlyLembur && sumJam([...row.kerja, ...row.libur]) === 0) return false;
  if (!query) return true;
  const { id, nama, dept } = row.employee;
  return `${id} ${nama} ${dept}`.toLowerCase().includes(query);
}

export default function RekapLemburPage() {
  const state = useRekapLembur();
  const { data, rekap, totals, libur } = state;
  const [query, setQuery] = useState("");
  const [isOnlyLembur, setIsOnlyLembur] = useState(false);
  const [message, setMessage] = useState({ error: "", success: "" });

  const dates = data?.dates ?? [];
  const koreksiEntries = data ? listKoreksi(state.koreksi, data.hours, data.employees, data.masterKoreksi) : [];
  const normalizedQuery = query.trim().toLowerCase();
  const shownRows = (rekap?.rows ?? []).filter((r) => matchesFilter(r, normalizedQuery, isOnlyLembur));
  const blocker = state.isReading ? "Sedang membaca file..." : data ? "" : "Belum ada data absensi yang dibaca.";
  const normalTotal = totals ? sumJam([totals.normalKerja, totals.libur]) : 0;

  async function handleFile(file: File) {
    setMessage({ error: "", success: "" });
    setQuery("");
    await state.readFile(file);
  }

  function handleGenerate() {
    if (!rekap || !data) return;
    try {
      const filename = rekapLemburFileName(data.dates);
      saveBlobAsFile(new Blob([buildRekapLemburXlsx(rekap)], { type: XLSX_MIME }), filename);
      setMessage({ error: "", success: `${filename} tersimpan.` });
    } catch (e) {
      console.error(e);
      setMessage({ error: "Gagal membuat file Excel. Coba lagi.", success: "" });
    }
  }

  return (
    <>
      <Intro />
      <div className="app">
        <AppTopbar active="lembur" />

        <div className="workspace">
          <aside className="sidebar">
            <section>
              <FileDrop title="Data Absensi" fileName={state.fileName} onFile={handleFile} />
              {state.isReading && <p className="field-note">Membaca file...</p>}
              {state.readError && <p className="helper">{state.readError}</p>}
              <p className="field-note">File dibaca di browser ini saja; data karyawan tidak dikirim ke server.</p>
            </section>

            {data && (
              <section>
                <div className="block-head">
                  <h2 className="block-title">Periode</h2>
                </div>
                <dl className="kv">
                  {[
                    { label: "Periode", value: periodLabel(dates) },
                    { label: "Sheet", value: data.sheetName },
                    { label: "Karyawan", value: String(data.employees.length) },
                    { label: "Hari kerja / libur", value: `${dates.length - libur.size} / ${libur.size}` },
                  ].map(({ label, value }) => (
                    <div key={label} className="kv-row">
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {data && (
              <section>
                <div className="block-head">
                  <h2 className="block-title">Hari Libur</h2>
                </div>
                <LiburPicker dates={dates} libur={libur} onToggle={state.toggleLibur} />
                <p className="field-note">
                  Hari Minggu otomatis jadi hari libur. Klik tanggal merah lain untuk menandainya.
                </p>
              </section>
            )}

            {data && (
              <KoreksiList
                entries={koreksiEntries}
                onBatal={state.batalKoreksi}
                onBatalSemua={state.batalSemuaKoreksi}
              />
            )}

            <section>
              <div className="block-head">
                <h2 className="block-title">Aturan Pembagian</h2>
              </div>
              <dl className="kv">
                {ATURAN.map(({ label, value }) => (
                  <div key={label} className="kv-row">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <SummaryCallout
              blocker={blocker}
              readyText={`${data?.employees.length ?? 0} karyawan · ${periodLabel(dates)}`}
            />
          </aside>

          <main className="content">
            {data?.warnings.map((w) => (
              <p key={w} className="notice">
                {w}
              </p>
            ))}
            {data && data.masterKoreksi.size > 0 && (
              <p className="notice">
                Saat upload, <b>{data.masterKoreksi.size} sel</b> jam lembur diambil dari MASTER LEMBUR karena angkanya
                beda dengan data mesin (koreksi di sheet harian). Yang masih dipakai ditandai M di daftar Koreksi Jam
                dan bisa dibatalkan.
              </p>
            )}
            {totals && (
              <p className="notice ok">
                Hari kerja: Normal <b>{formatJam(totals.normalKerja)}</b> + 4 Jam <b>{formatJam(totals.empatJam)}</b> ={" "}
                <b>{jam(totals.kerja)}</b> · Hari libur <b>{jam(totals.libur)}</b> (masuk Rekap Normal)
              </p>
            )}

            <div className="content-head">
              <h1>
                Rekap Lembur
                <span className="tag mono">[MASTER · NORMAL · 4 JAM : Excel]</span>
              </h1>
              {data && (
                <div className="head-actions">
                  <input
                    type="search"
                    className="lembur-search"
                    placeholder="Cari nama, NIK, Dept."
                    aria-label="Cari karyawan"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <label className="lembur-check">
                    <input
                      type="checkbox"
                      checked={isOnlyLembur}
                      onChange={(e) => setIsOnlyLembur(e.target.checked)}
                    />
                    Hanya yang lembur
                  </label>
                </div>
              )}
            </div>

            {data && rekap && shownRows.length > 0 ? (
              <LemburTable
                key={state.loadId}
                rows={shownRows}
                dates={dates}
                libur={libur}
                hours={state.hours}
                mesin={data.hours}
                koreksi={state.koreksi}
                isFiltered={normalizedQuery !== "" || isOnlyLembur}
                onKoreksi={state.koreksiSel}
              />
            ) : (
              <div className="placeholder">
                {data
                  ? "Tidak ada karyawan yang cocok dengan pencarian."
                  : "Upload spreadsheet absensi (.xlsx, sheet Database) untuk membuat rekap lembur."}
              </div>
            )}
          </main>
        </div>

        <GenerateBar
          stats={[
            { label: "Karyawan", value: String(data?.employees.length ?? 0) },
            { label: "Rekap Normal", value: totals ? jam(normalTotal) : "-" },
            { label: "Rekap 4 Jam", value: totals ? jam(totals.empatJam) : "-" },
            { label: "Total lembur", value: totals ? jam(sumJam([totals.kerja, totals.libur])) : "-", isTotal: true },
          ]}
          hint="Hasil: 1 file Excel berisi MASTER LEMBUR, REKAP LEMBUR NORMAL, dan REKAP LEMBUR 4 JAM. Dibuat di browser ini, tidak lewat server."
          errorMsg={message.error}
          successMsg={message.success}
          buttonLabel="Generate & Download Rekap Lembur (Excel)"
          isGenerating={false}
          isDisabled={!!blocker}
          onGenerate={handleGenerate}
        />
      </div>
    </>
  );
}
