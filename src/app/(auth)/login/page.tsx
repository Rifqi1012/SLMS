// Halaman login — AgroTactile Neomorphic style.
// Neomorphic full-screen login with brand section above form.
// Form memakai NextAuth Credentials provider via signIn().

"use client";

import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  Thermometer,
  Droplets,
  Wind,
  Milk,
} from "lucide-react";

// Wrapper default export with Suspense for useSearchParams
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-surface">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Middleware menyimpan path tujuan di query "callbackUrl" — pakai
  // bila ada, fallback ke /dashboard.
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  // State form
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        redirect: false,
        username,
        password,
      });

      if (!result || result.error) {
        setError("Username atau password salah. Silakan coba lagi.");
        setLoading(false);
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch (err) {
      console.error("[login] Error tak terduga:", err);
      setError("Terjadi kesalahan tak terduga. Silakan coba lagi.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-8">
      <div className="w-full max-w-md animate-slide-up">
        {/* ─── Brand Section ─────────────────────────────────── */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10 shadow-neu-raised">
            <Milk className="h-10 w-10 text-primary" strokeWidth={1.5} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-on-surface">
            SLMS
          </h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            Smart Livestock Monitoring System
          </p>
        </div>

        {/* ─── Login Card ────────────────────────────────────── */}
        <div className="neu-card p-8">
          {/* Header form */}
          <div className="mb-6 text-center">
            <h2 className="text-xl font-bold text-on-surface">
              Selamat datang kembali
            </h2>
            <p className="mt-1.5 text-sm text-on-surface-variant">
              Masuk untuk mengakses dashboard monitoring kandang.
            </p>
          </div>

          {/* Pesan error */}
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username */}
            <div>
              <label
                htmlFor="username"
                className="label-caps mb-1.5 block text-on-surface-variant"
              >
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-on-surface-variant/50" strokeWidth={1.5} />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                  placeholder="admin"
                  className="neu-inset w-full py-3 pl-11 pr-4 text-sm text-on-surface placeholder-on-surface-variant/40 transition-all focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="label-caps mb-1.5 block text-on-surface-variant"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-on-surface-variant/50" strokeWidth={1.5} />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                  placeholder="••••••••"
                  className="neu-inset w-full py-3 pl-11 pr-11 text-sm text-on-surface placeholder-on-surface-variant/40 transition-all focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/50 transition-colors hover:text-on-surface-variant"
                  aria-label={
                    showPassword ? "Sembunyikan password" : "Tampilkan password"
                  }
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.5} />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" strokeWidth={1.5} />
                  )}
                </button>
              </div>
            </div>

            {/* Tombol Submit */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-btn bg-primary px-4 py-3 text-sm font-bold text-white shadow-lg transition-all hover:bg-primary-dark focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-surface active:shadow-neu-pressed disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                  Memproses...
                </>
              ) : (
                "Masuk"
              )}
            </button>
          </form>

          {/* Catatan kredensial test */}
          <div className="mt-6 rounded-xl bg-surface-dim/50 px-4 py-3 text-center">
            <p className="text-[11px] font-semibold text-on-surface-variant">
              Kredensial uji coba
            </p>
            <p className="mt-1 text-[11px] text-on-surface-variant/70">
              admin / admin123 · petugas / petugas123
            </p>
          </div>
        </div>

        {/* ─── Feature Highlights ────────────────────────────── */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[
            { Icon: Thermometer, label: "Suhu" },
            { Icon: Droplets, label: "Kelembapan" },
            { Icon: Wind, label: "Amonia" },
          ].map((f) => (
            <div
              key={f.label}
              className="neu-card flex flex-col items-center gap-2 p-4 text-center"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                <f.Icon className="h-5 w-5 text-primary" strokeWidth={1.5} />
              </div>
              <p className="text-[11px] font-semibold text-on-surface-variant">
                {f.label}
              </p>
            </div>
          ))}
        </div>

        {/* Footer */}
        <p className="mt-6 text-center text-[10px] text-on-surface-variant/50">
          © {new Date().getFullYear()} SMKN 5 Pangalengan — Sistem Monitoring Kandang Sapi Perah
        </p>
      </div>
    </div>
  );
}
