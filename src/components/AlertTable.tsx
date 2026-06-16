// Tabel riwayat notifikasi/alert — AgroTactile Neomorphic style.
// Menampilkan kapan peringatan terjadi, jenisnya, pembacaan sensor saat itu,
// dan apakah notifikasi Telegram berhasil terkirim.

"use client";

import { useState } from "react";
import {
  Check,
  X,
  ChevronRight,
  Inbox,
} from "lucide-react";

export interface AlertTableProps {
  alerts: Array<{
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
  }>;
  isLoading?: boolean;
  // Bila true, baris bisa di-expand untuk menampilkan isi pesan Telegram.
  // Default false agar pemakaian lama tidak berubah.
  expandable?: boolean;
}

// Petakan tipe alert → label Bahasa Indonesia + warna badge
const TIPE_ALERT: Record<
  string,
  { label: string; badgeBg: string; badgeText: string }
> = {
  THI_ALERT: {
    label: "THI Tinggi",
    badgeBg: "bg-orange-500/10",
    badgeText: "text-orange-600",
  },
  AMMONIA_ALERT: {
    label: "Amonia",
    badgeBg: "bg-purple-500/10",
    badgeText: "text-purple-600",
  },
  TEMP_ALERT: {
    label: "Suhu",
    badgeBg: "bg-danger/10",
    badgeText: "text-danger",
  },
  RH_ALERT: {
    label: "Kelembapan",
    badgeBg: "bg-blue-500/10",
    badgeText: "text-blue-600",
  },
  COMBINED_ALERT: {
    label: "Gabungan",
    badgeBg: "bg-rose-500/10",
    badgeText: "text-rose-600",
  },
};

// Format Date → "12 Jun 2026 14:30"
function formatWaktu(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });
}

