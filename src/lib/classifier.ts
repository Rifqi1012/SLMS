// Modul klasifikasi parameter lingkungan kandang sapi:
// suhu, kelembapan, dan amonia. Juga menentukan status kandang keseluruhan
// dan membuat pesan notifikasi Telegram.
//
// Threshold dibaca dari src/lib/threshold.ts (yang membaca dari database).

import type { THIResult } from "./thi";
import { DEFAULT_THRESHOLD, type ThresholdValues } from "./threshold";

// Re-export agar modul lain yang sudah import dari sini tetap berfungsi
export { getThreshold, DEFAULT_THRESHOLD, type ThresholdValues } from "./threshold";

// ────────────────────────────────────────────────────────────────────
// Tipe Hasil Klasifikasi
// ────────────────────────────────────────────────────────────────────

/**
 * Hasil klasifikasi satu parameter sensor.
 *
 * - status   : Label Bahasa Indonesia (mis. "Normal", "Waspada").
 * - isNormal : True jika nilai masih dalam batas aman bagi sapi.
 * - level    : Tingkat keparahan (0 = aman, semakin tinggi semakin berbahaya).
 * - color    : Warna semantik untuk UI/badge (green/yellow/red).
 */
export interface ParameterStatus {
  status: string;
  isNormal: boolean;
  level: number;
  color: string;
}

// ────────────────────────────────────────────────────────────────────
// Fungsi Klasifikasi (menerima threshold sebagai parameter)
// ────────────────────────────────────────────────────────────────────

/**
 * Klasifikasi suhu kandang.
 * Rentang nyaman sapi perah Friesian Holstein: tempMin – tempMax.
 */
export function klasifikasiSuhu(
  temperature: number,
  threshold: Pick<ThresholdValues, "tempMin" | "tempMax"> = DEFAULT_THRESHOLD,
): ParameterStatus {
  if (temperature >= threshold.tempMin && temperature <= threshold.tempMax) {
    return {
      status: "Normal",
      isNormal: true,
      level: 0,
      color: "green",
    };
  }
  return {
    status: "Tidak Normal",
    isNormal: false,
    level: 1,
    color: "red",
  };
}

/**
 * Klasifikasi kelembapan udara kandang.
 * Rentang nyaman: humidityMin – humidityMax.
 */
export function klasifikasiKelembapan(
  humidity: number,
  threshold: Pick<ThresholdValues, "humidityMin" | "humidityMax"> = DEFAULT_THRESHOLD,
): ParameterStatus {
  if (humidity >= threshold.humidityMin && humidity <= threshold.humidityMax) {
    return {
      status: "Normal",
      isNormal: true,
      level: 0,
      color: "green",
    };
  }
  return {
    status: "Tidak Normal",
    isNormal: false,
    level: 1,
    color: "red",
  };
}

/**
 * Klasifikasi kadar amonia (NH3) dalam ppm.
 * - < ammoniaSafe    → Aman
 * - <= ammoniaWarning → Waspada
 * - > ammoniaWarning  → Berbahaya (perlu tindakan segera)
 */
export function klasifikasiAmonia(
  ammonia: number,
  threshold: Pick<ThresholdValues, "ammoniaSafe" | "ammoniaWarning"> = DEFAULT_THRESHOLD,
): ParameterStatus {
  if (ammonia < threshold.ammoniaSafe) {
    return {
      status: "Aman",
      isNormal: true,
      level: 0,
      color: "green",
    };
  }
  if (ammonia <= threshold.ammoniaWarning) {
    return {
      status: "Waspada",
      isNormal: false,
      level: 1,
      color: "yellow",
    };
  }
  return {
    status: "Berbahaya",
    isNormal: false,
    level: 2,
    color: "red",
  };
}

/**
 * Tentukan status kandang keseluruhan.
 *
 * Aturan dari CLAUDE.md:
 *   - "Normal"        → semua parameter dalam batas aman DAN THI < 72
 *   - "Tidak Optimal" → ada minimal satu parameter di luar batas
 *
 * THI dianggap aman jika level-nya 0 (Normal, THI < 72).
 */
export function tentukanStatusKandang(
  thiStatus: THIResult,
  tempStatus: ParameterStatus,
  humidityStatus: ParameterStatus,
  ammoniaStatus: ParameterStatus,
): string {
  const semuaAman =
    thiStatus.level === 0 &&
    tempStatus.isNormal &&
    humidityStatus.isNormal &&
    ammoniaStatus.isNormal;

  return semuaAman ? "Normal" : "Tidak Optimal";
}

// ────────────────────────────────────────────────────────────────────
// Notifikasi Telegram
// ────────────────────────────────────────────────────────────────────

