import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  description: string;
  children: ReactNode;
}

export default function AuthShell({
  title,
  description,
  children,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 py-10 text-foreground sm:px-6 sm:py-16">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-primary via-primary/70 to-foreground shadow-sm">
              <span className="h-3.5 w-3.5 rounded-full bg-background" />
            </span>
            <span className="text-xl font-semibold tracking-tight text-foreground">
              Dhan OS
            </span>
          </div>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-xs sm:p-7">
          {children}
        </div>

        <p className="text-center text-xs text-muted-foreground">
          Single-user self-hosted instance. Your financial data stays yours.
        </p>
      </div>
    </div>
  );
}
