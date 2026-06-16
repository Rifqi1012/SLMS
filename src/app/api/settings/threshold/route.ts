// API route untuk konfigurasi threshold sensor.
// Path: /api/settings/threshold
//
// GET  — Ambil threshold aktif (public, untuk ditampilkan di dashboard).
// PUT  — Update threshold (hanya ADMIN).

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getThreshold } from "@/lib/threshold";

export const dynamic = "force-dynamic";

/**
 * GET /api/settings/threshold — ambil threshold aktif.
 */
export async function GET() {
  try {
    const data = await getThreshold();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[settings/threshold] GET error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil konfigurasi threshold." },
      { status: 500 },
    );
  }
}

/**
 * PUT /api/settings/threshold — update threshold. Admin only.
 */
export async function PUT(request: NextRequest) {
  try {
    // Auth check — hanya admin
    const session = await getSession();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (session.user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: hanya Admin yang bisa mengubah threshold." },
        { status: 403 },
      );
    }

    // Parse body
    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Body harus JSON valid." },
        { status: 400 },
      );
    }

    const { tempMin, tempMax, humidityMin, humidityMax, ammoniaSafe, ammoniaWarning } = body;

    // Validasi tipe — semua harus angka
    const fields = { tempMin, tempMax, humidityMin, humidityMax, ammoniaSafe, ammoniaWarning };
    const errors: string[] = [];
    for (const [key, val] of Object.entries(fields)) {
      if (typeof val !== "number" || Number.isNaN(val)) {
        errors.push(`Field "${key}" harus berupa angka.`);
      }
    }
    if (errors.length > 0) {
      return NextResponse.json({ error: "Validasi gagal.", details: errors }, { status: 400 });
    }

    // Validasi logika — min < max, semua positif
    if ((tempMin as number) >= (tempMax as number)) {
      errors.push("tempMin harus lebih kecil dari tempMax.");
    }
    if ((humidityMin as number) >= (humidityMax as number)) {
      errors.push("humidityMin harus lebih kecil dari humidityMax.");
    }
    if ((ammoniaSafe as number) >= (ammoniaWarning as number)) {
      errors.push("ammoniaSafe harus lebih kecil dari ammoniaWarning.");
    }
    if ((tempMin as number) < 0 || (humidityMin as number) < 0 || (ammoniaSafe as number) < 0) {
      errors.push("Semua nilai harus positif.");
    }
    if (errors.length > 0) {
      return NextResponse.json({ error: "Validasi gagal.", details: errors }, { status: 400 });
    }

    // Update record id=1 via upsert
    const config = await prisma.thresholdConfig.upsert({
      where: { id: 1 },
      update: {
        tempMin: tempMin as number,
        tempMax: tempMax as number,
        humidityMin: humidityMin as number,
        humidityMax: humidityMax as number,
        ammoniaSafe: ammoniaSafe as number,
        ammoniaWarning: ammoniaWarning as number,
        updatedBy: session.user.username,
      },
      create: {
        tempMin: tempMin as number,
        tempMax: tempMax as number,
        humidityMin: humidityMin as number,
        humidityMax: humidityMax as number,
        ammoniaSafe: ammoniaSafe as number,
        ammoniaWarning: ammoniaWarning as number,
        updatedBy: session.user.username,
      },
    });

    return NextResponse.json(config);
  } catch (error) {
    console.error("[settings/threshold] PUT error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan konfigurasi threshold." },
      { status: 500 },
    );
  }
}
