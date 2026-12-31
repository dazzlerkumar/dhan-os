import { redirect } from "next/navigation";
import pathsConfig from "@/app/config/route-paths";
import AuthShell from "@/components/auth/auth-shell";
import SetupForm from "@/components/auth/setup-form";
import { getSession, hasAdminUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const hasAdmin = await hasAdminUser();
  if (hasAdmin) {
    const session = await getSession();
    redirect(session ? pathsConfig.main.dashboard : pathsConfig.auth.login);
  }

  const configuredSecret = Boolean(process.env.SETUP_SECRET?.trim());
  const setupDisabled =
    process.env.NODE_ENV === "production" && !configuredSecret;

  return (
    <AuthShell
      title="Set up your instance"
      description="Create the single admin account for this Dhan OS instance."
    >
      <SetupForm
        requiresSetupSecret={configuredSecret}
        setupDisabled={setupDisabled}
      />
    </AuthShell>
  );
}
