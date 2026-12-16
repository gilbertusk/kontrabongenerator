import type { Metadata } from "next";
import "./lembur.css";

export const metadata: Metadata = {
  title: "Rekap Lembur",
  description: "Rekap jam lembur karyawan (Master, Normal, 4 Jam) dari data absensi Excel.",
};

export default function RekapLemburLayout({ children }: { children: React.ReactNode }) {
  return children;
}
