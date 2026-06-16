// Konfigurasi & helper NextAuth.
//
// Berisi:
//   - authOptions          : opsi NextAuth (providers, callbacks, session strategy)
//   - getSession()         : wrapper getServerSession agar tidak perlu
//                            mengoper authOptions di setiap pemanggilan
//   - Module augmentation  : menambah field id, username, role ke Session/JWT
//
// Lokasi penting: src/app/api/auth/[...nextauth]/route.ts hanya
// mengimport authOptions dari sini agar opsi bisa dipakai ulang
// di server action / middleware tanpa duplikasi.

import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getServerSession } from "next-auth/next";
import bcrypt from "bcryptjs";
import type { Role } from "@prisma/client";
import { prisma } from "./prisma";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        // Validasi minimal — kosong tidak lolos
        if (!credentials?.username || !credentials?.password) {
          return null;
        }

        // Cari user berdasarkan username
        const user = await prisma.user.findUnique({
          where: { username: credentials.username },
        });
        if (!user) return null;

        // Verifikasi password vs hash bcrypt
        const cocok = await bcrypt.compare(
          credentials.password,
          user.password,
        );
        if (!cocok) return null;

        // Object ini akan diteruskan ke callback jwt() sebagai parameter `user`
        return {
          id: String(user.id),
          username: user.username,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],

  // JWT — stateless, tidak butuh tabel Session di DB
  session: { strategy: "jwt" },

  // Halaman login custom (kita buat sendiri di src/app/(auth)/login)
  pages: {
    signIn: "/login",
  },

  callbacks: {
    // Sisipkan field tambahan ke token saat user pertama kali login
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.role = user.role;
      }
      return token;
    },
    // Salin field dari token ke session agar tersedia di client/server component
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.username = token.username;
        session.user.role = token.role;
      }
      return session;
    },
  },

  secret: process.env.NEXTAUTH_SECRET,
};

/**
 * Wrapper getServerSession agar pemanggilan dari route/server component
 * tidak perlu menyertakan authOptions setiap kali.
 *
 * Contoh: `const session = await getSession();`
 */
export function getSession() {
  return getServerSession(authOptions);
}

// ────────────────────────────────────────────────────────────────────
// Module augmentation: tambahkan field id, username, role ke
// tipe bawaan NextAuth agar TypeScript mengenali properti baru.
// ────────────────────────────────────────────────────────────────────
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      name: string;
      role: Role;
    };
  }

  // Tipe object yang dikembalikan dari callback authorize()
  interface User {
    id: string;
    username: string;
    name: string;
    role: Role;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username: string;
    role: Role;
  }
}