/**
 * Struktur data input untuk membuat pesan notifikasi Telegram.
 */
export interface DataNotifikasi {
  lokasi: string;
  waktu: Date;
  temperature: number;
  humidity: number;
  ammonia: number;
  thi: THIResult;
  tempStatus: ParameterStatus;
  humidityStatus: ParameterStatus;
  ammoniaStatus: ParameterStatus;
  overallStatus: string;
  threshold?: ThresholdValues;
}

// Petakan warna semantik ke emoji titik agar mudah dikenali di Telegram
function emojiWarna(color: string): string {
  switch (color) {
    case "green":
      return "🟢";
    case "yellow":
      return "🟡";
    case "orange":
      return "🟠";
    case "red":
      return "🔴";
    default:
      return "⚪";
  }
}

// Anjuran tindakan singkat berdasarkan kondisi terburuk yang terdeteksi
function instruksiTindakan(data: DataNotifikasi): string {
  const langkah: string[] = [];
  const t = data.threshold ?? DEFAULT_THRESHOLD;

  if (data.thi.level >= 2) {
    langkah.push("• Aktifkan kipas/sprinkler untuk mendinginkan kandang.");
  } else if (data.thi.level === 1) {
    langkah.push("• Pastikan ventilasi terbuka & air minum tersedia cukup.");
  }

  if (!data.tempStatus.isNormal) {
    langkah.push(
      `• Suhu di luar rentang nyaman (${t.tempMin}–${t.tempMax}°C). Cek ventilasi dan atap kandang.`,
    );
  }

  if (!data.humidityStatus.isNormal) {
    langkah.push(
      `• Kelembapan di luar rentang (${t.humidityMin}–${t.humidityMax}%). Periksa sirkulasi udara.`,
    );
  }

  if (data.ammoniaStatus.level === 1) {
    langkah.push("• Kadar amonia mulai tinggi. Bersihkan kotoran segera.");
  } else if (data.ammoniaStatus.level === 2) {
    langkah.push(
      "• Kadar amonia BERBAHAYA. Evakuasi sapi dari kandang, bersihkan total, tingkatkan ventilasi.",
    );
  }

  return langkah.length > 0
    ? langkah.join("\n")
    : "• Tidak ada tindakan khusus diperlukan.";
}

// Escape karakter khusus HTML agar aman dimasukkan ke pesan Telegram.
// Telegram parse_mode=HTML hanya mengizinkan tag tertentu (b, i, u, s,
// code, pre, a, tg-spoiler). Karakter <, >, & lain harus di-escape.
function escapeHTML(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Susun pesan notifikasi Telegram berformat HTML, lengkap dengan emoji.
 * Dipanggil ketika status kandang = "Tidak Optimal".
 *
 * Kirim dengan parse_mode: "HTML" (lihat src/lib/telegram.ts).
 */
export function buatPesanNotifikasi(data: DataNotifikasi): string {
  const waktuFormat = data.waktu.toLocaleString("id-ID", {
    dateStyle: "full",
    timeStyle: "medium",
    timeZone: "Asia/Jakarta",
  });

  // Emoji status keseluruhan: hijau untuk Normal, kuning peringatan untuk Tidak Optimal
  const emojiStatus = data.overallStatus === "Normal" ? "✅" : "⚠️";

  return [
    `${emojiStatus} <b>PERINGATAN MONITORING KANDANG</b>`,
    ``,
    `📍 Lokasi : ${escapeHTML(data.lokasi)}`,
    `🕒 Waktu  : ${escapeHTML(waktuFormat)}`,
    ``,
    `📊 <b>Pembacaan Sensor</b>`,
    `🌡️ Suhu        : ${data.temperature.toFixed(2)}°C ${emojiWarna(data.tempStatus.color)} ${escapeHTML(data.tempStatus.status)}`,
    `💧 Kelembapan  : ${data.humidity.toFixed(2)}% ${emojiWarna(data.humidityStatus.color)} ${escapeHTML(data.humidityStatus.status)}`,
    `🧪 Amonia      : ${data.ammonia.toFixed(2)} ppm ${emojiWarna(data.ammoniaStatus.color)} ${escapeHTML(data.ammoniaStatus.status)}`,
    `🐄 THI         : ${data.thi.value.toFixed(2)} ${emojiWarna(data.thi.color)} ${escapeHTML(data.thi.status)}`,
    ``,
    `📌 <b>Status Kandang</b>: ${escapeHTML(data.overallStatus)}`,
    ``,
    `🛠️ <b>Tindakan yang Disarankan</b>`,
    instruksiTindakan(data),
  ].join("\n");
}
