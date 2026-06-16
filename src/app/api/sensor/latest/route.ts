// Endpoint publik untuk dashboard: ambil 1 pembacaan sensor terbaru.
// Tidak perlu autentikasi karena hanya dipakai oleh halaman monitoring.

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Selalu fresh — jangan di-cache oleh Next.js
export const dynamic = "force-dynamic";

// Data dummy yang dikembalikan saat database belum berisi pembacaan apa pun.
// Status semua parameter di-set "Normal" agar dashboard tidak menampilkan
// peringatan palsu di kondisi awal sistem.
function bacaanDummy() {
  return {
    id: 0,
    temperature: 0,
    humidity: 0,
    ammonia: 0,
    thiValue: 0,
    thiStatus: "Normal",
    tempStatus: "Normal",
    humidityStatus: "Normal",
    ammoniaStatus: "Aman",
    overallStatus: "Normal",
    deviceId: "ESP32-01",
    createdAt: new Date().toISOString(),
    isDummy: true, // penanda bagi UI bahwa ini bukan data riil
  };
}

export async function GET() {
  try {
    const reading = await prisma.sensorReading.findFirst({
      orderBy: { createdAt: "desc" },
    });

    if (!reading) {
      return NextResponse.json({ data: bacaanDummy() }, { status: 200 });
    }

    return NextResponse.json({ data: reading }, { status: 200 });
  } catch (error) {
    console.error("[latest] Gagal mengambil pembacaan terbaru:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data sensor terbaru." },
      { status: 500 },
    );
  }
}
