"use client";

import {
  AlertCircle,
  CloudUpload,
  Loader2,
  LogOut,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import pathsConfig from "@/app/config/route-paths";
import { formatMonthDisplay } from "@/lib/formatters";

interface EntryModeBarProps {
  selectedMonth: string;
  pendingCount: number;
  failedCount: number;
  isSyncing: boolean;
  autoSyncEnabled: boolean;
  isOffline: boolean;
  authExpired: boolean;
  storageWarning: string | null;
  syncError: string | null;
  otherDraftMonths: string[];
  lastSyncedLabel: string | null;
  onSyncNow: () => void;
  onToggleAutoSync: () => void;
  onJumpToMonth: (month: string) => void;
  onExit: () => void;
}

export default function EntryModeBar({
  selectedMonth,
  pendingCount,
  failedCount,
  isSyncing,
  autoSyncEnabled,
  isOffline,
  authExpired,
  storageWarning,
  syncError,
  otherDraftMonths,
  lastSyncedLabel,
  onSyncNow,
  onToggleAutoSync,
  onJumpToMonth,
  onExit,
}: EntryModeBarProps) {
  const unsyncedCount = pendingCount + failedCount;

  return (
    <section
      aria-label="Entry mode sync controls"
      className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center rounded-md bg-primary/12 px-2 py-0.5 font-semibold text-primary">
            Entry mode
          </span>
          <span className="font-medium text-foreground">
            {formatMonthDisplay(selectedMonth)}
          </span>
          {unsyncedCount === 0 ? (
            <span className="text-muted-foreground">
              {lastSyncedLabel ? `Synced ${lastSyncedLabel}` : "All synced"}
            </span>
          ) : (
            <span className="tabular-nums text-amber-600 dark:text-amber-400">
              {pendingCount > 0 ? `${pendingCount} pending` : ""}
              {pendingCount > 0 && failedCount > 0 ? ", " : ""}
              {failedCount > 0 ? `${failedCount} failed` : ""}
            </span>
          )}
          {isOffline && (
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Offline</span>
            </span>
          )}
        </div>

        {(authExpired || storageWarning || syncError) && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {authExpired ? (
              <p
                role="alert"
                className="inline-flex items-center gap-1.5 text-destructive"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>Session expired. Drafts are saved locally.</span>
                <Link
                  href={pathsConfig.auth.login}
                  className="font-medium underline underline-offset-2"
                >
                  Sign in again
                </Link>
              </p>
            ) : syncError ? (
              <p
                role="alert"
                className="inline-flex items-center gap-1.5 text-destructive"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{syncError}</span>
              </p>
            ) : null}
            {storageWarning && (
              <p
                role="alert"
                className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{storageWarning}</span>
              </p>
            )}
          </div>
        )}

        {otherDraftMonths.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
            <span>Unsynced drafts in:</span>
            {otherDraftMonths.map((month) => (
              <button
                key={month}
                type="button"
                onClick={() => onJumpToMonth(month)}
                className="cursor-pointer rounded border border-border/80 bg-background px-1.5 py-0.5 font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                {formatMonthDisplay(month)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={autoSyncEnabled}
          onClick={onToggleAutoSync}
          className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
            autoSyncEnabled
              ? "border-primary/40 bg-primary/10 text-foreground"
              : "border-border/80 bg-background text-muted-foreground hover:text-foreground"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              autoSyncEnabled ? "bg-emerald-500" : "bg-muted-foreground/50"
            }`}
            aria-hidden="true"
          />
          <span>Auto-sync 5m</span>
        </button>

        <button
          type="button"
          onClick={onSyncNow}
          disabled={unsyncedCount === 0 || isSyncing || isOffline}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none"
        >
          {isSyncing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="tabular-nums">
            {isSyncing
              ? "Syncing"
              : unsyncedCount > 0
                ? `Sync (${unsyncedCount})`
                : "Sync"}
          </span>
        </button>

        <button
          type="button"
          onClick={onExit}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <LogOut
            className="h-3.5 w-3.5 text-muted-foreground"
            aria-hidden="true"
          />
          <span>Exit</span>
        </button>
      </div>
    </section>
  );
}
