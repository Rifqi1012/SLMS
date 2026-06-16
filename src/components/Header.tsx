// Header atas dashboard — neomorphic flat bar, responsif.
//
// MOBILE (< lg):
//   - Kiri : ikon + nama halaman
//   - Kanan: indikator SSE dot saja (compact)
//   (user info & logout ada di bottom nav)
//
// DESKTOP (>= lg):
//   - Kiri  : logo + nama sistem (flex-shrink-0)
//   - Tengah: status real-time badge + jam (flex-1, justify-center)
//   - Kanan : nama admin + avatar + tombol logout (flex-shrink-0)

"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { Wifi, WifiOff, Clock, Milk, LogOut } from "lucide-react";
import Modal from "@/components/Modal";
import { useModal } from "@/hooks/useModal";

// ── Props ──────────────────────────────────────────────────────────
export interface HeaderProps {
  name?: string;
  username?: string;
}

// Petakan pathname → judul halaman. Kalau path tidak terdaftar,
// fallback ke "Dashboard".
const JUDUL: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/monitoring": "Monitoring Sensor",
  "/alerts": "Riwayat Alert",
  "/settings": "Pengaturan",
};

function getJudul(pathname: string): string {
  // Cocokkan prefix terpanjang yang valid
  if (JUDUL[pathname]) return JUDUL[pathname];
  for (const path of Object.keys(JUDUL)) {
    if (pathname.startsWith(path + "/")) return JUDUL[path];
  }
  return "Dashboard";
}

// Format Date → "Kamis, 12 Juni 2026 14:30:45"
function formatWaktu(d: Date): string {
  return d.toLocaleString("id-ID", {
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

export default function Header({ name, username }: HeaderProps) {
  const pathname = usePathname();
  const judul = getJudul(pathname);

  // Jam berjalan — inisialisasi dengan null agar tidak hydration mismatch
  // (server-side render tidak punya akses ke waktu klien)
  const [waktu, setWaktu] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setWaktu(formatWaktu(new Date()));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  // Status koneksi SSE: "connecting" | "online" | "offline"
  const [statusSSE, setStatusSSE] = useState<
    "connecting" | "online" | "offline"
  >("connecting");

  useEffect(() => {
    const es = new EventSource("/api/stream");
    es.onopen = () => setStatusSSE("online");
    es.onerror = () => setStatusSSE("offline");
    return () => es.close();
  }, []);

  // Warna & label indikator real-time
  const statusConfig = {
    online: {
      color: "text-primary bg-primary/10",
      dot: "bg-primary",
      label: "Real-time",
      Icon: Wifi,
    },
    connecting: {
      color: "text-warning bg-warning/10",
      dot: "bg-warning",
      label: "Connecting...",
      Icon: Wifi,
    },
    offline: {
      color: "text-danger bg-danger/10",
      dot: "bg-danger",
      label: "Offline",
      Icon: WifiOff,
    },
  };

  const sse = statusConfig[statusSSE];
  const SseIcon = sse.Icon;

  // Inisial nama user
  const inisial = name ? name.slice(0, 1).toUpperCase() : "?";

  // Modal konfirmasi logout
  const { modal, closeModal, showConfirm } = useModal();
  const handleLogout = () => {
    showConfirm(
      "Konfirmasi Logout",
      "Apakah kamu yakin ingin keluar dari sistem monitoring?",
      () => signOut({ callbackUrl: "/login" }),
      {
        confirmText: "Ya, Keluar",
        cancelText: "Batal",
        confirmButtonVariant: "warning",
      },
    );
  };

  return (
    <header className="sticky top-0 z-30 overflow-visible bg-white/90 backdrop-blur-md">
      {/* ── MOBILE TOPBAR (< lg) ──────────────────────────────── */}
      <div className="flex items-center justify-between px-4 py-3 md:px-6 lg:hidden">
        {/* Kiri: ikon + nama halaman */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
            <Milk className="h-4 w-4 text-primary" strokeWidth={1.5} />
          </div>
          <h2 className="text-base font-bold text-on-surface">{judul}</h2>
        </div>

        {/* Kanan: SSE dot + user avatar icon (compact) */}
        <div className="flex items-center gap-2.5">
          {/* SSE indicator — dot only on mobile */}
          <div className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 ${sse.color}`}>
            <span className="relative flex h-2 w-2">
              {statusSSE === "online" && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${sse.dot}`}
              />
            </span>
            <span className="text-[10px] font-semibold">{sse.label}</span>
          </div>

          {/* User avatar (tanpa nama, hanya ikon) */}
          {name && (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
              {inisial}
            </div>
          )}
        </div>
      </div>

      {/* ── DESKTOP TOPBAR (>= lg) ────────────────────────────── */}
      <div className="hidden items-center justify-between px-6 py-3 lg:flex lg:px-8">
        {/* KIRI: logo + nama sistem (flex-shrink-0) */}
        <div className="flex flex-shrink-0 items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <Milk className="h-5 w-5 text-primary" strokeWidth={1.5} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-on-surface">{judul}</h2>
            <p className="text-[11px] font-medium text-on-surface-variant">
              Smart Livestock Monitoring System
            </p>
          </div>
        </div>

        {/* TENGAH: status real-time badge + jam (flex-1, centered) */}
        <div className="flex flex-1 items-center justify-center gap-3">
          {/* Indikator koneksi real-time */}
          <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 ${sse.color}`}>
            <span className="relative flex h-2 w-2">
              {statusSSE === "online" && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${sse.dot}`}
              />
            </span>
            <SseIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="text-xs font-semibold">{sse.label}</span>
          </div>

          {/* Jam berjalan */}
          <div className="flex items-center gap-2 rounded-full bg-surface px-3 py-1.5">
            <Clock className="h-3.5 w-3.5 text-on-surface-variant" strokeWidth={1.5} />
            <span className="text-xs font-medium text-on-surface-variant">
              {waktu ?? "Memuat..."}
            </span>
          </div>
        </div>

        {/* KANAN: nama admin + tombol logout (flex-shrink-0) */}
        {name && (
          <div className="flex flex-shrink-0 items-center gap-3">
            <div className="flex items-center gap-2.5 rounded-full bg-surface px-4 py-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                {inisial}
              </div>
              <div className="text-right">
                <p className="whitespace-nowrap text-sm font-semibold text-on-surface">
                  {name}
                </p>
                <p className="whitespace-nowrap text-[10px] text-on-surface-variant">
                  @{username}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-on-surface-variant transition-all hover:bg-danger/10 hover:text-danger"
              aria-label="Logout"
              title="Logout"
            >
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>

      {/* Subtle bottom border */}
      <div className="h-px bg-gradient-to-r from-transparent via-outline-variant/40 to-transparent" />

      {/* Modal konfirmasi logout */}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
        message={modal.message}
        confirmText={modal.confirmText}
        cancelText={modal.cancelText}
        onConfirm={modal.onConfirm}
        confirmButtonVariant={modal.confirmButtonVariant}
      />
    </header>
  );
}
