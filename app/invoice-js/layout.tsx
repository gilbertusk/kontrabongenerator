import type { Metadata } from "next";
import "./invoice-js.css";

export const metadata: Metadata = {
  title: "Invoice JS - Shile Ballad",
  description: "Buat invoice PDF JS untuk SHILE BALLAD dari rekap pengeluaran Excel.",
};

export default function InvoiceJsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
