// Endpoint publik untuk dashboard: ambil riwayat pembacaan sensor
// dengan filter rentang waktu opsional.
//
// Query params:
//   - from  : ISO date string (mis. "2026-06-12T00:00:00Z")
//   - to    : ISO date string
//   - limit : jumlah maksimum data (default 100, batas atas 1000)
//
// Default rentang: 24 jam terakhir.

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Batas maksimum agar query tidak membebani DB
const LIMIT_DEFAULT = 100;
const LIMIT_MAX = 1000;

/**
 * Parse query param tanggal. Return Date valid, atau null jika tidak ada/invalid.
 */
function parseTanggal(param: string | null): Date | null {
  if (!param) return null;
  const tanggal = new Date(param);
  return Number.isNaN(tanggal.getTime()) ? null : tanggal;
}

/**
 * Parse query param limit. Return integer dalam rentang aman.
 */
function parseLimit(param: string | null): number {
  if (!param) return LIMIT_DEFAULT;
  const angka = parseInt(param, 10);
  if (Number.isNaN(angka) || angka <= 0) return LIMIT_DEFAULT;
  return Math.min(angka, LIMIT_MAX);
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const fromInput = params.get("from");
    const toInput = params.get("to");
    const limitInput = params.get("limit");

    const fromDate = parseTanggal(fromInput);
    const toDate = parseTanggal(toInput);
    const limit = parseLimit(limitInput);

    // Validasi: kalau user kirim string tapi tidak parseable, beri tahu
    if (fromInput && !fromDate) {
      return NextResponse.json(
        { error: 'Parameter "from" bukan tanggal yang valid (gunakan ISO 8601).' },
        { status: 400 },
      );
    }
    if (toInput && !toDate) {
      return NextResponse.json(
        { error: 'Parameter "to" bukan tanggal yang valid (gunakan ISO 8601).' },
        { status: 400 },
      );
    }

    // Default: 24 jam terakhir sampai sekarang
    const sekarang = new Date();
    const duaPuluhEmpatJam = 24 * 60 * 60 * 1000;
    const efektifFrom = fromDate ?? new Date(sekarang.getTime() - duaPuluhEmpatJam);
    const efektifTo = toDate ?? sekarang;

    if (efektifFrom > efektifTo) {
      return NextResponse.json(
        { error: 'Parameter "from" tidak boleh lebih besar dari "to".' },
        { status: 400 },
      );
    }

    // Ambil data + total dalam satu transaksi agar konsisten
    const [data, total] = await Promise.all([
      prisma.sensorReading.findMany({
        where: {
          createdAt: {
            gte: efektifFrom,
            lte: efektifTo,
          },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
      }),
      prisma.sensorReading.count({
        where: {
          createdAt: {
            gte: efektifFrom,
            lte: efektifTo,
          },
        },
      }),
    ]);

    return NextResponse.json(
      {
        data,
        total,
        meta: {
          from: efektifFrom.toISOString(),
          to: efektifTo.toISOString(),
          limit,
          returned: data.length,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[history] Gagal mengambil riwayat sensor:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data riwayat sensor." },
      { status: 500 },
    );
  }
}
