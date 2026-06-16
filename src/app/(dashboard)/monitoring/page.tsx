// Halaman monitoring historis — AgroTactile Neomorphic style.
//
// Komposisi:
//   1. Filter rentang waktu (quick button + date range custom)
//   2. 4 grafik tren (suhu, kelembapan, amonia, THI) dalam grid 2×2
//   3. Tabel data lengkap dengan paginasi 20 baris/halaman + Export CSV
//
// Sumber data: GET /api/sensor/history?from=...&to=...&limit=1000
// Catatan: endpoint membatasi limit ke 1000. Untuk rentang yang sangat
// panjang, hanya 1000 pembacaan terbaru yang dikembalikan.

"use client";

import { useEffect, useMemo, useState } from "react";
import SensorChart from "@/components/SensorChart";
import {
  Download,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Filter,
  Search,
} from "lucide-react";

// ────────────────────────────────────────────────────────────────────
// Tipe & helper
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
}

const PER_HALAMAN = 20;

type PresetCepat = "today" | "7days" | "30days" | "custom";

// Format Date → "YYYY-MM-DD" untuk input type="date"
function isoToDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Format ISO → "12 Jun 2026 14:30:45" untuk tampilan tabel
function formatTabel(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

// Map status ke warna badge
function badgeStatus(status: string): string {
  switch (status) {
    case "Normal":
    case "Aman":
      return "bg-primary/10 text-primary";
    case "Waspada":
    case "Stres Ringan":
      return "bg-warning/10 text-warning";
    case "Stres Sedang":
      return "bg-orange-500/10 text-orange-600";
    case "Berbahaya":
    case "Tidak Normal":
    case "Stres Berat":
      return "bg-danger/10 text-danger";
    default:
      return "bg-surface-dim text-on-surface-variant";
  }
}

// Konversi data ke string CSV. Pakai CRLF agar Excel di Windows happy.
function toCSV(rows: SensorReading[]): string {
  const header = [
    "No",
    "Waktu",
    "Suhu (°C)",
    "Status Suhu",
    "Kelembapan (%)",
    "Status Kelembapan",
    "Amonia (ppm)",
    "Status Amonia",
    "THI",
    "Status THI",
    "Status Kandang",
  ];
  const escape = (val: string | number) => {
    const s = String(val);
    // Bungkus dengan tanda kutip & escape kutip ganda internal
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.map((r, i) =>
    [
      i + 1,
      formatTabel(r.createdAt),
      r.temperature.toFixed(2),
      r.tempStatus,
      r.humidity.toFixed(2),
      r.humidityStatus,
      r.ammonia.toFixed(2),
      r.ammoniaStatus,
      r.thiValue.toFixed(2),
      r.thiStatus,
      r.overallStatus,
    ]
      .map(escape)
      .join(","),
  );
  return [header.join(","), ...lines].join("\r\n");
}

// Hitung from & to date berdasarkan preset cepat
function rentangPreset(preset: PresetCepat): { from: Date; to: Date } | null {
  const sekarang = new Date();
  if (preset === "today") {
    const awal = new Date(sekarang);
    awal.setHours(0, 0, 0, 0);
    return { from: awal, to: sekarang };
  }
  if (preset === "7days") {
    return {
      from: new Date(sekarang.getTime() - 7 * 24 * 60 * 60 * 1000),
      to: sekarang,
    };
  }
  if (preset === "30days") {
    return {
      from: new Date(sekarang.getTime() - 30 * 24 * 60 * 60 * 1000),
      to: sekarang,
    };
  }
  return null;
}

// ────────────────────────────────────────────────────────────────────
// Komponen utama
// ────────────────────────────────────────────────────────────────────
export default function MonitoringPage() {
  // ─── State filter ─────────────────────────────────────────────
  const [preset, setPreset] = useState<PresetCepat>("today");

  // Default custom date: hari ini
  const hariIni = new Date();
  const [dariTanggal, setDariTanggal] = useState<string>(isoToDateInput(hariIni));
  const [sampaiTanggal, setSampaiTanggal] = useState<string>(isoToDateInput(hariIni));

  // ─── State data ───────────────────────────────────────────────
  const [data, setData] = useState<SensorReading[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [errorPesan, setErrorPesan] = useState<string | null>(null);

  // ─── State paginasi ───────────────────────────────────────────
  const [halaman, setHalaman] = useState<number>(1);

  // ─── Fetch data sesuai filter ────────────────────────────────
  // Dipanggil saat mount dan saat user klik "Terapkan Filter" / preset
  async function fetchData(from: Date, to: Date) {
    setLoading(true);
    setErrorPesan(null);
    try {
      const url = `/api/sensor/history?from=${from.toISOString()}&to=${to.toISOString()}&limit=1000`;
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Gagal mengambil data");
      setData(json.data ?? []);
      setTotal(json.total ?? 0);
      setHalaman(1); // reset ke halaman 1 setiap filter berubah
    } catch (err) {
      console.error("[monitoring] Gagal fetch:", err);
      setErrorPesan(
        err instanceof Error ? err.message : "Terjadi kesalahan tak terduga.",
      );
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }

  // Load awal: "Hari Ini"
  useEffect(() => {
    const r = rentangPreset("today")!;
    fetchData(r.from, r.to);
  }, []);

  // Handler tombol preset
  function pilihPreset(p: PresetCepat) {
    setPreset(p);
    const r = rentangPreset(p);
    if (r) {
      // Sinkronkan input tanggal kustom dengan preset (UX bagus)
      setDariTanggal(isoToDateInput(r.from));
      setSampaiTanggal(isoToDateInput(r.to));
      fetchData(r.from, r.to);
    }
  }

  // Handler tombol "Terapkan Filter" untuk rentang kustom
  function terapkanFilter() {
    setPreset("custom");
    const from = new Date(`${dariTanggal}T00:00:00`);
    const to = new Date(`${sampaiTanggal}T23:59:59`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      setErrorPesan("Tanggal tidak valid.");
      return;
    }
    if (from > to) {
      setErrorPesan('Tanggal "dari" tidak boleh lebih besar dari "sampai".');
      return;
    }
    fetchData(from, to);
  }

  // ─── Data untuk chart (di-memoize agar Recharts tidak re-render) ──
  const dataChart = useMemo(
    () =>
      data.map((r) => ({
        createdAt: r.createdAt,
        temperature: r.temperature,
        humidity: r.humidity,
        ammonia: r.ammonia,
        thiValue: r.thiValue,
      })),
    [data],
  );

  // ─── Data untuk tabel (paginasi sisi-klien) ──────────────────
  const totalHalaman = Math.max(1, Math.ceil(data.length / PER_HALAMAN));
  const dataHalaman = useMemo(
    () =>
      data.slice((halaman - 1) * PER_HALAMAN, halaman * PER_HALAMAN),
    [data, halaman],
  );

  // ─── Handler Export CSV ──────────────────────────────────────
  function exportCSV() {
    if (data.length === 0) return;
    const csv = toCSV(data);
    // Tambahkan BOM agar Excel mengenali UTF-8
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const fileName = `monitoring_${dariTanggal}_sd_${sampaiTanggal}.csv`;
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 animate-fade-in">
      {/* ═══ 1. FILTER ═══════════════════════════════════════════ */}
      <section className="neu-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="h-4 w-4 text-on-surface-variant" strokeWidth={1.5} />
          <h3 className="label-caps text-on-surface-variant">
            Filter Rentang Waktu
          </h3>
        </div>

        {/* Tombol preset cepat */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "today", label: "Hari Ini" },
              { key: "7days", label: "7 Hari" },
              { key: "30days", label: "30 Hari" },
            ] as const
          ).map((p) => {
            const aktif = preset === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => pilihPreset(p.key)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition-all ${
                  aktif
                    ? "bg-primary text-white shadow-md"
                    : "bg-surface-dim text-on-surface-variant hover:bg-surface-dim/80"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Date range kustom */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="label-caps mb-1.5 block text-on-surface-variant">
              Dari Tanggal
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant/50" strokeWidth={1.5} />
              <input
                type="date"
                value={dariTanggal}
                onChange={(e) => setDariTanggal(e.target.value)}
                className="neu-inset w-full py-2.5 pl-10 pr-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <div className="flex-1">
            <label className="label-caps mb-1.5 block text-on-surface-variant">
              Sampai Tanggal
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant/50" strokeWidth={1.5} />
              <input
                type="date"
                value={sampaiTanggal}
                onChange={(e) => setSampaiTanggal(e.target.value)}
                className="neu-inset w-full py-2.5 pl-10 pr-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <button
            type="button"
            onClick={terapkanFilter}
            className="flex items-center justify-center gap-2 rounded-btn bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-primary-dark active:shadow-neu-pressed"
          >
            <Search className="h-4 w-4" strokeWidth={1.5} />
            Terapkan
          </button>
        </div>

        {errorPesan && (
          <p className="mt-3 text-sm text-danger">{errorPesan}</p>
        )}

        {!loading && data.length > 0 && (
          <p className="mt-3 text-xs text-on-surface-variant">
            Menampilkan {data.length} dari {total} pembacaan.
            {total > data.length && (
              <span className="ml-1 text-warning">
                (Batas 1000 baris — gunakan rentang lebih pendek untuk hasil lengkap.)
              </span>
            )}
          </p>
        )}
      </section>

      {/* ═══ 2. GRAFIK HISTORIS ═════════════════════════════════ */}
      <section>
        <h3 className="label-caps mb-4 text-on-surface-variant">
          Tren Parameter
        </h3>
        {loading ? (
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
              Tidak ada data pada rentang yang dipilih.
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

      {/* ═══ 3. TABEL DATA LENGKAP ══════════════════════════════ */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="label-caps text-on-surface-variant">
            Data Lengkap
          </h3>
          <button
            type="button"
            onClick={exportCSV}
            disabled={loading || data.length === 0}
            className="inline-flex items-center gap-2 rounded-btn bg-primary px-4 py-2 text-sm font-semibold text-white shadow-md transition-all hover:bg-primary-dark active:shadow-neu-pressed disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
            Export CSV
          </button>
        </div>

        <div className="neu-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-outline-variant/15">
              <thead>
                <tr className="bg-surface-dim/30">
                  {[
                    "No",
                    "Waktu",
                    "Suhu",
                    "Status Suhu",
                    "Kelembapan",
                    "Status RH",
                    "Amonia",
                    "Status Amonia",
                    "THI",
                    "Status THI",
                    "Status Kandang",
                  ].map((kol) => (
                    <th
                      key={kol}
                      className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-on-surface-variant"
                    >
                      {kol}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/10">
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 11 }).map((__, j) => (
                        <td key={j} className="px-4 py-4">
                          <div className="h-3 animate-shimmer rounded-full" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : dataHalaman.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="px-4 py-12 text-center text-sm text-on-surface-variant"
                    >
                      Tidak ada data pada rentang yang dipilih.
                    </td>
                  </tr>
                ) : (
                  dataHalaman.map((r, idx) => {
                    const nomor = (halaman - 1) * PER_HALAMAN + idx + 1;
                    const baseBg =
                      r.overallStatus === "Tidak Optimal"
                        ? "bg-danger/[0.03] hover:bg-danger/[0.06]"
                        : "hover:bg-primary/[0.02]";
                    return (
                      <tr key={r.id} className={`${baseBg} transition-colors`}>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-on-surface-variant">
                          {nomor}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-on-surface">
                          {formatTabel(r.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                          {r.temperature.toFixed(2)} °C
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeStatus(r.tempStatus)}`}>
                            {r.tempStatus}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                          {r.humidity.toFixed(2)} %
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeStatus(r.humidityStatus)}`}>
                            {r.humidityStatus}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                          {r.ammonia.toFixed(2)} ppm
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeStatus(r.ammoniaStatus)}`}>
                            {r.ammoniaStatus}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                          {r.thiValue.toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badgeStatus(r.thiStatus)}`}>
                            {r.thiStatus}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              r.overallStatus === "Normal"
                                ? "bg-primary/10 text-primary"
                                : "bg-danger/10 text-danger"
                            }`}
                          >
                            {r.overallStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {!loading && data.length > 0 && (
            <div className="flex items-center justify-between border-t border-outline-variant/15 bg-surface-dim/20 px-4 py-3 text-sm text-on-surface-variant">
              <p>
                Halaman {halaman} dari {totalHalaman} · Total {data.length} pembacaan
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                  disabled={halaman === 1}
                  className="inline-flex items-center gap-1.5 rounded-btn bg-surface px-3 py-1.5 text-sm font-medium text-on-surface shadow-neu-flat transition-all hover:shadow-neu-raised disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setHalaman((h) => Math.min(totalHalaman, h + 1))
                  }
                  disabled={halaman >= totalHalaman}
                  className="inline-flex items-center gap-1.5 rounded-btn bg-surface px-3 py-1.5 text-sm font-medium text-on-surface shadow-neu-flat transition-all hover:shadow-neu-raised disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Berikutnya
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
