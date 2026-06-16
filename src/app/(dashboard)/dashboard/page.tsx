// Halaman dashboard utama — AgroTactile Neomorphic style.
//
// Komposisi (atas → bawah):
//   1. Banner status kandang (Normal / Tidak Optimal)
//   2. Grid 4 MetricCard (suhu, kelembapan, amonia, THI)
//   3. Grid 2×2 SensorChart untuk tren 1 jam terakhir
//   4. Ringkasan statistik 24 jam (rata-rata, min, max, jumlah alert)
//
// Sumber data:
//   - Initial load: /api/sensor/latest + /api/sensor/history (1 jam) + /api/sensor/stats
//   - Real-time   : EventSource /api/stream → update latest + history + re-fetch stats

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import MetricCard from "@/components/MetricCard";
import SensorChart from "@/components/SensorChart";
import {
  ShieldCheck,
  ShieldAlert,
  Radio,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";

// ────────────────────────────────────────────────────────────────────
// Tipe data
// ────────────────────────────────────────────────────────────────────
interface SensorReading {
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
  createdAt: string;
  isDummy?: boolean;
}

interface StatsResponse {
  rentang: { from: string; to: string };
  totalPembacaan: number;
  rataRata: {
    temperature: number | null;
    humidity: number | null;
    ammonia: number | null;
    thiValue: number | null;
  };
  min: {
    temperature: number | null;
    humidity: number | null;
    ammonia: number | null;
    thiValue: number | null;
  };
  max: {
    temperature: number | null;
    humidity: number | null;
    ammonia: number | null;
    thiValue: number | null;
  };
  peringatan: {
    total: number;
    jumlahTidakOptimal: number;
    jumlahNormal: number;
  };
  persentase: { normal: number; tidakOptimal: number };
}

// ────────────────────────────────────────────────────────────────────
// Helper
// ────────────────────────────────────────────────────────────────────

// Map status string → color name yang dipakai MetricCard
function warnaDariStatus(status: string): string {
  switch (status) {
    case "Normal":
    case "Aman":
      return "green";
    case "Waspada":
    case "Stres Ringan":
      return "yellow";
    case "Stres Sedang":
      return "orange";
    case "Berbahaya":
    case "Tidak Normal":
    case "Stres Berat":
      return "red";
    default:
      return "green";
  }
}

function formatWaktuLengkap(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

// ────────────────────────────────────────────────────────────────────
// Komponen
// ────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const [latest, setLatest] = useState<SensorReading | null>(null);
  const [history, setHistory] = useState<SensorReading[]>([]);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loadingAwal, setLoadingAwal] = useState(true);
  const [live, setLive] = useState(false);

  // Mencegah race condition: hanya proses event SSE yang lebih baru dari
  // data terakhir yang sudah dirender.
  const lastIdRef = useRef<number | null>(null);

  // ─── Initial load ─────────────────────────────────────────────────
  useEffect(() => {
    async function muatAwal() {
      try {
        const sekarang = new Date();
        const satuJamLalu = new Date(sekarang.getTime() - 60 * 60 * 1000);

        const [latestJSON, historyJSON, statsJSON] = await Promise.all([
          fetch("/api/sensor/latest").then((r) => r.json()),
          fetch(
            `/api/sensor/history?from=${satuJamLalu.toISOString()}&to=${sekarang.toISOString()}&limit=1000`,
          ).then((r) => r.json()),
          fetch("/api/sensor/stats").then((r) => r.json()),
        ]);

        setLatest(latestJSON.data ?? null);
        setHistory(historyJSON.data ?? []);
        setStats(statsJSON ?? null);
        lastIdRef.current = latestJSON.data?.id ?? null;
      } catch (error) {
        console.error("[dashboard] Gagal memuat data awal:", error);
      } finally {
        setLoadingAwal(false);
      }
    }
    muatAwal();
  }, []);

  // ─── SSE subscription ────────────────────────────────────────────
  useEffect(() => {
    const es = new EventSource("/api/stream");

    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);

    // Event default: data reading baru
    es.onmessage = (ev) => {
      try {
        const reading: SensorReading = JSON.parse(ev.data);
        // Skip duplikat / yang lebih lama
        if (lastIdRef.current !== null && reading.id <= lastIdRef.current) {
          return;
        }
        lastIdRef.current = reading.id;

        setLatest(reading);

        // Tambahkan ke history, lalu pangkas yang lebih dari 1 jam
        setHistory((prev) => {
          const satuJamLalu = Date.now() - 60 * 60 * 1000;
          const next = [...prev, reading].filter(
            (r) => new Date(r.createdAt).getTime() >= satuJamLalu,
          );
          return next;
        });

        // Refresh statistik 24 jam (tidak menunggu)
        fetch("/api/sensor/stats")
          .then((r) => r.json())
          .then(setStats)
          .catch((err) =>
            console.error("[dashboard] Gagal refresh stats:", err),
          );
      } catch (err) {
        console.error("[dashboard] Gagal parse event SSE:", err);
      }
    };

    // Event "waiting" — DB kosong, biarkan UI tetap pada state awal
    es.addEventListener("waiting", () => {
      // No-op: latest/history sudah default kosong
    });

    return () => es.close();
  }, []);

  // ─── Derived values ──────────────────────────────────────────────
  const tidakOptimal = latest?.overallStatus === "Tidak Optimal";
  const adaDataNyata = latest && !latest.isDummy;

  // Data history yang dipangkas ke field yang dibutuhkan chart
  const dataChart = useMemo(
    () =>
      history.map((r) => ({
        createdAt: r.createdAt,
        temperature: r.temperature,
        humidity: r.humidity,
        ammonia: r.ammonia,
        thiValue: r.thiValue,
      })),
    [history],
  );

  // ─── Render ──────────────────────────────────────────────────────
  return (
    <div className="space-y-6 animate-fade-in">
      {/* ═══ 1. BANNER STATUS ═══════════════════════════════════════ */}
      <BannerStatus
        tidakOptimal={tidakOptimal}
        waktuTerakhir={latest?.createdAt}
        adaDataNyata={!!adaDataNyata}
        live={live}
      />

      {/* ═══ 2. GRID 4 KARTU METRIK ═════════════════════════════════ */}
      <section>
        <h3 className="label-caps mb-4 text-on-surface-variant">
          Pembacaan Saat Ini
        </h3>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <MetricCard
            title="Suhu"
            value={latest?.temperature ?? 0}
            unit="°C"
            status={latest?.tempStatus ?? "Normal"}
            color={warnaDariStatus(latest?.tempStatus ?? "Normal")}
            icon="🌡️"
            description=""
            isLoading={loadingAwal}
          />
          <MetricCard
            title="Kelembapan"
            value={latest?.humidity ?? 0}
            unit="%"
            status={latest?.humidityStatus ?? "Normal"}
            color={warnaDariStatus(latest?.humidityStatus ?? "Normal")}
            icon="💧"
            description=""
            isLoading={loadingAwal}
          />
          <MetricCard
            title="Amonia"
            value={latest?.ammonia ?? 0}
            unit="ppm"
            status={latest?.ammoniaStatus ?? "Aman"}
            color={warnaDariStatus(latest?.ammoniaStatus ?? "Aman")}
            icon="☁️"
            description=""
            isLoading={loadingAwal}
          />
          <MetricCard
            title="THI"
            value={latest?.thiValue ?? 0}
            unit=""
            status={latest?.thiStatus ?? "Normal"}
            color={warnaDariStatus(latest?.thiStatus ?? "Normal")}
            icon="📊"
            description=""
            isLoading={loadingAwal}
          />
        </div>
      </section>

      {/* ═══ 3. GRAFIK TREN 1 JAM ═══════════════════════════════════ */}
      <section>
        <h3 className="label-caps mb-4 text-on-surface-variant">
          Tren 1 Jam Terakhir
        </h3>
        {loadingAwal ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="neu-card h-[340px] animate-shimmer"
              />
            ))}
          </div>
        ) : dataChart.length === 0 ? (
          <div className="neu-card p-12 text-center">
            <p className="text-sm text-on-surface-variant">
              Belum ada data dalam 1 jam terakhir. Grafik akan muncul setelah
              sensor mengirim data.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <SensorChart
              data={dataChart}
              parameter="temperature"
              title="Suhu"
              color="#dc2626"
              unit="°C"
              referenceLines={[
                { value: 18, label: "Min Normal", color: "#16a34a" },
                { value: 25, label: "Max Normal", color: "#16a34a" },
              ]}
            />
            <SensorChart
              data={dataChart}
              parameter="humidity"
              title="Kelembapan"
              color="#2563eb"
              unit="%"
              referenceLines={[
                { value: 60, label: "Min Normal", color: "#16a34a" },
                { value: 70, label: "Max Normal", color: "#16a34a" },
              ]}
            />
            <SensorChart
              data={dataChart}
              parameter="ammonia"
              title="Amonia"
              color="#7c3aed"
              unit="ppm"
              referenceLines={[
                { value: 10, label: "Waspada", color: "#ca8a04" },
                { value: 25, label: "Berbahaya", color: "#dc2626" },
              ]}
            />
            <SensorChart
              data={dataChart}
              parameter="thiValue"
              title="THI"
              color="#ea580c"
              unit=""
              referenceLines={[
                { value: 72, label: "Stres Ringan", color: "#ca8a04" },
                { value: 80, label: "Stres Sedang", color: "#ea580c" },
                { value: 90, label: "Stres Berat", color: "#dc2626" },
              ]}
            />
          </div>
        )}
      </section>

      {/* ═══ 4. STATISTIK 24 JAM ════════════════════════════════════ */}
      <section>
        <h3 className="label-caps mb-4 text-on-surface-variant">
          Ringkasan 24 Jam Terakhir
        </h3>
        <StatsGrid stats={stats} isLoading={loadingAwal} />
      </section>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// Sub-komponen
