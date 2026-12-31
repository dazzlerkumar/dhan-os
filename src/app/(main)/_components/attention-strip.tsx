"use client";

import { AlertCircle, CalendarPlus, CreditCard, Repeat } from "lucide-react";
import Link from "next/link";
import pathsConfig from "@/app/config/route-paths";

interface AttentionStripProps {
  pendingStatementsCount: number;
  unloggedRecurringCount: number;
  staleHoldingsCount: number;
  showFreezeReminder: boolean;
  onFocusActionQueue: () => void;
}

export default function AttentionStrip({
  pendingStatementsCount,
  unloggedRecurringCount,
  staleHoldingsCount,
  showFreezeReminder,
  onFocusActionQueue,
}: AttentionStripProps) {
  const hasAny =
    pendingStatementsCount > 0 ||
    unloggedRecurringCount > 0 ||
    staleHoldingsCount > 0 ||
    showFreezeReminder;

  if (!hasAny) return null;

  const pillClass =
    "inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-border/80 bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8";

  return (
    <section
      aria-label="Items needing attention"
      className="animate-nw-rise flex flex-wrap items-center gap-2"
      style={{ animationDelay: "40ms" }}
    >
      <span className="mr-1 text-[11px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        Attention
      </span>

      {pendingStatementsCount > 0 ? (
        <Link href={pathsConfig.main.cards} className={pillClass}>
          <CreditCard className="h-3.5 w-3.5 text-chart-2" aria-hidden="true" />
          <span>
            {pendingStatementsCount} pending CC{" "}
            {pendingStatementsCount === 1 ? "statement" : "statements"}
          </span>
        </Link>
      ) : null}

      {unloggedRecurringCount > 0 ? (
        <button
          type="button"
          onClick={onFocusActionQueue}
          className={pillClass}
        >
          <Repeat className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>
            {unloggedRecurringCount} unlogged recurring{" "}
            {unloggedRecurringCount === 1 ? "bill" : "bills"}
          </span>
        </button>
      ) : null}

      {staleHoldingsCount > 0 ? (
        <Link href={pathsConfig.main.netWorth} className={pillClass}>
          <AlertCircle
            className="h-3.5 w-3.5 text-chart-5"
            aria-hidden="true"
          />
          <span>
            {staleHoldingsCount} stale{" "}
            {staleHoldingsCount === 1 ? "holding" : "holdings"}
          </span>
        </Link>
      ) : null}

      {showFreezeReminder ? (
        <Link href={pathsConfig.main.netWorth} className={pillClass}>
          <CalendarPlus
            className="h-3.5 w-3.5 text-chart-3"
            aria-hidden="true"
          />
          <span>Freeze monthly net worth snapshot</span>
        </Link>
      ) : null}
    </section>
  );
}
