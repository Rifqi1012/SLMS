// Bottom navigation bar — menggantikan sidebar lateral.
// Fixed di bawah layar dengan item navigasi.
// Settings hanya tampil untuk Admin.
// Client component karena membutuhkan state, router hook, dan handler signOut.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Activity,
  Bell,
  LogOut,
  Settings,
} from "lucide-react";
import Modal from "@/components/Modal";
import { useModal } from "@/hooks/useModal";

interface SidebarProps {
  role: string;
}

// Item navigasi — icon, label, dan path
const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
  { href: "/monitoring", label: "Monitoring", icon: Activity, adminOnly: false },
  { href: "/alerts", label: "Alert", icon: Bell, adminOnly: false },
  { href: "/settings", label: "Settings", icon: Settings, adminOnly: true },
] as const;

export default function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();

  // Cek apakah link aktif (cocok atau prefix)
  const isAktif = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  // Filter item berdasarkan role
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || role === "ADMIN",
  );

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
    <>
      {/* ─── Bottom Navigation Bar ──────────────────────────────── */}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-outline-variant/30 bg-white/95 backdrop-blur-md safe-area-bottom">
        <div className="mx-auto flex h-16 max-w-lg items-center justify-around px-2">
          {visibleItems.map((item) => {
            const aktif = isAktif(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5 transition-all ${
                  aktif
                    ? "text-primary"
                    : "text-on-surface-variant hover:text-primary/70"
                }`}
              >
                <div className={`relative rounded-xl p-1.5 transition-all ${
                  aktif ? "bg-primary/10" : "group-hover:bg-primary/5"
                }`}>
                  <Icon
                    className="h-[22px] w-[22px]"
                    strokeWidth={aktif ? 2 : 1.5}
                  />
                </div>
                <span className={`text-[10px] font-semibold tracking-wide ${
                  aktif ? "text-primary" : ""
                }`}>
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* Logout button di bottom nav (mobile) */}
          <button
            type="button"
            onClick={handleLogout}
            className="group flex flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5 text-on-surface-variant transition-all hover:text-danger lg:hidden"
          >
            <div className="rounded-xl p-1.5 transition-all group-hover:bg-danger/5">
              <LogOut className="h-[22px] w-[22px]" strokeWidth={1.5} />
            </div>
            <span className="text-[10px] font-semibold tracking-wide">
              Logout
            </span>
          </button>
        </div>
      </nav>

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
    </>
  );
}
