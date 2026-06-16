// Halaman Pengaturan — AgroTactile Neomorphic style.
// HANYA bisa diakses oleh user dengan role ADMIN.
// Jika bukan admin, redirect ke /dashboard.
//
// 2 Tab (pill-style seperti di Monitoring):
//   1. Threshold — form edit batas sensor (suhu, kelembapan, amonia)
//   2. Kelola User — tabel user + tambah/hapus user
//
// Semua notifikasi (sukses/gagal) & konfirmasi hapus pakai komponen
// <Modal/> reusable lewat hook useModal().

"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Settings,
  Thermometer,
  Droplets,
  Wind,
  Save,
  Loader2,
  Users,
  UserPlus,
  Trash2,
  ShieldCheck,
  Shield,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import Modal from "@/components/Modal";
import { useModal } from "@/hooks/useModal";

// ────────────────────────────────────────────────────────────────────
// Tipe
// ────────────────────────────────────────────────────────────────────

interface ThresholdData {
  tempMin: number;
  tempMax: number;
  humidityMin: number;
  humidityMax: number;
  ammoniaSafe: number;
  ammoniaWarning: number;
  updatedAt: string | null;
  updatedBy: string | null;
}

interface UserData {
  id: number;
  username: string;
  name: string;
  role: "ADMIN" | "PETUGAS";
  createdAt: string;
}

