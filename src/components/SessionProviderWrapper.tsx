// Wrapper SessionProvider — dipakai di root layout agar useSession()
// dari next-auth/react bisa dipakai di seluruh client component.
"use client";

import { SessionProvider } from "next-auth/react";

export default function SessionProviderWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SessionProvider>{children}</SessionProvider>;
}