// Skeleton: baris-baris kosong dengan animasi shimmer
function SkeletonRows({
  count = 5,
  cols = 8,
}: {
  count?: number;
  cols?: number;
}) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <tr key={i} className="border-b border-outline-variant/10">
          {Array.from({ length: cols }).map((__, j) => (
            <td key={j} className="px-4 py-4">
              <div className="h-3 w-full animate-shimmer rounded-full" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

// Empty state — ditampilkan saat data kosong
function EmptyState({ cols = 8 }: { cols?: number }) {
  return (
    <tr>
      <td colSpan={cols} className="px-4 py-16 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-2xl bg-surface p-4">
            <Inbox className="h-10 w-10 text-on-surface-variant/30" strokeWidth={1.5} />
          </div>
          <p className="text-sm font-semibold text-on-surface">
            Belum ada peringatan
          </p>
          <p className="max-w-sm text-xs text-on-surface-variant">
            Notifikasi akan muncul di sini ketika kondisi kandang berada
            di luar batas aman.
          </p>
        </div>
      </td>
    </tr>
  );
}

export default function AlertTable({
  alerts,
  isLoading = false,
  expandable = false,
}: AlertTableProps) {
  // State expand — set berisi id baris yang sedang terbuka
  const [terbuka, setTerbuka] = useState<Set<number>>(new Set());

  // Toggle satu baris terbuka/tutup
  const toggle = (id: number) => {
    setTerbuka((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Total kolom: data 8 + kolom chevron jika expandable
  const totalKolom = expandable ? 9 : 8;

  // Header — tambah kolom kosong di depan untuk chevron bila expandable
  const headerKolom = [
    "Waktu",
    "Jenis Alert",
    "Suhu",
    "Kelembapan",
    "Amonia",
    "THI",
    "Status",
    "Terkirim",
  ];

  return (
    <div className="neu-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-outline-variant/15">
          <thead>
            <tr className="bg-surface-dim/30">
              {expandable && (
                <th scope="col" className="w-10 px-3 py-3" aria-label="Expand" />
              )}
              {headerKolom.map((kolom) => (
                <th
                  key={kolom}
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-on-surface-variant"
                >
                  {kolom}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-outline-variant/10">
            {isLoading ? (
              <SkeletonRows count={5} cols={totalKolom} />
            ) : alerts.length === 0 ? (
              <EmptyState cols={totalKolom} />
            ) : (
              alerts.map((alert) => {
                const tipe = TIPE_ALERT[alert.type] ?? {
                  label: alert.type,
                  badgeBg: "bg-surface-dim",
                  badgeText: "text-on-surface-variant",
                };
                const baseBg =
                  alert.reading.overallStatus === "Tidak Optimal"
                    ? "bg-danger/[0.03] hover:bg-danger/[0.06]"
                    : "hover:bg-primary/[0.02]";
                const isOpen = terbuka.has(alert.id);

                return (
                  // React Fragment dengan key — agar bisa render 2 <tr>
                  // (baris utama + baris ekspansi) untuk satu data
                  <FragmentRow key={alert.id}>
                    <tr className={`${baseBg} transition-colors`}>
                      {expandable && (
                        <td className="px-3 py-3 align-middle">
                          <button
                            type="button"
                            onClick={() => toggle(alert.id)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-dim/50 hover:text-on-surface"
                            aria-label={isOpen ? "Tutup detail" : "Buka detail"}
                            aria-expanded={isOpen}
                          >
                            <ChevronRight
                              className={`h-4 w-4 transition-transform ${isOpen ? "rotate-90" : ""}`}
                              strokeWidth={1.5}
                            />
                          </button>
                        </td>
                      )}

                      <td className="whitespace-nowrap px-4 py-3 text-sm text-on-surface">
                        {formatWaktu(alert.createdAt)}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${tipe.badgeBg} ${tipe.badgeText}`}
                        >
                          {tipe.label}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                        {alert.reading.temperature.toFixed(2)} °C
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                        {alert.reading.humidity.toFixed(2)} %
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                        {alert.reading.ammonia.toFixed(2)} ppm
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-sensor text-sm font-medium text-on-surface">
                        {alert.reading.thiValue.toFixed(2)}{" "}
                        <span className="text-[10px] font-normal text-on-surface-variant">
                          ({alert.reading.thiStatus})
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            alert.reading.overallStatus === "Normal"
                              ? "bg-primary/10 text-primary"
                              : "bg-danger/10 text-danger"
                          }`}
                        >
                          {alert.reading.overallStatus}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3">
                        {alert.isSent ? (
                          <div
                            className="flex items-center gap-1.5 text-primary"
                            title={
                              alert.sentAt
                                ? `Terkirim ${formatWaktu(alert.sentAt)}`
                                : "Terkirim"
                            }
                          >
                            <Check className="h-4 w-4" strokeWidth={2} />
                            <span className="text-xs font-medium">Terkirim</span>
                          </div>
                        ) : (
                          <div
                            className="flex items-center gap-1.5 text-danger"
                            title="Gagal mengirim notifikasi Telegram"
                          >
                            <X className="h-4 w-4" strokeWidth={2} />
                            <span className="text-xs font-medium">Gagal</span>
                          </div>
                        )}
                      </td>
                    </tr>

                    {/* Baris ekspansi — hanya muncul saat user klik chevron */}
                    {expandable && isOpen && (
                      <tr className="bg-surface/50">
                        <td colSpan={totalKolom} className="px-6 py-4">
                          <div className="neu-inset p-4">
                            <p className="label-caps mb-2 text-on-surface-variant">
                              Isi Pesan Telegram
                            </p>
                            {/* Pesan disimpan dengan tag HTML (parse_mode HTML).
                                Tampilkan apa adanya dalam <pre> agar pengguna
                                bisa melihat persis apa yang dikirim. */}
                            <pre className="whitespace-pre-wrap break-words font-mono-sensor text-xs leading-relaxed text-on-surface">
                              {alert.message}
                            </pre>
                          </div>
                        </td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Wrapper React.Fragment dengan props.children — dipakai agar
// satu data bisa menghasilkan dua <tr> (baris utama + ekspansi)
function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
