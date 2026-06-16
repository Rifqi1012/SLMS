// Halaman riwayat alert/notifikasi — AgroTactile Neomorphic style.
//
// Komposisi:
//   1. Kartu ringkasan: total alert hari ini, 7 hari, dan alert terakhir
//   2. Filter: jenis alert (dropdown) + rentang tanggal
//   3. Tabel alert (komponen AlertTable, mode expandable) + paginasi
//
// Sumber data: GET /api/notifications?limit=100&page=1
// Filter dilakukan di sisi klien (endpoint belum dukung filter).

"use client";

import { useEffect, useMemo, useState } from "react";
import AlertTable from "@/components/AlertTable";
import {
  CalendarDays,
  CalendarRange,
  Bell,
  Filter,
  RotateCcw,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface NotifikasiItem {
  id: number;
  type: string;
  message: string;
  isSent: boolean;
  sentAt: string | null;
  createdAt: string;
  reading: {
    temperature: number;
    humidity: number;
    ammonia: number;
    thiValue: number;
    thiStatus: string;
    overallStatus: string;
  };
}

const PER_HALAMAN = 20;

// Label tipe alert untuk dropdown filter & kartu ringkasan
const LABEL_TIPE: Record<string, string> = {
  THI_ALERT: "THI",
  AMMONIA_ALERT: "Amonia",
  TEMP_ALERT: "Suhu",
  RH_ALERT: "Kelembapan",
  COMBINED_ALERT: "Gabungan",
};

function formatWaktuRingkas(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

function isoToDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// Periksa apakah suatu ISO timestamp jatuh di "hari ini" (zona lokal)
function isHariIni(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

// Periksa apakah ISO timestamp dalam 7 hari terakhir
function isDalam7Hari(iso: string): boolean {
  const d = new Date(iso).getTime();
  return d >= Date.now() - 7 * 24 * 60 * 60 * 1000;
}

// ════════════════════════════════════════════════════════════════════
export default function AlertsPage() {
  const [data, setData] = useState<NotifikasiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorPesan, setErrorPesan] = useState<string | null>(null);

  // Filter
  const [filterTipe, setFilterTipe] = useState<string>("ALL");
  const [dariTanggal, setDariTanggal] = useState<string>("");
  const [sampaiTanggal, setSampaiTanggal] = useState<string>("");

  // Paginasi sisi-klien
  const [halaman, setHalaman] = useState<number>(1);

  // ─── Fetch awal: ambil 100 notifikasi terbaru ─────────────────
  useEffect(() => {
    async function muat() {
      setLoading(true);
      setErrorPesan(null);
      try {
        const res = await fetch("/api/notifications?page=1&limit=100");
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Gagal mengambil data");
        setData(json.data ?? []);
      } catch (err) {
        console.error("[alerts] Gagal fetch:", err);
        setErrorPesan(
          err instanceof Error ? err.message : "Terjadi kesalahan tak terduga.",
        );
        setData([]);
      } finally {
        setLoading(false);
      }
    }
    muat();
  }, []);

  // ─── Hitung statistik ringkasan ───────────────────────────────
  const totalHariIni = useMemo(
    () => data.filter((d) => isHariIni(d.createdAt)).length,
    [data],
  );
  const total7Hari = useMemo(
    () => data.filter((d) => isDalam7Hari(d.createdAt)).length,
    [data],
  );
  const alertTerakhir = data[0]; // data sudah DESC dari API

  // ─── Filter data ──────────────────────────────────────────────
  const dataTerfilter = useMemo(() => {
    return data.filter((d) => {
      // Filter berdasarkan tipe
      if (filterTipe !== "ALL" && d.type !== filterTipe) return false;

      // Filter berdasarkan rentang tanggal
      const tWaktu = new Date(d.createdAt).getTime();
      if (dariTanggal) {
        const from = new Date(`${dariTanggal}T00:00:00`).getTime();
        if (tWaktu < from) return false;
      }
      if (sampaiTanggal) {
        const to = new Date(`${sampaiTanggal}T23:59:59`).getTime();
        if (tWaktu > to) return false;
      }
      return true;
    });
  }, [data, filterTipe, dariTanggal, sampaiTanggal]);

  // ─── Paginasi sisi-klien dari hasil filter ────────────────────
  const totalHalaman = Math.max(1, Math.ceil(dataTerfilter.length / PER_HALAMAN));
  const dataHalaman = useMemo(
    () =>
      dataTerfilter.slice(
        (halaman - 1) * PER_HALAMAN,
        halaman * PER_HALAMAN,
      ),
    [dataTerfilter, halaman],
  );

  // Reset ke halaman 1 kalau filter berubah
  useEffect(() => {
    setHalaman(1);
  }, [filterTipe, dariTanggal, sampaiTanggal]);

  // Helper reset filter
  function resetFilter() {
    setFilterTipe("ALL");
    setDariTanggal("");
    setSampaiTanggal("");
  }

  // ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 animate-fade-in">
      {/* ═══ 1. RINGKASAN STATISTIK ═══════════════════════════════ */}
      <section>
        <h3 className="label-caps mb-4 text-on-surface-variant">
          Ringkasan
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <KartuRingkasan
            title="Alert Hari Ini"
            value={totalHariIni}
            Icon={CalendarDays}
            color="danger"
            isLoading={loading}
          />
          <KartuRingkasan
            title="Alert 7 Hari Terakhir"
            value={total7Hari}
            Icon={CalendarRange}
            color="warning"
            isLoading={loading}
          />
          <KartuAlertTerakhir alert={alertTerakhir} isLoading={loading} />
        </div>
      </section>

      {/* ═══ 2. FILTER ════════════════════════════════════════════ */}
      <section className="neu-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="h-4 w-4 text-on-surface-variant" strokeWidth={1.5} />
          <h3 className="label-caps text-on-surface-variant">Filter</h3>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label-caps mb-1.5 block text-on-surface-variant">
              Jenis Alert
            </label>
            <select
              value={filterTipe}
              onChange={(e) => setFilterTipe(e.target.value)}
              className="neu-inset w-full px-3 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="ALL">Semua</option>
              <option value="THI_ALERT">THI</option>
              <option value="AMMONIA_ALERT">Amonia</option>
              <option value="TEMP_ALERT">Suhu</option>
              <option value="RH_ALERT">Kelembapan</option>
              <option value="COMBINED_ALERT">Gabungan</option>
            </select>
          </div>
          <div>
            <label className="label-caps mb-1.5 block text-on-surface-variant">
              Dari Tanggal
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant/50" strokeWidth={1.5} />
              <input
                type="date"
                value={dariTanggal}
                onChange={(e) => setDariTanggal(e.target.value)}
                max={sampaiTanggal || undefined}
                className="neu-inset w-full py-2.5 pl-10 pr-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <div>
            <label className="label-caps mb-1.5 block text-on-surface-variant">
              Sampai Tanggal
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant/50" strokeWidth={1.5} />
              <input
                type="date"
                value={sampaiTanggal}
                onChange={(e) => setSampaiTanggal(e.target.value)}
                min={dariTanggal || undefined}
                max={isoToDateInput(new Date())}
                className="neu-inset w-full py-2.5 pl-10 pr-3 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={resetFilter}
              className="flex w-full items-center justify-center gap-2 rounded-btn bg-surface-dim px-4 py-2.5 text-sm font-semibold text-on-surface-variant transition-all hover:bg-surface-dim/80"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
              Reset Filter
            </button>
          </div>
        </div>

        {errorPesan && (
          <p className="mt-3 text-sm text-danger">{errorPesan}</p>
        )}

        {!loading && (
          <p className="mt-3 text-xs text-on-surface-variant">
            Menampilkan {dataTerfilter.length} dari {data.length} alert yang dimuat.
          </p>
        )}
      </section>

      {/* ═══ 3. TABEL ALERT ════════════════════════════════════════ */}
      <section>
        <h3 className="label-caps mb-4 text-on-surface-variant">
          Daftar Alert
        </h3>

        <AlertTable
          alerts={dataHalaman}
          isLoading={loading}
          expandable
        />

        {/* Paginasi */}
        {!loading && dataTerfilter.length > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-card bg-surface-dim/30 px-4 py-3 text-sm text-on-surface-variant">
            <p>
              Halaman {halaman} dari {totalHalaman} · Total{" "}
              {dataTerfilter.length} alert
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
      </section>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// Sub-komponen kartu ringkasan
// ════════════════════════════════════════════════════════════════════

import type { LucideIcon } from "lucide-react";

interface KartuProps {
  title: string;
  value: number | string;
  Icon: LucideIcon;
  color: "danger" | "warning" | "primary";
  isLoading?: boolean;
}

function KartuRingkasan({ title, value, Icon, color, isLoading }: KartuProps) {
  const colorMap = {
    danger: { text: "text-danger", bg: "bg-danger/10" },
    warning: { text: "text-warning", bg: "bg-warning/10" },
    primary: { text: "text-primary", bg: "bg-primary/10" },
  };
  const c = colorMap[color];

  if (isLoading) {
    return <div className="neu-card h-28 animate-shimmer" />;
  }

  return (
    <div className="neu-card p-5">
      <div className="flex items-center justify-between">
        <p className="label-caps text-on-surface-variant">{title}</p>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.bg}`}>
          <Icon className={`h-5 w-5 ${c.text}`} strokeWidth={1.5} />
        </div>
      </div>
      <p className={`mt-3 sensor-value text-4xl ${c.text}`}>{value}</p>
    </div>
  );
}

function KartuAlertTerakhir({
  alert,
  isLoading,
}: {
  alert: NotifikasiItem | undefined;
  isLoading: boolean;
}) {
  if (isLoading) {
    return <div className="neu-card h-28 animate-shimmer" />;
  }

  return (
    <div className="neu-card p-5">
      <div className="flex items-center justify-between">
        <p className="label-caps text-on-surface-variant">Alert Terakhir</p>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger/10">
          <Bell className="h-5 w-5 text-danger" strokeWidth={1.5} />
        </div>
      </div>
      {alert ? (
        <>
          <p className="mt-3 text-base font-bold text-on-surface">
            {LABEL_TIPE[alert.type] ?? alert.type}
          </p>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            {formatWaktuRingkas(alert.createdAt)}
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm text-on-surface-variant">Belum ada alert</p>
      )}
    </div>
  );
}
