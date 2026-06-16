// Helper untuk mengambil konfigurasi threshold dari database.
// Selalu ambil record dengan id=1 (hanya ada 1 konfigurasi global).
// Jika tidak ada di DB, gunakan nilai default hardcoded sebagai fallback.

import { prisma } from "./prisma";

export interface ThresholdValues {
  tempMin: number;
  tempMax: number;
  humidityMin: number;
  humidityMax: number;
  ammoniaSafe: number;
  ammoniaWarning: number;
}

// Nilai default jika database belum ada record
export const DEFAULT_THRESHOLD: ThresholdValues = {
  tempMin: 18,
  tempMax: 25,
  humidityMin: 60,
  humidityMax: 70,
  ammoniaSafe: 10,
  ammoniaWarning: 25,
};

export async function getThreshold(): Promise<ThresholdValues> {
  try {
    const config = await prisma.thresholdConfig.findFirst({
      where: { id: 1 },
    });
    return config ?? DEFAULT_THRESHOLD;
  } catch {
    return DEFAULT_THRESHOLD;
  }
}
