"use client";

import { useMemo, useRef, useState } from "react";
import { defaultLiburDates, rekapLembur, rekapTotals, type RekapLembur, type RekapLemburTotals } from "@/lib/lembur";
import { applyKoreksi, setKoreksi } from "@/lib/lemburKoreksi";
import { AbsensiError, parseAbsensiWorkbook, type AbsensiLembur } from "@/lib/parseAbsensiLembur";

/** Waktu untuk menggambar "Membaca file..." sebelum parsing (berat, sinkron) dimulai. */
const PAINT_DELAY_MS = 30;
const EMPTY_HOURS: ReadonlyMap<string, number> = new Map();

export interface RekapLemburState {
  fileName: string;
  data: AbsensiLembur | null;
  /** naik setiap file baru selesai dibaca (untuk mereset tabel) */
  loadId: number;
  readError: string;
  isReading: boolean;
  libur: ReadonlySet<string>;
  /** hoursKey -> jam hasil koreksi (awalnya angka MASTER LEMBUR yang beda dari mesin) */
  koreksi: ReadonlyMap<string, number>;
  /** jam yang dipakai rekap: data mesin + koreksi */
  hours: ReadonlyMap<string, number>;
  rekap: RekapLembur | null;
  totals: RekapLemburTotals | null;
  readFile: (file: File) => Promise<void>;
  toggleLibur: (dateIso: string) => void;
  koreksiSel: (key: string, jam: number) => void;
  batalKoreksi: (key: string) => void;
  batalSemuaKoreksi: () => void;
}

/**
 * State menu Rekap Lembur. File absensi dibaca di browser ini saja; data
 * karyawan tidak pernah dikirim ke server.
 */
export function useRekapLembur(): RekapLemburState {
  const [fileName, setFileName] = useState("");
  const [data, setData] = useState<AbsensiLembur | null>(null);
  const [readError, setReadError] = useState("");
  const [isReading, setIsReading] = useState(false);
  const [libur, setLibur] = useState<ReadonlySet<string>>(new Set());
  const [koreksi, setKoreksiMap] = useState<ReadonlyMap<string, number>>(new Map());
  const [loadId, setLoadId] = useState(0);
  // file yang dipilih paling akhir; hasil baca file sebelumnya diabaikan
  const readSeq = useRef(0);

  const mesin = data?.hours ?? EMPTY_HOURS;
  const hours = useMemo(() => applyKoreksi(mesin, koreksi), [mesin, koreksi]);
  const rekap = useMemo(
    () => (data ? rekapLembur({ employees: data.employees, dates: data.dates, liburDates: libur, hours }) : null),
    [data, libur, hours]
  );
  const totals = useMemo(() => (rekap ? rekapTotals(rekap) : null), [rekap]);

  async function readFile(file: File) {
    const seq = ++readSeq.current;
    const isCurrent = () => seq === readSeq.current;
    setFileName(file.name);
    setReadError("");
    setIsReading(true);
    try {
      const buffer = await file.arrayBuffer();
      await new Promise((resolve) => setTimeout(resolve, PAINT_DELAY_MS));
      if (!isCurrent()) return;
      const result = parseAbsensiWorkbook(buffer);
      setData(result);
      setLibur(new Set(defaultLiburDates(result.dates)));
      setKoreksiMap(new Map(result.masterKoreksi));
      setLoadId((n) => n + 1);
    } catch (e) {
      if (!isCurrent()) return;
      if (!(e instanceof AbsensiError)) console.error(e);
      setData(null);
      setKoreksiMap(new Map());
      setReadError(
        e instanceof AbsensiError ? e.message : "Gagal membaca file. Pastikan ini file .xlsx absensi (sheet Database)."
      );
    } finally {
      if (isCurrent()) setIsReading(false);
    }
  }

  function toggleLibur(dateIso: string) {
    setLibur((prev) => {
      const next = new Set(prev);
      if (next.has(dateIso)) next.delete(dateIso);
      else next.add(dateIso);
      return next;
    });
  }

  function koreksiSel(key: string, jam: number) {
    setKoreksiMap((prev) => setKoreksi(prev, mesin, key, jam));
  }

  function batalKoreksi(key: string) {
    setKoreksiMap((prev) => {
      const next = new Map(prev);
      next.delete(key);
      return next;
    });
  }

  return {
    fileName,
    data,
    loadId,
    readError,
    isReading,
    libur,
    koreksi,
    hours,
    rekap,
    totals,
    readFile,
    toggleLibur,
    koreksiSel,
    batalKoreksi,
    batalSemuaKoreksi: () => setKoreksiMap(new Map()),
  };
}
