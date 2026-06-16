// Endpoint POST untuk menerima data sensor dari ESP32.
//
// Alur lengkap:
//   1. Verifikasi API key (header x-api-key)
//   2. Validasi body JSON (temperature, humidity, ammonia)
//   3. Hitung THI + klasifikasi semua parameter
//   4. Simpan ke tabel SensorReading
//   5. Jika status "Tidak Optimal" → kirim notifikasi Telegram & catat ke tabel Notification
//   6. Publish data ke bus internal agar di-broadcast lewat SSE
//   7. Kembalikan data lengkap ke ESP32

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hitungTHI, klasifikasiTHI } from "@/lib/thi";
import {
  klasifikasiSuhu,
  klasifikasiKelembapan,
  klasifikasiAmonia,
  tentukanStatusKandang,
  buatPesanNotifikasi,
  type ParameterStatus,
} from "@/lib/classifier";
import { getThreshold } from "@/lib/threshold";
import { kirimNotifikasiTelegram } from "@/lib/telegram";
import { publishLatestReading } from "@/lib/sensorBus";

// Route ini selalu dinamis (POST + DB write) — pastikan tidak di-cache
export const dynamic = "force-dynamic";

// Lokasi kandang (untuk notifikasi). Bisa dipindah ke env kalau multi-kandang.
const LOKASI_KANDANG =
  "Kandang Sapi Perah Friesian Holstein, SMKN 5 Pangalengan";

/**
 * Validasi satu field numerik. Mengembalikan pesan error atau null jika valid.
 */
function validasiAngka(
  nilai: unknown,
  nama: string,
  min: number,
  max: number,
): string | null {
  if (typeof nilai !== "number" || Number.isNaN(nilai)) {
    return `Field "${nama}" wajib berupa angka.`;
  }
  if (nilai < min || nilai > max) {
    return `Field "${nama}" harus dalam rentang ${min}–${max} (diterima: ${nilai}).`;
  }
  return null;
}

/**
 * Tentukan tipe notifikasi berdasarkan kondisi mana yang abnormal.
 * Jika lebih dari satu parameter abnormal → COMBINED_ALERT.
 */
function tentukanTipeNotifikasi(
  thiLevel: number,
  tempStatus: ParameterStatus,
  humidityStatus: ParameterStatus,
  ammoniaStatus: ParameterStatus,
): string {
  const abnormal: string[] = [];
  if (thiLevel > 0) abnormal.push("THI_ALERT");
  if (!tempStatus.isNormal) abnormal.push("TEMP_ALERT");
  if (!humidityStatus.isNormal) abnormal.push("RH_ALERT");
  if (!ammoniaStatus.isNormal) abnormal.push("AMMONIA_ALERT");

  if (abnormal.length === 0) return "COMBINED_ALERT"; // safety, harusnya tak terjadi
  if (abnormal.length === 1) return abnormal[0];
  return "COMBINED_ALERT";
}

