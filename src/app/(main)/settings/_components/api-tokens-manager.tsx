"use client";

import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  Loader2,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { createTokenSchema } from "@/lib/validations/token";

interface ApiTokenItem {
  id: number;
  label: string;
  lastUsedAt: string | null;
  createdAt: string;
}

interface RevealedToken {
  label: string;
  token: string;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) {
    return "Never";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SAMPLE_BODY = JSON.stringify(
  {
    amount: 250,
    category: "Grocery",
    paymentMethod: "UPI",
    note: "Zepto",
  },
  null,
  2,
);

export default function ApiTokensManager() {
  const [tokens, setTokens] = useState<ApiTokenItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [label, setLabel] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<RevealedToken | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [confirmRevokeId, setConfirmRevokeId] = useState<number | null>(null);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const fetchTokens = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/tokens");
      if (!res.ok) {
        throw new Error("Failed to load API tokens");
      }
      const data: ApiTokenItem[] = await res.json();
      setTokens(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Failed to load API tokens",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTokens();
  }, [fetchTokens]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      setFormError("Could not copy automatically. Select and copy manually.");
    }
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const parsed = createTokenSchema.safeParse({ label });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || "Label is required");
      return;
    }

    setIsCreating(true);
    try {
      const res = await fetch("/api/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await res.json().catch(() => null)) as
        | (ApiTokenItem & { token?: string; error?: string })
        | null;

      if (!res.ok || !payload?.token) {
        setFormError(payload?.error || "Failed to generate token");
        return;
      }

      setRevealed({ label: payload.label, token: payload.token });
      setLabel("");
      setTokens((prev) => [
        {
          id: payload.id,
          label: payload.label,
          lastUsedAt: payload.lastUsedAt,
          createdAt: payload.createdAt,
        },
        ...prev,
      ]);
    } catch {
      setFormError("Network error while creating token.");
    } finally {
      setIsCreating(false);
    }
  };

  const handleRevoke = async (id: number) => {
    setRevokingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/tokens/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error || "Failed to revoke token");
      }
      setTokens((prev) => prev.filter((item) => item.id !== id));
      setConfirmRevokeId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to revoke token");
    } finally {
      setRevokingId(null);
    }
  };

  const endpointUrl = origin
    ? `${origin}/api/transactions/quick`
    : "/api/transactions/quick";

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Create Shortcut Token
          </h2>
          <p className="text-sm text-muted-foreground">
            Static Bearer tokens authenticate{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
              POST /api/transactions/quick
            </code>{" "}
            from Apple Shortcuts. Create a second token before revoking an old
            one for zero-downtime rotation.
          </p>
        </div>

        <form
          onSubmit={handleCreate}
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="api-token-label"
              className="block text-sm font-medium text-foreground"
            >
              Token label
            </label>
            <input
              id="api-token-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              disabled={isCreating}
              maxLength={60}
              placeholder="e.g. iPhone Back Tap"
              className="h-11 w-full rounded-xl border border-input bg-background px-3.5 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50 sm:h-10"
            />
          </div>

          <Button
            type="submit"
            disabled={isCreating || !label.trim()}
            className="h-11 rounded-xl px-5 text-sm font-semibold sm:h-10"
          >
            {isCreating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Generate token</span>
              </>
            )}
          </Button>
        </form>

        {formError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        )}

        {revealed && (
          <output className="mt-4 block space-y-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-foreground">
                Token created for &ldquo;{revealed.label}&rdquo;
              </p>
              <span className="text-xs font-medium text-primary">
                Shown once only — copy now
              </span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="block flex-1 overflow-x-auto rounded-lg border border-border/80 bg-background px-3 py-2.5 font-mono text-xs text-foreground select-all">
                {revealed.token}
              </code>
              <div className="flex shrink-0 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCopy(revealed.token, "raw-token")}
                  className="h-11 flex-1 rounded-xl px-4 sm:h-9 sm:flex-none"
                >
                  {copiedKey === "raw-token" ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setRevealed(null)}
                  className="h-11 flex-1 rounded-xl px-4 sm:h-9 sm:flex-none"
                >
                  Done
                </Button>
              </div>
            </div>
          </output>
        )}
      </div>

      <div className="rounded-2xl border border-border/80 bg-card shadow-xs">
        <div className="flex items-center justify-between border-b border-border/70 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Active Tokens
            </h2>
            <p className="text-xs text-muted-foreground">
              Only SHA-256 hashes are stored. Revoking takes effect immediately.
            </p>
          </div>
          <span className="rounded-full bg-muted px-2.5 py-0.5 font-mono text-xs font-medium text-muted-foreground tabular-nums">
            {tokens.length}
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive sm:mx-6"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{error}</span>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 p-5 sm:p-6">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-muted/60"
              />
            ))}
          </div>
        ) : tokens.length === 0 ? (
          <div className="px-5 py-10 text-center sm:px-6">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              No API tokens yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Generate one above to connect your iPhone Back Tap Shortcut.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {tokens.map((item) => {
              const isConfirming = confirmRevokeId === item.id;
              const isRevoking = revokingId === item.id;

              return (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {item.label}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground tabular-nums">
                      Created {formatTimestamp(item.createdAt)} · Last used{" "}
                      {formatTimestamp(item.lastUsedAt)}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {isConfirming ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isRevoking}
                          onClick={() => setConfirmRevokeId(null)}
                          className="h-11 rounded-xl px-3.5 text-xs sm:h-9"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={isRevoking}
                          onClick={() => handleRevoke(item.id)}
                          className="h-11 rounded-xl px-3.5 text-xs font-semibold sm:h-9"
                        >
                          {isRevoking ? (
                            <>
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                              <span>Revoking...</span>
                            </>
                          ) : (
                            <span>Confirm revoke</span>
                          )}
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setConfirmRevokeId(item.id)}
                        className="h-11 rounded-xl px-3 text-xs text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:h-9"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span>Revoke</span>
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-border/80 bg-card shadow-xs">
        <button
          type="button"
          onClick={() => setShowGuide((prev) => !prev)}
          aria-expanded={showGuide}
          className="flex min-h-14 w-full cursor-pointer items-center justify-between px-5 py-4 text-left transition-colors hover:bg-muted/30 sm:px-6"
        >
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-sm font-semibold text-foreground">
              Apple Shortcuts Setup Guide
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform ${
              showGuide ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        {showGuide && (
          <div className="space-y-4 border-t border-border/70 px-5 py-4 text-sm text-muted-foreground sm:px-6 sm:py-5">
            <ol className="list-decimal space-y-1.5 pl-5 text-xs sm:text-sm">
              <li>
                Open Shortcuts → New Shortcut → add{" "}
                <strong className="font-medium text-foreground">
                  Ask for Input
                </strong>{" "}
                (Number) for Amount.
              </li>
              <li>
                Add{" "}
                <strong className="font-medium text-foreground">
                  Choose from Menu
                </strong>{" "}
                (matching your category names in Settings).
              </li>
              <li>
                Add{" "}
                <strong className="font-medium text-foreground">
                  Get Contents of URL
                </strong>{" "}
                with method{" "}
                <code className="font-mono text-foreground">POST</code> and
                headers/body below.
              </li>
              <li>
                Assign shortcut in Settings → Accessibility → Touch → Back Tap →
                Double Tap.
              </li>
            </ol>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  Endpoint URL
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(endpointUrl, "url")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary hover:bg-primary/10"
                >
                  {copiedKey === "url" ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-border/80 bg-background p-3 font-mono text-xs text-foreground">
                POST {endpointUrl}
                {"\n"}Authorization: Bearer YOUR_TOKEN
                {"\n"}Content-Type: application/json
              </pre>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  Sample JSON Body (only{" "}
                  <code className="font-mono">amount</code> is required)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(SAMPLE_BODY, "body")}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-primary hover:bg-primary/10"
                >
                  {copiedKey === "body" ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-xl border border-border/80 bg-background p-3 font-mono text-xs text-foreground">
                {SAMPLE_BODY}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
