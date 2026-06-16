// Halaman root — bertugas sebagai redirect:
//   - Sudah login  → /dashboard
//   - Belum login  → /login
//
// Server component agar pengecekan session dilakukan di server
// tanpa flash konten kosong di klien.

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export default async function Home() {
  const session = await getSession();
  if (session?.user) {
    redirect("/dashboard");
  }
  redirect("/login");
}
