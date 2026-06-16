// API route untuk manajemen user.
// Path: /api/settings/users
//
// GET    — Ambil semua user (hanya ADMIN). Tanpa password.
// POST   — Tambah user baru (hanya ADMIN).
// DELETE — Hapus user (hanya ADMIN, query param ?id=123).

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";

// ── Helper: cek Admin ──────────────────────────────────────────────
async function requireAdmin() {
  const session = await getSession();
  if (!session?.user) return { error: "Unauthorized.", status: 401, session: null };
  if (session.user.role !== "ADMIN") return { error: "Forbidden: hanya Admin.", status: 403, session: null };
  return { error: null, status: 200, session };
}

/**
 * GET /api/settings/users — list semua user (tanpa password).
 */
export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ data: users });
  } catch (error) {
    console.error("[settings/users] GET error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar user." },
      { status: 500 },
    );
  }
}

/**
 * POST /api/settings/users — buat user baru.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    let body: Record<string, unknown>;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Body harus JSON valid." },
        { status: 400 },
      );
    }

    const { username, password, name, role } = body;

    // Validasi
    const errors: string[] = [];
    if (typeof username !== "string" || username.trim().length === 0) {
      errors.push("Username tidak boleh kosong.");
    }
    if (typeof password !== "string" || password.length < 6) {
      errors.push("Password minimal 6 karakter.");
    }
    if (typeof name !== "string" || name.trim().length === 0) {
      errors.push("Nama tidak boleh kosong.");
    }
    if (role !== "ADMIN" && role !== "PETUGAS") {
      errors.push('Role harus "ADMIN" atau "PETUGAS".');
    }
    if (errors.length > 0) {
      return NextResponse.json(
        { error: "Validasi gagal.", details: errors },
        { status: 400 },
      );
    }

    // Cek username unik
    const existing = await prisma.user.findUnique({
      where: { username: (username as string).trim() },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Username "${username}" sudah digunakan.` },
        { status: 409 },
      );
    }

    // Hash password dengan bcryptjs
    const hashedPassword = await bcrypt.hash(password as string, 10);

    // Buat user baru
    const user = await prisma.user.create({
      data: {
        username: (username as string).trim(),
        password: hashedPassword,
        name: (name as string).trim(),
        role: role as "ADMIN" | "PETUGAS",
      },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ data: user }, { status: 201 });
  } catch (error) {
    console.error("[settings/users] POST error:", error);
    return NextResponse.json(
      { error: "Gagal membuat user baru." },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/settings/users?id=123 — hapus user.
 * Tidak bisa hapus diri sendiri. Tidak bisa hapus admin terakhir.
 */
export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.error || !auth.session) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    // Ambil id dari query param
    const { searchParams } = new URL(request.url);
    const idParam = searchParams.get("id");
    if (!idParam) {
      return NextResponse.json(
        { error: "Query parameter 'id' wajib diisi." },
        { status: 400 },
      );
    }

    const userId = parseInt(idParam, 10);
    if (Number.isNaN(userId)) {
      return NextResponse.json(
        { error: "ID user tidak valid." },
        { status: 400 },
      );
    }

    // Cari user yang akan dihapus
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return NextResponse.json(
        { error: "User tidak ditemukan." },
        { status: 404 },
      );
    }

    // Tidak boleh hapus diri sendiri
    if (String(target.id) === auth.session.user.id) {
      return NextResponse.json(
        { error: "Tidak bisa menghapus akun sendiri." },
        { status: 400 },
      );
    }

    // Tidak boleh hapus admin terakhir
    if (target.role === "ADMIN") {
      const adminCount = await prisma.user.count({
        where: { role: "ADMIN" },
      });
      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Tidak bisa menghapus admin terakhir." },
          { status: 400 },
        );
      }
    }

    await prisma.user.delete({ where: { id: userId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[settings/users] DELETE error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus user." },
      { status: 500 },
    );
  }
}
