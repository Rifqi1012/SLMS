// Endpoint publik untuk dashboard: statistik agregat 24 jam terakhir.
//
// Menyajikan ringkasan kondisi kandang yang dipakai untuk widget summary
// (rata-rata, min/max, jumlah peringatan, dan persentase waktu kondisi normal).

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Bulatkan angka ke 2 desimal, atau kembalikan null jika input null/undefined.
 * Berguna karena Prisma aggregate bisa kembalikan null saat tidak ada baris.
 */
function bulatkan2(angka: number | null | undefined): number | null {
  if (angka === null || angka === undefined) return null;
  return Math.round(angka * 100) / 100;
}

export async function GET() {
  try {
    const sekarang = new Date();
    const duaPuluhEmpatJam = 24 * 60 * 60 * 1000;
    const from = new Date(sekarang.getTime() - duaPuluhEmpatJam);

    const whereRentang = {
      createdAt: { gte: from, lte: sekarang },
    } as const;

    // Jalankan semua query paralel untuk efisiensi
    const [agregat, totalReading, jumlahNormal, jumlahPeringatan] =
      await Promise.all([
        // Rata-rata + min + max semua parameter dalam satu agregasi
        prisma.sensorReading.aggregate({
          where: whereRentang,
          _avg: {
            temperature: true,
            humidity: true,
            ammonia: true,
            thiValue: true,
          },
          _min: {
            temperature: true,
            humidity: true,
            ammonia: true,
            thiValue: true,
          },
          _max: {
            temperature: true,
            humidity: true,
            ammonia: true,
            thiValue: true,
          },
        }),
        // Total pembacaan dalam rentang (denominator persentase)
        prisma.sensorReading.count({ where: whereRentang }),
        // Jumlah pembacaan dengan kondisi Normal
        prisma.sensorReading.count({
          where: { ...whereRentang, overallStatus: "Normal" },
        }),
        // Jumlah notifikasi yang ter-trigger (= jumlah pembacaan Tidak Optimal)
        prisma.notification.count({ where: whereRentang }),
      ]);

    const jumlahTidakOptimal = totalReading - jumlahNormal;

    // Hitung persentase. Jika belum ada data sama sekali, default 0%.
    const persenNormal =
      totalReading > 0
        ? Math.round((jumlahNormal / totalReading) * 10000) / 100
        : 0;
    const persenTidakOptimal =
      totalReading > 0
        ? Math.round((jumlahTidakOptimal / totalReading) * 10000) / 100
        : 0;

    return NextResponse.json(
      {
        rentang: {
          from: from.toISOString(),
          to: sekarang.toISOString(),
        },
        totalPembacaan: totalReading,
        rataRata: {
          temperature: bulatkan2(agregat._avg.temperature),
          humidity: bulatkan2(agregat._avg.humidity),
          ammonia: bulatkan2(agregat._avg.ammonia),
          thiValue: bulatkan2(agregat._avg.thiValue),
        },
        min: {
          temperature: bulatkan2(agregat._min.temperature),
          humidity: bulatkan2(agregat._min.humidity),
          ammonia: bulatkan2(agregat._min.ammonia),
          thiValue: bulatkan2(agregat._min.thiValue),
        },
        max: {
          temperature: bulatkan2(agregat._max.temperature),
          humidity: bulatkan2(agregat._max.humidity),
          ammonia: bulatkan2(agregat._max.ammonia),
          thiValue: bulatkan2(agregat._max.thiValue),
        },
        peringatan: {
          total: jumlahPeringatan,
          jumlahTidakOptimal,
          jumlahNormal,
        },
        persentase: {
          normal: persenNormal,
          tidakOptimal: persenTidakOptimal,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[stats] Gagal menghitung statistik 24 jam:", error);
    return NextResponse.json(
      { error: "Gagal menghitung statistik sensor." },
      { status: 500 },
    );
  }
}
