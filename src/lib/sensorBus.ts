// Bus event sederhana untuk pembacaan sensor terbaru.
//
// Dipakai oleh dua endpoint:
//   - POST /api/sensor/ingest  → publish data baru (publishLatestReading)
//   - GET  /api/stream         → subscribe via SSE (sensorEvents)
//
// State disimpan pada globalThis agar bertahan antar hot-reload
// Next.js di development (lihat pola yang sama di src/lib/prisma.ts).

import { EventEmitter } from "node:events";

/**
 * Bentuk pembacaan sensor yang dipublish — sama dengan baris di tabel
 * SensorReading sehingga klien bisa langsung me-render tanpa transformasi.
 */
export interface SensorReadingPayload {
  id: number;
  temperature: number;
  humidity: number;
  ammonia: number;
  thiValue: number;
  thiStatus: string;
  tempStatus: string;
  humidityStatus: string;
  ammoniaStatus: string;
  overallStatus: string;
  deviceId: string;
  createdAt: string; // ISO string agar aman saat di-serialize ke SSE
}

// Holder global agar instance tetap sama antar hot-reload
const globalForBus = globalThis as unknown as {
  sensorLatest: SensorReadingPayload | null | undefined;
  sensorEvents: EventEmitter | undefined;
};

// EventEmitter dipakai SSE untuk mendapat update real-time
export const sensorEvents: EventEmitter =
  globalForBus.sensorEvents ?? new EventEmitter();

// Tanpa batas listener — jumlah klien SSE bisa lebih dari default 10
sensorEvents.setMaxListeners(0);

if (process.env.NODE_ENV !== "production") {
  globalForBus.sensorEvents = sensorEvents;
}

/**
 * Publish pembacaan terbaru. Simpan ke global var sekaligus emit
 * event "reading" agar semua klien SSE mendapat update.
 */
export function publishLatestReading(reading: SensorReadingPayload): void {
  globalForBus.sensorLatest = reading;
  sensorEvents.emit("reading", reading);
}

/**
 * Ambil pembacaan terbaru yang pernah dipublish. Null jika belum ada.
 */
export function getLatestReading(): SensorReadingPayload | null {
  return globalForBus.sensorLatest ?? null;
}
