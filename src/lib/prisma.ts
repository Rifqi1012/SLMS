import { PrismaClient } from "@prisma/client";

// Saat development, Next.js melakukan hot reload sehingga modul ini
// bisa dieksekusi berulang kali. Tanpa singleton, setiap reload akan
// membuat instance PrismaClient baru dan menyisakan koneksi lama,
// sampai akhirnya MySQL menolak koneksi (too many connections).
//
// Solusinya: simpan instance pada globalThis agar bertahan antar reload.
// Di production, singleton tidak diperlukan karena modul hanya dimuat sekali.

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Log query saat development memudahkan debugging
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