export async function POST(request: NextRequest) {
  try {
    // ────────────────────────────────────────────────────────────────
    // 1. KEAMANAN: verifikasi API key
    // ────────────────────────────────────────────────────────────────
    const apiKey = request.headers.get("x-api-key");
    const expectedKey = process.env.ESP32_API_KEY;

    if (!expectedKey) {
      console.error("[ingest] ESP32_API_KEY belum di-set di environment.");
      return NextResponse.json(
        { error: "Konfigurasi server belum lengkap." },
        { status: 500 },
      );
    }

    if (apiKey !== expectedKey) {
      return NextResponse.json(
        { error: "Unauthorized: API key tidak valid." },
        { status: 401 },
      );
    }

    // ────────────────────────────────────────────────────────────────
    // 2. VALIDASI: parse JSON & cek tipe + rentang
    // ────────────────────────────────────────────────────────────────
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Body tidak valid: harus JSON." },
        { status: 400 },
      );
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Body harus berupa object JSON." },
        { status: 400 },
      );
    }

    const { temperature, humidity, ammonia, deviceId } = body as Record<
      string,
      unknown
    >;

    const errors: string[] = [];
    const errSuhu = validasiAngka(temperature, "temperature", 0, 60);
    if (errSuhu) errors.push(errSuhu);
    const errRH = validasiAngka(humidity, "humidity", 0, 100);
    if (errRH) errors.push(errRH);
    const errNH3 = validasiAngka(ammonia, "ammonia", 0, 500);
    if (errNH3) errors.push(errNH3);

    if (errors.length > 0) {
      return NextResponse.json(
        { error: "Validasi gagal.", details: errors },
        { status: 400 },
      );
    }

    // Narrow tipe setelah validasi
    const temperatureNum = temperature as number;
    const humidityNum = humidity as number;
    const ammoniaNum = ammonia as number;
    const deviceIdStr =
      typeof deviceId === "string" && deviceId.length > 0
        ? deviceId
        : "ESP32-01";

    // ────────────────────────────────────────────────────────────────
    // 3. KALKULASI: THI + klasifikasi semua parameter
    //    Threshold dibaca dari database (fallback ke default jika kosong)
    // ────────────────────────────────────────────────────────────────
    const threshold = await getThreshold();
    const thiValue = hitungTHI(temperatureNum, humidityNum);
    const thi = klasifikasiTHI(thiValue);
    const tempStatus = klasifikasiSuhu(temperatureNum, threshold);
    const humidityStatus = klasifikasiKelembapan(humidityNum, threshold);
    const ammoniaStatus = klasifikasiAmonia(ammoniaNum, threshold);
    const overallStatus = tentukanStatusKandang(
      thi,
      tempStatus,
      humidityStatus,
      ammoniaStatus,
    );

    // ────────────────────────────────────────────────────────────────
    // 4. SIMPAN ke SensorReading
    // ────────────────────────────────────────────────────────────────
    const reading = await prisma.sensorReading.create({
      data: {
        temperature: temperatureNum,
        humidity: humidityNum,
        ammonia: ammoniaNum,
        thiValue: thi.value,
        thiStatus: thi.status,
        tempStatus: tempStatus.status,
        humidityStatus: humidityStatus.status,
        ammoniaStatus: ammoniaStatus.status,
        overallStatus,
        deviceId: deviceIdStr,
      },
    });

    // ────────────────────────────────────────────────────────────────
    // 5. NOTIFIKASI Telegram jika status Tidak Optimal
    // ────────────────────────────────────────────────────────────────
    let notifikasiTerkirim = false;
    if (overallStatus === "Tidak Optimal") {
      const pesan = buatPesanNotifikasi({
        lokasi: LOKASI_KANDANG,
        waktu: reading.createdAt,
        temperature: temperatureNum,
        humidity: humidityNum,
        ammonia: ammoniaNum,
        thi,
        tempStatus,
        humidityStatus,
        ammoniaStatus,
        overallStatus,
        threshold,
      });

      notifikasiTerkirim = await kirimNotifikasiTelegram(pesan);

      // Catat ke tabel Notification (tetap simpan walaupun pengiriman gagal,
      // agar bisa diaudit kapan terjadi peringatan)
      await prisma.notification.create({
        data: {
          readingId: reading.id,
          type: tentukanTipeNotifikasi(
            thi.level,
            tempStatus,
            humidityStatus,
            ammoniaStatus,
          ),
          message: pesan,
          isSent: notifikasiTerkirim,
          sentAt: notifikasiTerkirim ? new Date() : null,
        },
      });
    }

    // ────────────────────────────────────────────────────────────────
    // 6. PUBLISH ke bus internal (dibaca SSE)
    // ────────────────────────────────────────────────────────────────
    publishLatestReading({
      id: reading.id,
      temperature: reading.temperature,
      humidity: reading.humidity,
      ammonia: reading.ammonia,
      thiValue: reading.thiValue,
      thiStatus: reading.thiStatus,
      tempStatus: reading.tempStatus,
      humidityStatus: reading.humidityStatus,
      ammoniaStatus: reading.ammoniaStatus,
      overallStatus: reading.overallStatus,
      deviceId: reading.deviceId,
      createdAt: reading.createdAt.toISOString(),
    });

    // ────────────────────────────────────────────────────────────────
    // 7. RESPONSE
    // ────────────────────────────────────────────────────────────────
    return NextResponse.json(
      {
        success: true,
        data: reading,
        notification: {
          triggered: overallStatus === "Tidak Optimal",
          sent: notifikasiTerkirim,
        },
      },
      { status: 200 },
    );
  } catch (error) {
    // Error tak terduga: log lengkap di server, balas pesan generik ke klien
    console.error("[ingest] Error tak terduga:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan internal saat memproses data sensor." },
      { status: 500 },
    );
  }
}
