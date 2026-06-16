// Error boundary global — AgroTactile Neomorphic style.
// Next.js otomatis me-render file ini saat terjadi error tak tertangkap.
//
// WAJIB client component (instruksi App Router).
// Menerima:
//   - error : objek Error (mungkin punya .digest dari production build)
//   - reset : fungsi untuk re-render boundary & coba ulang

"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RefreshCw, Home, AlertTriangle } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  // Log error ke console agar muncul di dev tools / observability tool
  useEffect(() => {
    console.error("[error-boundary]", error);
  }, [error]);

  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-6">
      <div className="neu-card w-full max-w-lg p-8">
        <div className="text-center">
          {/* Ikon peringatan */}
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-danger/10">
            <AlertTriangle className="h-8 w-8 text-danger" strokeWidth={1.5} />
          </div>

          <p className="label-caps mt-4 text-danger">
            Terjadi Kesalahan
          </p>
          <h1 className="mt-2 text-2xl font-bold text-on-surface">
            Sistem mengalami gangguan
          </h1>
          <p className="mt-3 text-sm text-on-surface-variant">
            Mohon maaf, ada yang tidak beres di sisi kami. Silakan coba lagi
            atau kembali ke dashboard. Jika masalah berlanjut, hubungi
            administrator.
          </p>
        </div>

        {/* Detail teknis — hanya saat development */}
        {isDev && (
          <div className="mt-6 rounded-xl bg-gray-900 p-4">
            <p className="label-caps mb-2 text-red-300">
              Detail Error (Development)
            </p>
            <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono-sensor text-xs text-red-200">
              {error.message}
              {error.stack && `\n\n${error.stack}`}
            </pre>
            {error.digest && (
              <p className="mt-2 text-xs text-gray-400">
                Digest: <code className="font-mono-sensor">{error.digest}</code>
              </p>
            )}
          </div>
        )}

        {/* Aksi */}
        <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex w-full items-center justify-center gap-2 rounded-btn bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-md transition-all hover:bg-primary-dark active:shadow-neu-pressed sm:w-auto"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
            Coba Lagi
          </button>
          <Link
            href="/dashboard"
            className="inline-flex w-full items-center justify-center gap-2 rounded-btn bg-surface-dim px-5 py-2.5 text-sm font-medium text-on-surface transition-all hover:bg-surface-dim/80 sm:w-auto"
          >
            <Home className="h-4 w-4" strokeWidth={1.5} />
            Kembali ke Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
