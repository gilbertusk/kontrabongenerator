import { NextRequest, NextResponse } from "next/server";
import { contentDisposition } from "../attachment";
import { buildInvoiceJsZip } from "@/lib/buildInvoiceJs";
import { validateInvoiceJsRequest } from "@/lib/invoiceJsRequest";

export const runtime = "nodejs";

/**
 * POST -> ZIP invoice JS untuk SHILE BALLAD: PDF gabungan, PDF ringkasan,
 * dan folder PDF per invoice.
 *
 * Body: { year, month, startSeq, rows: [{ dateIso, toko, barang, nominal, pembayaran }] }
 * Nomor invoice INV/JS/MM/YYYY/NNN dibuat di server, mulai dari startSeq,
 * mengikuti urutan `rows`.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body bukan JSON valid." }, { status: 400 });
  }

  const checked = validateInvoiceJsRequest(body);
  if (!checked.ok) {
    return NextResponse.json({ error: checked.error }, { status: 400 });
  }

  try {
    const { buffer, filename } = await buildInvoiceJsZip(checked.value);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": contentDisposition(filename),
      },
    });
  } catch (err) {
    console.error("Gagal generate invoice JS:", err);
    return NextResponse.json({ error: "Gagal membuat invoice JS. Coba lagi." }, { status: 500 });
  }
}
