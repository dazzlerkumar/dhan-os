"use client";

import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import pathsConfig from "@/app/config/route-paths";
import { Button } from "@/components/ui/button";
import { setupFormSchema } from "@/lib/validations/auth";

interface SetupFormProps {
  requiresSetupSecret: boolean;
  setupDisabled: boolean;
}

export default function SetupForm({
  requiresSetupSecret,
  setupDisabled,
}: SetupFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupSecret, setSetupSecret] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (setupDisabled) {
      return;
    }

    const parsed = setupFormSchema.safeParse({
      email,
      password,
      confirmPassword,
      setupSecret: requiresSetupSecret ? setupSecret : undefined,
    });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || "Invalid input");
      return;
    }

    if (requiresSetupSecret && !setupSecret.trim()) {
      setErrorMessage("Setup secret is required");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: parsed.data.email,
          password: parsed.data.password,
          ...(requiresSetupSecret ? { setupSecret: setupSecret.trim() } : {}),
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        if (response.status === 409) {
          router.replace(pathsConfig.auth.login);
          router.refresh();
          return;
        }
        setErrorMessage(payload?.error || "Failed to create admin account");
        return;
      }

      router.replace(pathsConfig.main.dashboard);
      router.refresh();
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (setupDisabled) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          Setup is locked in production until SETUP_SECRET is configured on the
          server.
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="setup-email"
          className="block text-sm font-medium text-foreground"
        >
          Admin email
        </label>
        <input
          id="setup-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={isSubmitting}
          placeholder="you@example.com"
          className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="setup-password"
          className="block text-sm font-medium text-foreground"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="setup-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            placeholder="At least 10 characters"
            className="h-11 w-full rounded-xl border border-input bg-background pl-3.5 pr-12 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Use 10–128 characters. Stored with salted scrypt hash.
        </p>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="setup-confirm-password"
          className="block text-sm font-medium text-foreground"
        >
          Confirm password
        </label>
        <input
          id="setup-confirm-password"
          name="confirmPassword"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          disabled={isSubmitting}
          placeholder="Re-enter password"
          className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50"
        />
      </div>

      {requiresSetupSecret && (
        <div className="space-y-1.5">
          <label
            htmlFor="setup-secret"
            className="block text-sm font-medium text-foreground"
          >
            Setup secret
          </label>
          <input
            id="setup-secret"
            name="setupSecret"
            type="password"
            autoComplete="off"
            required
            value={setupSecret}
            onChange={(e) => setSetupSecret(e.target.value)}
            disabled={isSubmitting}
            placeholder="Enter server SETUP_SECRET"
            className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50"
          />
        </div>
      )}

      <Button
        type="submit"
        size="xl"
        disabled={isSubmitting}
        className="mt-2 w-full rounded-xl text-sm font-semibold"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creating account...</span>
          </>
        ) : (
          <span>Create admin account</span>
        )}
      </Button>
    </form>
  );
}
