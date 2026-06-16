// Endpoint Server-Sent Events (SSE) untuk update real-time ke dashboard.
//
// Strategi push:
//   1. Saat klien connect, kirim langsung snapshot terbaru dari DB
//      (atau event "waiting" kalau tabel masih kosong).
//   2. Subscribe ke EventEmitter di src/lib/sensorBus.ts — setiap kali
//      endpoint ingest menerima data baru, klien langsung dapat push.
//   3. Polling fallback setiap 5 detik: cek DB, kirim kalau ada baris baru.
//      Polling ini juga berfungsi sebagai heartbeat agar koneksi tetap
//      hidup melalui proxy/load balancer.
//
// De-duplikasi via lastSentId — kalau event push dan poll mengembalikan
// reading yang sama, hanya dikirim sekali.

import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { sensorEvents, type SensorReadingPayload } from "@/lib/sensorBus";

// Pastikan tidak di-cache dan jalan di Node runtime (butuh EventEmitter)
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Interval polling dalam milidetik
const POLL_INTERVAL_MS = 5000;

/**
 * Normalisasi pembacaan agar bentuknya seragam saat dikirim ke klien.
 * - Pembacaan dari Prisma punya createdAt: Date
 * - Pembacaan dari event bus sudah punya createdAt: string ISO
 * Kita konsisten kirim ISO string ke klien.
 */
function normalize(
  reading: SensorReadingPayload | (Omit<SensorReadingPayload, "createdAt"> & { createdAt: Date }),
): SensorReadingPayload {
  return {
    ...reading,
    createdAt:
      reading.createdAt instanceof Date
        ? reading.createdAt.toISOString()
        : reading.createdAt,
  };
}

export async function GET(request: NextRequest) {
  const encoder = new TextEncoder();

  // State internal koneksi ini
  let lastSentId: number | null = null;
  let pollInterval: NodeJS.Timeout | null = null;
  let busListener: ((reading: SensorReadingPayload) => void) | null = null;
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      // Helper: bungkus payload jadi format SSE & enqueue ke stream
      const kirimEvent = (
        namaEvent: string | null,
        payload: unknown,
      ): void => {
        if (closed) return;
        try {
          const baris: string[] = [];
          if (namaEvent) baris.push(`event: ${namaEvent}`);
          baris.push(`data: ${JSON.stringify(payload)}`);
          controller.enqueue(encoder.encode(baris.join("\n") + "\n\n"));
        } catch {
          // Controller sudah ditutup (klien disconnect) — abaikan
        }
      };

      // Helper: ambil pembacaan terbaru dari DB & kirim kalau berbeda dari yang sudah dikirim
      const kirimTerbaru = async (): Promise<void> => {
        try {
          const reading = await prisma.sensorReading.findFirst({
            orderBy: { createdAt: "desc" },
          });

          if (!reading) {
            kirimEvent("waiting", {
              message: "Belum ada data sensor. Menunggu pembacaan dari ESP32...",
            });
            return;
          }

          if (reading.id === lastSentId) return; // sudah pernah dikirim
          lastSentId = reading.id;
          kirimEvent(null, normalize(reading));
        } catch (error) {
          console.error("[stream] Gagal polling DB:", error);
        }
      };

      // Cleanup: dipanggil saat klien disconnect ATAU saat ReadableStream di-cancel
      const cleanup = (): void => {
        if (closed) return;
        closed = true;
        if (pollInterval) clearInterval(pollInterval);
        if (busListener) sensorEvents.off("reading", busListener);
        try {
          controller.close();
        } catch {
          // sudah tertutup
        }
      };

      // 1. Kirim snapshot awal (atau event "waiting" kalau DB kosong)
      await kirimTerbaru();

      // 2. Subscribe ke event bus untuk push instan dari endpoint ingest
      busListener = (reading: SensorReadingPayload) => {
        if (closed) return;
        if (reading.id === lastSentId) return;
        lastSentId = reading.id;
        kirimEvent(null, normalize(reading));
      };
      sensorEvents.on("reading", busListener);

      // 3. Polling fallback setiap 5 detik
      pollInterval = setInterval(kirimTerbaru, POLL_INTERVAL_MS);

      // 4. Handle disconnect dari klien (browser tutup tab, dsb)
      request.signal.addEventListener("abort", cleanup);
    },

    // Dipanggil saat stream di-cancel oleh konsumen (mis. pipe error)
    cancel() {
      closed = true;
      if (pollInterval) clearInterval(pollInterval);
      if (busListener) sensorEvents.off("reading", busListener);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Nonaktifkan buffering di nginx/Vercel agar event langsung sampai
      "X-Accel-Buffering": "no",
    },
  });
}