// ────────────────────────────────────────────────────────────────────
// Komponen utama
// ────────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"threshold" | "users">("threshold");

  // Redirect PETUGAS ke dashboard
  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "ADMIN") {
      router.replace("/dashboard");
    }
  }, [status, session, router]);

  // Loading state
  if (status === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Guard: non-admin
  if (session?.user?.role !== "ADMIN") {
    return null;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* ─── Header ───────────────────────────────────────────── */}
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10">
          <Settings className="h-6 w-6 text-primary" strokeWidth={1.5} />
        </div>
        <div>
          <h1 className="text-xl font-bold text-on-surface">Pengaturan</h1>
          <p className="text-xs text-on-surface-variant">
            Konfigurasi threshold sensor &amp; kelola user
          </p>
        </div>
      </div>

      {/* ─── Tab Switcher (pill-style) ────────────────────────── */}
      <div className="flex gap-2">
        {(
          [
            { key: "threshold", label: "Threshold", icon: Thermometer },
            { key: "users", label: "Kelola User", icon: Users },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? "bg-primary text-white shadow-md"
                  : "bg-surface-dim text-on-surface-variant hover:bg-surface-dim/80"
              }`}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ─── Tab Content ──────────────────────────────────────── */}
      {activeTab === "threshold" ? (
        <TabThreshold />
      ) : (
        <TabUsers currentUserId={session.user.id} />
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// Tab 1: Threshold
// ════════════════════════════════════════════════════════════════════

function TabThreshold() {
  const [data, setData] = useState<ThresholdData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { modal, closeModal, showSuccess, showError } = useModal();

  // Form state
  const [form, setForm] = useState({
    tempMin: 18,
    tempMax: 25,
    humidityMin: 60,
    humidityMax: 70,
    ammoniaSafe: 10,
    ammoniaWarning: 25,
  });

  // Fetch threshold aktif
  useEffect(() => {
    fetch("/api/settings/threshold")
      .then((r) => r.json())
      .then((d: ThresholdData) => {
        setData(d);
        setForm({
          tempMin: d.tempMin,
          tempMax: d.tempMax,
          humidityMin: d.humidityMin,
          humidityMax: d.humidityMax,
          ammoniaSafe: d.ammoniaSafe,
          ammoniaWarning: d.ammoniaWarning,
        });
      })
      .catch((err) => {
        console.error("[settings] Gagal fetch threshold:", err);
        showError(
          "Gagal Memuat Threshold",
          "Tidak bisa mengambil konfigurasi dari server. Coba refresh halaman.",
        );
      })
      .finally(() => setLoading(false));
    // showError stabil per render, aman untuk dipanggil sekali di mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateField(field: keyof typeof form, value: string) {
    const num = parseFloat(value);
    if (!Number.isNaN(num)) {
      setForm((prev) => ({ ...prev, [field]: num }));
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/threshold", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        const detail = Array.isArray(json.details)
          ? json.details.join(" ")
          : json.error ?? "";
        showError(
          "Gagal Menyimpan Threshold",
          detail ||
            "Terjadi kesalahan saat menyimpan konfigurasi. Silakan coba lagi.",
        );
        return;
      }
      setData(json);
      showSuccess(
        "Threshold Berhasil Diperbarui",
        "Konfigurasi batas normal kandang telah disimpan dan langsung berlaku.",
      );
    } catch {
      showError(
        "Gagal Menyimpan Threshold",
        "Terjadi kesalahan saat menyimpan konfigurasi. Silakan coba lagi.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="neu-card h-56 animate-shimmer" />
        ))}
      </div>
    );
  }

  // data dipertahankan untuk audit footer (siapa yang ubah terakhir)
  const lastUpdatedBy = data?.updatedBy;
  const lastUpdatedAt = data?.updatedAt;

  return (
    <div className="space-y-5">
      {/* Grid 3 kartu threshold */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* ── Card Suhu ── */}
        <div className="neu-card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-danger/10">
              <Thermometer className="h-5 w-5 text-danger" strokeWidth={1.5} />
            </div>
            <div>
              <p className="text-sm font-bold text-on-surface">
                Batas Suhu (°C)
              </p>
              <p className="text-[10px] text-on-surface-variant">
                Rentang nyaman sapi perah Friesian Holstein
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-caps mb-1.5 block text-on-surface-variant">
                Minimum
              </label>
              <input
                type="number"
                step="0.5"
                value={form.tempMin}
                onChange={(e) => updateField("tempMin", e.target.value)}
                className="neu-inset w-full px-3 py-2.5 text-sm font-mono-sensor text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="label-caps mb-1.5 block text-on-surface-variant">
                Maksimum
              </label>
              <input
                type="number"
                step="0.5"
                value={form.tempMax}
                onChange={(e) => updateField("tempMax", e.target.value)}
                className="neu-inset w-full px-3 py-2.5 text-sm font-mono-sensor text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-on-surface-variant">
            Saat ini:{" "}
            <span className="font-semibold text-on-surface">
              {form.tempMin}°C – {form.tempMax}°C
            </span>
          </p>
        </div>

        {/* ── Card Kelembapan ── */}
        <div className="neu-card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10">
              <Droplets
                className="h-5 w-5 text-blue-500"
                strokeWidth={1.5}
              />
            </div>
            <div>
              <p className="text-sm font-bold text-on-surface">
                Batas Kelembapan (%)
              </p>
              <p className="text-[10px] text-on-surface-variant">
                Kelembapan relatif udara kandang
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-caps mb-1.5 block text-on-surface-variant">
                Minimum
              </label>
              <input
                type="number"
                step="1"
                value={form.humidityMin}
                onChange={(e) => updateField("humidityMin", e.target.value)}
                className="neu-inset w-full px-3 py-2.5 text-sm font-mono-sensor text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="label-caps mb-1.5 block text-on-surface-variant">
                Maksimum
              </label>
              <input
                type="number"
                step="1"
                value={form.humidityMax}
                onChange={(e) => updateField("humidityMax", e.target.value)}
                className="neu-inset w-full px-3 py-2.5 text-sm font-mono-sensor text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-on-surface-variant">
            Saat ini:{" "}
            <span className="font-semibold text-on-surface">
              {form.humidityMin}% – {form.humidityMax}%
            </span>
          </p>
        </div>

        {/* ── Card Amonia ── */}
        <div className="neu-card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10">
              <Wind
                className="h-5 w-5 text-purple-500"
                strokeWidth={1.5}
              />
            </div>
            <div>
              <p className="text-sm font-bold text-on-surface">
                Batas Amonia (ppm)
              </p>
              <p className="text-[10px] text-on-surface-variant">
                Kadar gas NH3 di dalam kandang
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-caps mb-1.5 block text-on-surface-variant">
                Batas Aman
              </label>
              <input
                type="number"
                step="1"
                value={form.ammoniaSafe}
                onChange={(e) => updateField("ammoniaSafe", e.target.value)}
                className="neu-inset w-full px-3 py-2.5 text-sm font-mono-sensor text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="label-caps mb-1.5 block text-on-surface-variant">
                Batas Bahaya
              </label>
              <input
                type="number"
                step="1"
                value={form.ammoniaWarning}
                onChange={(e) => updateField("ammoniaWarning", e.target.value)}
                className="neu-inset w-full px-3 py-2.5 text-sm font-mono-sensor text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <p className="mt-3 text-[11px] text-on-surface-variant">
            Aman &lt; {form.ammoniaSafe} · Waspada {form.ammoniaSafe}–
            {form.ammoniaWarning} · Berbahaya &gt; {form.ammoniaWarning}
          </p>
        </div>
      </div>

      {/* ── Audit footer (siapa & kapan ubah terakhir) ── */}
      {lastUpdatedBy && lastUpdatedAt && (
        <p className="text-[11px] text-on-surface-variant">
          Terakhir diubah oleh{" "}
          <span className="font-semibold text-on-surface">{lastUpdatedBy}</span>{" "}
          pada{" "}
          {new Date(lastUpdatedAt).toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Asia/Jakarta",
          })}
        </p>
      )}

      {/* ── Tombol Simpan (full width) ── */}
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="flex w-full items-center justify-center gap-2 rounded-btn bg-primary px-6 py-3 text-sm font-bold text-white shadow-md transition-all hover:bg-primary-dark active:shadow-neu-pressed disabled:cursor-not-allowed disabled:opacity-70"
      >
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
            Menyimpan...
          </>
        ) : (
          <>
            <Save className="h-4 w-4" strokeWidth={1.5} />
            Simpan Threshold
          </>
        )}
      </button>

      {/* Modal sukses/gagal */}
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
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════
// Tab 2: Kelola User
// ════════════════════════════════════════════════════════════════════

function TabUsers({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const { modal, closeModal, showSuccess, showError, showConfirm } = useModal();

  // Modal tambah user (form, beda dari Modal alert)
  const [showAddForm, setShowAddForm] = useState(false);
  const [formUser, setFormUser] = useState({
    username: "",
    password: "",
    name: "",
    role: "PETUGAS" as "ADMIN" | "PETUGAS",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch users
  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/users");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setUsers(json.data ?? []);
    } catch (err) {
      console.error("[settings] Gagal fetch users:", err);
      showError(
        "Gagal Memuat Daftar User",
        "Tidak bisa mengambil data user dari server.",
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Tambah user
  async function handleAddUser() {
    setSubmitting(true);
    try {
      const res = await fetch("/api/settings/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formUser),
      });
      const json = await res.json();
      if (!res.ok) {
        const detail = Array.isArray(json.details)
          ? json.details.join(" ")
          : json.error ?? "";
        // Tutup form dulu agar modal alert tidak tertumpuk
        setShowAddForm(false);
        setShowPassword(false);
        showError(
          "Gagal Menambah User",
          detail ||
            "Username mungkin sudah digunakan. Silakan coba username lain.",
        );
        return;
      }
      const namaUser = formUser.name;
      setFormUser({ username: "", password: "", name: "", role: "PETUGAS" });
      setShowAddForm(false);
      setShowPassword(false);
      await fetchUsers();
      showSuccess(
        "User Berhasil Ditambahkan",
        `Akun untuk ${namaUser} telah berhasil dibuat dan siap digunakan.`,
      );
    } catch {
      setShowAddForm(false);
      setShowPassword(false);
      showError(
        "Gagal Menambah User",
        "Terjadi kesalahan tak terduga saat menambah user.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Hapus user — dipanggil setelah konfirmasi modal
  async function handleDelete(id: number, nama: string) {
    closeModal();
    try {
      const res = await fetch(`/api/settings/users?id=${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        showError(
          "Gagal Menghapus User",
          json.error ?? "Terjadi kesalahan saat menghapus user.",
        );
        return;
      }
      await fetchUsers();
      showSuccess(
        "User Berhasil Dihapus",
        `Akun ${nama} telah dihapus dari sistem.`,
      );
    } catch {
      showError(
        "Gagal Menghapus User",
        "Terjadi kesalahan tak terduga saat menghapus user.",
      );
    }
  }

  // Trigger konfirmasi hapus
  function confirmDelete(u: UserData) {
    showConfirm(
      "Hapus User",
      `Apakah kamu yakin ingin menghapus akun ${u.name}? Tindakan ini tidak dapat dibatalkan.`,
      () => handleDelete(u.id, u.name),
      {
        confirmText: "Ya, Hapus",
        cancelText: "Batal",
        confirmButtonVariant: "danger",
      },
    );
  }

  // Cek apakah user adalah satu-satunya admin
  const adminCount = users.filter((u) => u.role === "ADMIN").length;

  if (loading) {
    return (
      <div className="neu-card overflow-hidden">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="border-b border-outline-variant/10 px-5 py-4">
            <div className="h-4 w-full animate-shimmer rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header + Tombol Tambah */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-on-surface-variant">
          {users.length} user terdaftar
        </p>
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 rounded-btn bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-primary-dark"
        >
          <UserPlus className="h-4 w-4" strokeWidth={1.5} />
          Tambah User
        </button>
      </div>

      {/* Tabel User */}
      <div className="neu-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-outline-variant/15">
            <thead>
              <tr className="bg-surface-dim/30">
                {["No", "Nama", "Username", "Role", "Tanggal Dibuat", "Aksi"].map(
                  (kol) => (
                    <th
                      key={kol}
                      className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-on-surface-variant"
                    >
                      {kol}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/10">
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-on-surface-variant"
                  >
                    Belum ada user.
                  </td>
                </tr>
              ) : (
                users.map((u, idx) => {
                  const isSelf = String(u.id) === currentUserId;
                  const isLastAdmin =
                    u.role === "ADMIN" && adminCount <= 1;
                  const disableDelete = isSelf || isLastAdmin;

                  return (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-primary/[0.02]"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-on-surface-variant">
                        {idx + 1}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-on-surface">
                        {u.name}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-sm text-on-surface">
                        @{u.username}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            u.role === "ADMIN"
                              ? "bg-primary/10 text-primary"
                              : "bg-surface-dim text-on-surface-variant"
                          }`}
                        >
                          {u.role === "ADMIN" ? (
                            <ShieldCheck
                              className="h-3 w-3"
                              strokeWidth={1.5}
                            />
                          ) : (
                            <Shield className="h-3 w-3" strokeWidth={1.5} />
                          )}
                          {u.role === "ADMIN" ? "Admin" : "Petugas"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-on-surface-variant">
                        {new Date(u.createdAt).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          timeZone: "Asia/Jakarta",
                        })}
                      </td>
                      <td className="px-4 py-3">
                        {isSelf ? (
                          <span className="text-[11px] text-on-surface-variant/50">
                            (Anda)
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => confirmDelete(u)}
                            disabled={disableDelete}
                            title={
                              isLastAdmin
                                ? "Tidak bisa hapus admin terakhir"
                                : "Hapus user"
                            }
                            className="flex items-center gap-1.5 rounded-btn px-3 py-1.5 text-xs font-medium text-danger transition-all hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              strokeWidth={1.5}
                            />
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal Tambah User (form, BUKAN Modal alert) ── */}
      {showAddForm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="neu-card w-full max-w-md animate-slide-up p-6">
            {/* Header modal */}
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-primary" strokeWidth={1.5} />
                <h3 className="text-base font-bold text-on-surface">
                  Tambah User Baru
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setShowPassword(false);
                }}
                className="rounded-full p-1.5 text-on-surface-variant transition-colors hover:bg-surface-dim"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form fields */}
            <div className="space-y-4">
              <div>
                <label className="label-caps mb-1.5 block text-on-surface-variant">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  value={formUser.name}
                  onChange={(e) =>
                    setFormUser((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="John Doe"
                  className="neu-inset w-full px-3 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="label-caps mb-1.5 block text-on-surface-variant">
                  Username
                </label>
                <input
                  type="text"
                  value={formUser.username}
                  onChange={(e) =>
                    setFormUser((f) => ({ ...f, username: e.target.value }))
                  }
                  placeholder="john_doe"
                  className="neu-inset w-full px-3 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="label-caps mb-1.5 block text-on-surface-variant">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={formUser.password}
                    onChange={(e) =>
                      setFormUser((f) => ({ ...f, password: e.target.value }))
                    }
                    placeholder="Min. 6 karakter"
                    className="neu-inset w-full px-3 py-2.5 pr-10 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-on-surface-variant transition-colors hover:text-on-surface"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label className="label-caps mb-1.5 block text-on-surface-variant">
                  Role
                </label>
                <select
                  value={formUser.role}
                  onChange={(e) =>
                    setFormUser((f) => ({
                      ...f,
                      role: e.target.value as "ADMIN" | "PETUGAS",
                    }))
                  }
                  className="neu-inset w-full px-3 py-2.5 text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="PETUGAS">Petugas</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
            </div>

            {/* Action buttons */}
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowAddForm(false);
                  setShowPassword(false);
                }}
                className="flex-1 rounded-btn bg-surface-dim px-4 py-2.5 text-sm font-semibold text-on-surface-variant transition-all hover:bg-surface-dim/80"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleAddUser}
                disabled={submitting}
                className="flex flex-1 items-center justify-center gap-2 rounded-btn bg-primary px-4 py-2.5 text-sm font-bold text-white shadow-md transition-all hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-70"
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      strokeWidth={2}
                    />
                    Menyimpan...
                  </>
                ) : (
                  "Tambah"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal alert/konfirmasi reusable */}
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
    </div>
  );
}