// ════════════════════════════════════════════════════════════════════

interface BannerStatusProps {
  tidakOptimal: boolean;
  waktuTerakhir: string | undefined;
  adaDataNyata: boolean;
  live: boolean;
}

function BannerStatus({
  tidakOptimal,
  waktuTerakhir,
  adaDataNyata,
  live,
}: BannerStatusProps) {
  const StatusIcon = tidakOptimal ? ShieldAlert : ShieldCheck;

  return (
    <div
      className={`neu-card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${
        tidakOptimal ? "animate-pulse-slow" : ""
      }`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
            tidakOptimal ? "bg-danger/10" : "bg-primary/10"
          }`}
        >
          <StatusIcon
            className={`h-6 w-6 ${tidakOptimal ? "text-danger" : "text-primary"}`}
            strokeWidth={1.5}
          />
        </div>
        <div>
          <h2
            className={`text-base font-bold sm:text-lg ${
              tidakOptimal ? "text-danger" : "text-primary-dark"
            }`}
          >
            {tidakOptimal
              ? "Kondisi Kandang Tidak Optimal"
              : "Kondisi Kandang Normal"}
          </h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            {adaDataNyata && waktuTerakhir
              ? `Data terakhir: ${formatWaktuLengkap(waktuTerakhir)}`
              : "Menunggu data pertama dari sensor..."}
          </p>
        </div>
      </div>

      {/* Indikator Live */}
      <div
        className={`inline-flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-xs font-semibold sm:self-auto ${
          live
            ? "bg-primary/10 text-primary"
            : "bg-surface-dim text-on-surface-variant"
        }`}
      >
        <span className="relative flex h-2 w-2">
          {live && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
          )}
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${
              live ? "bg-primary" : "bg-on-surface-variant/40"
            }`}
          />
        </span>
        <Radio className="h-3 w-3" strokeWidth={1.5} />
        {live ? "LIVE" : "OFFLINE"}
      </div>
    </div>
  );
}

