// Route handler NextAuth untuk App Router.
// Semua konfigurasi (providers, callbacks, dst) ada di src/lib/auth.ts
// agar bisa dipakai ulang oleh middleware & server actions.

import NextAuth from "next-auth";
import { authOptions } from "@/lib/auth";

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
