// Komponen Modal reusable — menangani 5 jenis dialog:
//   - success / error / warning / info → 1 tombol "Tutup"
//   - confirm                          → 2 tombol "Batal" + tombol aksi
//
// Animasi: scale 0.95 → 1 dan opacity 0 → 1 saat muncul (animate-modal-in).
// Klik overlay gelap menutup modal (kecuali saat isLoading).
// Tombol Esc juga menutup modal.

"use client";

import { useEffect } from "react";
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Info,
  Loader2,
} from "lucide-react";

export type ModalType = "success" | "error" | "warning" | "confirm" | "info";
export type ConfirmButtonVariant = "danger" | "warning" | "primary";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: ModalType;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  isLoading?: boolean;
  confirmButtonVariant?: ConfirmButtonVariant;
}

// Konfigurasi ikon + warna untuk tiap tipe modal
const ICON_CONFIG: Record<
  ModalType,
  { Icon: typeof CheckCircle; bg: string; color: string }
> = {
  success: { Icon: CheckCircle,   bg: "bg-[#DCFCE7]", color: "#16A34A" },
  error:   { Icon: XCircle,       bg: "bg-[#FEE2E2]", color: "#DC2626" },
  warning: { Icon: AlertTriangle, bg: "bg-[#FEF3C7]", color: "#D97706" },
  confirm: { Icon: AlertTriangle, bg: "bg-[#FEF3C7]", color: "#D97706" },
  info:    { Icon: Info,          bg: "bg-[#DBEAFE]", color: "#2563EB" },
};

// Warna tombol konfirmasi sesuai konteks
const VARIANT_BG: Record<ConfirmButtonVariant, string> = {
  danger:  "bg-[#EF4444] hover:bg-[#DC2626]",
  warning: "bg-[#F59E0B] hover:bg-[#D97706]",
  primary: "bg-[#10B981] hover:bg-[#059669]",
};

export default function Modal({
  isOpen,
  onClose,
  type,
  title,
  message,
  confirmText = "Ya, Lanjutkan",
  cancelText = "Batal",
  onConfirm,
  isLoading = false,
  confirmButtonVariant = "primary",
}: ModalProps) {
  // Tombol Esc untuk menutup modal
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoading) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen) return null;

  const cfg = ICON_CONFIG[type];
  const IconComp = cfg.Icon;
  const isConfirm = type === "confirm";

  // Klik overlay tidak menutup saat sedang proses
  function clickOverlay() {
    if (!isLoading) onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm animate-fade-in"
      onClick={clickOverlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="mx-4 w-full max-w-sm rounded-[24px] bg-white p-6 shadow-[0_20px_60px_rgba(0,0,0,0.15)] animate-modal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Ikon lingkaran ───────────────────────────────────── */}
        <div className="mb-4 flex justify-center">
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-full ${cfg.bg}`}
          >
            <IconComp
              size={32}
              color={cfg.color}
              strokeWidth={1.75}
            />
          </div>
        </div>

        {/* ── Judul ────────────────────────────────────────────── */}
        <h2
          id="modal-title"
          className="mb-2 text-center text-[18px] font-black text-[#1A1A1A]"
        >
          {title}
        </h2>

        {/* ── Pesan ────────────────────────────────────────────── */}
        <p className="mb-6 text-center text-[14px] leading-relaxed text-[#6B7280]">
          {message}
        </p>

        {/* ── Tombol ───────────────────────────────────────────── */}
        {isConfirm ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="h-[48px] rounded-[14px] bg-[#F3F4F6] text-[14px] font-bold text-[#6B7280] transition-colors hover:bg-[#E5E7EB] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {cancelText}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className={`flex h-[48px] items-center justify-center gap-2 rounded-[14px] text-[14px] font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-70 ${VARIANT_BG[confirmButtonVariant]}`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                  Memproses...
                </>
              ) : (
                confirmText
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="h-[48px] w-full rounded-[14px] bg-[#10B981] text-[14px] font-bold text-white transition-colors hover:bg-[#059669]"
          >
            Tutup
          </button>
        )}
      </div>
    </div>
  );
}
