// Halaman 404 — AgroTactile Neomorphic style.
// Server component (default) — tidak perlu interaktivitas.

import Link from "next/link";
import { Home, LogIn, Milk } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-6">
      <div className="neu-card w-full max-w-lg p-8 text-center">
        {/* Ilustrasi brand */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10">
          <Milk className="h-10 w-10 text-primary" strokeWidth={1.5} />
        </div>

        {/* Kode 404 */}
        <p className="label-caps mt-4 text-primary">
          Error 404
        </p>
        <h1 className="mt-2 text-3xl font-bold text-on-surface">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-3 text-sm text-on-surface-variant">
          Sepertinya kandang yang Anda cari berada di lokasi lain. Mungkin
          tautan rusak atau halaman sudah dipindahkan.
        </p>

        {/* Tombol aksi */}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-2 rounded-btn bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-primary-dark active:shadow-neu-pressed"
          >
            <Home className="h-4 w-4" strokeWidth={1.5} />
            Kembali ke Dashboard
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-btn bg-surface-dim px-5 py-2.5 text-sm font-medium text-on-surface transition-all hover:bg-surface-dim/80"
          >
            <LogIn className="h-4 w-4" strokeWidth={1.5} />
            Halaman Login
          </Link>
        </div>
      </div>
    </div>
  );
}