interface StatsGridProps {
  stats: StatsResponse | null;
  isLoading: boolean;
}

function StatsGrid({ stats, isLoading }: StatsGridProps) {
  const ringkasan = [
    {
      label: "Suhu",
      unit: "°C",
      avg: stats?.rataRata.temperature,
      min: stats?.min.temperature,
      max: stats?.max.temperature,
    },
    {
      label: "Kelembapan",
      unit: "%",
      avg: stats?.rataRata.humidity,
      min: stats?.min.humidity,
      max: stats?.max.humidity,
    },
    {
      label: "Amonia",
      unit: "ppm",
      avg: stats?.rataRata.ammonia,
      min: stats?.min.ammonia,
      max: stats?.max.ammonia,
    },
    {
      label: "THI",
      unit: "",
      avg: stats?.rataRata.thiValue,
      min: stats?.min.thiValue,
      max: stats?.max.thiValue,
    },
  ];

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="neu-card h-32 animate-shimmer" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {ringkasan.map((r) => (
          <div key={r.label} className="neu-card p-5">
            <p className="label-caps text-on-surface-variant">{r.label}</p>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="flex items-center justify-center gap-1">
                  <Minus className="h-3 w-3 text-on-surface-variant/50" strokeWidth={1.5} />
                  <p className="text-[10px] font-semibold text-on-surface-variant">Rata²</p>
                </div>
                <p className="mt-1 sensor-value text-sm text-on-surface">
                  {r.avg !== null && r.avg !== undefined
                    ? `${r.avg.toFixed(1)}${r.unit ? ` ${r.unit}` : ""}`
                    : "—"}
                </p>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1">
                  <TrendingDown className="h-3 w-3 text-blue-500" strokeWidth={1.5} />
                  <p className="text-[10px] font-semibold text-on-surface-variant">Min</p>
                </div>
                <p className="mt-1 sensor-value text-sm text-on-surface">
                  {r.min !== null && r.min !== undefined
                    ? r.min.toFixed(1)
                    : "—"}
                </p>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1">
                  <TrendingUp className="h-3 w-3 text-danger" strokeWidth={1.5} />
                  <p className="text-[10px] font-semibold text-on-surface-variant">Max</p>
                </div>
                <p className="mt-1 sensor-value text-sm text-on-surface">
                  {r.max !== null && r.max !== undefined
                    ? r.max.toFixed(1)
                    : "—"}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Ringkasan jumlah alert + persentase */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="neu-card p-5">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-danger" strokeWidth={1.5} />
            <p className="label-caps text-on-surface-variant">Jumlah Peringatan</p>
          </div>
          <p className="mt-3 sensor-value text-3xl text-danger">
            {stats?.peringatan.total ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-on-surface-variant">
            dalam 24 jam terakhir
          </p>
        </div>
        <div className="neu-card p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-primary" strokeWidth={1.5} />
            <p className="label-caps text-on-surface-variant">Waktu Normal</p>
          </div>
          <p className="mt-3 sensor-value text-3xl text-primary">
            {(stats?.persentase.normal ?? 0).toFixed(1)}%
          </p>
          <p className="mt-1 text-[11px] text-on-surface-variant">
            dari {stats?.totalPembacaan ?? 0} pembacaan
          </p>
        </div>
        <div className="neu-card p-5">
          <div className="flex items-center gap-2">
            <XCircle className="h-4 w-4 text-danger" strokeWidth={1.5} />
            <p className="label-caps text-on-surface-variant">Waktu Tidak Optimal</p>
          </div>
          <p className="mt-3 sensor-value text-3xl text-danger">
            {(stats?.persentase.tidakOptimal ?? 0).toFixed(1)}%
          </p>
          <p className="mt-1 text-[11px] text-on-surface-variant">
            dari {stats?.totalPembacaan ?? 0} pembacaan
          </p>
        </div>
      </div>
    </div>
  );
}
