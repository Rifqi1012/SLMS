// Middleware proteksi route untuk Next.js App Router.
//
// Aturan:
//   - /dashboard, /monitoring, /alerts  → wajib login (redirect ke /login)
//   - /login                            → kalau sudah login, redirect ke /dashboard
//   - /api/sensor/ingest                → tidak dicek di sini (pakai API key sendiri)
//   - /api/stream, /api/sensor/*        → tidak dicek (public read-only endpoint)
//
// Middleware ini hanya berjalan untuk path yang masuk `config.matcher`
// di bawah. Path lain (mis. /api/*) tidak akan disentuh.

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

// Route yang membutuhkan autentikasi
const PATH_TERPROTEKSI = ["/dashboard", "/monitoring", "/alerts", "/settings"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Baca JWT dari cookie NextAuth. Null kalau belum login.
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });

  // Kasus 1: sudah login & mencoba ke /login → arahkan ke dashboard
  if (pathname === "/login" && token) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  // Kasus 2: belum login & mencoba ke route terproteksi → arahkan ke /login
  const wajibLogin = PATH_TERPROTEKSI.some(
    (path) => pathname === path || pathname.startsWith(path + "/"),
  );
  if (wajibLogin && !token) {
    const loginUrl = new URL("/login", request.url);
    // Simpan path tujuan agar setelah login bisa kembali ke sana
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

// Matcher: hanya jalankan middleware pada path-path ini.
// Path lain (semua /api/* termasuk ingest & stream) tidak disentuh.
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/monitoring/:path*",
    "/alerts/:path*",
    "/settings/:path*",
    "/login",
  ],
};
