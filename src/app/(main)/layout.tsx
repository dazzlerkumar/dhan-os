import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import pathsConfig from "@/app/config/route-paths";
import Header from "@/components/layout/header";
import { getSession, hasAdminUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Layout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const hasAdmin = await hasAdminUser();
  if (!hasAdmin) {
    redirect(pathsConfig.auth.setup);
  }

  const session = await getSession();
  if (!session) {
    redirect(pathsConfig.auth.login);
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <Header userEmail={session.email} />
      <main className="min-w-0 overflow-x-hidden">{children}</main>
    </div>
  );
}
