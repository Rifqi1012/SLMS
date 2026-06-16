// Layout shell untuk seluruh halaman di dalam group (dashboard):
//   /dashboard, /monitoring, /alerts
//
// Server component yang membaca session lalu memberikan data user
// ke BottomNav. Header & BottomNav di-render sebagai client component.

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Middleware sebenarnya sudah memproteksi route ini, tapi cek ulang
  // di sini sebagai jaring pengaman (defense in depth).
  const session = await getSession();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <Header
        name={session.user.name}
        username={session.user.username}
      />

      {/* Area konten utama — pb-20 untuk clearance bottom nav */}
      <main className="flex-1 px-4 py-4 pb-24 lg:px-6 lg:py-5">
        {children}
      </main>

      {/* Bottom Navigation */}
      <Sidebar
        role={session.user.role}
      />
    </div>
  );
}
