import { redirect } from "next/navigation";
import pathsConfig from "@/app/config/route-paths";
import AuthShell from "@/components/auth/auth-shell";
import LoginForm from "@/components/auth/login-form";
import { getSession, hasAdminUser } from "@/lib/auth";
import { sanitizeRedirectPath } from "@/lib/validations/auth";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const hasAdmin = await hasAdminUser();
  if (!hasAdmin) {
    redirect(pathsConfig.auth.setup);
  }

  const session = await getSession();
  if (session) {
    redirect(pathsConfig.main.dashboard);
  }

  const resolvedParams = await searchParams;
  const rawNext = Array.isArray(resolvedParams.next)
    ? resolvedParams.next[0]
    : resolvedParams.next;
  const nextPath = sanitizeRedirectPath(rawNext);

  return (
    <AuthShell
      title="Sign in"
      description="Access your personal ledger, credit card cycles, and net worth."
    >
      <LoginForm nextPath={nextPath} />
    </AuthShell>
  );
}
