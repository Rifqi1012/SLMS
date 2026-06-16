// Endpoint publik untuk halaman /alerts: daftar notifikasi dengan paginasi.
// Setiap notifikasi disertai pembacaan sensor terkait (join SensorReading).

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 100;

/**
 * Parse integer query param dengan nilai default & batas atas.
 */
function parseInteger(
  param: string | null,
  fallback: number,
  max?: number,
): number {
  if (!param) return fallback;
  const angka = parseInt(param, 10);
  if (Number.isNaN(angka) || angka <= 0) return fallback;
  return max ? Math.min(angka, max) : angka;
}

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const page = parseInteger(params.get("page"), PAGE_DEFAULT);
    const limit = parseInteger(params.get("limit"), LIMIT_DEFAULT, LIMIT_MAX);
    const skip = (page - 1) * limit;

    // Ambil data + total dalam satu round-trip agar paginasi konsisten
    const [data, total] = await Promise.all([
      prisma.notification.findMany({
        include: { reading: true },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.notification.count(),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    return NextResponse.json(
      {
        data,
        total,
        page,
        totalPages,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[notifications] Gagal mengambil daftar notifikasi:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data notifikasi." },
      { status: 500 },
    );
  }
}
