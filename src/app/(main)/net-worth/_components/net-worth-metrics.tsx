"use client";

import { AlertCircle, ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type { NetWorthSummary } from "@/types/net-worth";

interface NetWorthMetricsProps {
  summary: NetWorthSummary | null;
  isLoading: boolean;
  hideAmounts: boolean;
  onInspectStale?: () => void;
}

const MASK = "₹••••••";

function formatMoney(value: string, hide: boolean) {
  if (hide) return MASK;
  return formatCurrency(value, { showDecimals: false });
}

export default function NetWorthMetrics({
  summary,
  isLoading,
  hideAmounts,
  onInspectStale,
}: NetWorthMetricsProps) {
  if (isLoading || !summary) {
    return (
      <section
        aria-label="Net worth overview"
        className="overflow-hidden rounded-3xl border border-border/80 bg-card"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="animate-pulse p-6 lg:col-span-5 lg:p-7">
            <div className="h-3.5 w-28 rounded bg-muted" />
            <div className="mt-4 h-11 w-56 rounded-lg bg-muted" />
            <div className="mt-4 h-3.5 w-44 rounded bg-muted" />
          </div>
          <div className="grid grid-cols-1 divide-y divide-border/60 border-t border-border/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:col-span-7 lg:border-t-0 lg:border-l">
            {["s1", "s2", "s3"].map((key) => (
              <div key={key} className="animate-pulse p-5 lg:p-6">
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="mt-3 h-7 w-28 rounded bg-muted" />
                <div className="mt-2.5 h-3 w-24 rounded bg-muted" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const latest = summary.latestSnapshot;
  const diffNum =
    latest?.diff !== null && latest?.diff !== undefined
      ? Number(latest.diff)
      : null;
  const isPositive = diffNum !== null && diffNum > 0;
  const isNegative = diffNum !== null && diffNum < 0;
  const hasGap = (latest?.monthGap ?? 1) > 1;
  const diffComparisonLabel = latest?.comparedMonth
    ? hasGap
      ? `vs ${computeShortMonthLabel(latest.comparedMonth)}`
      : `vs ${computeShortMonthLabel(latest.comparedMonth)} · MoM`
    : "Need 2 snapshots";

  const growthNote =
    summary.cagrPct !== null && !hideAmounts
      ? `${summary.cagrPct > 0 ? "+" : ""}${summary.cagrPct}% CAGR`
      : summary.cumulativeGrowthPct !== null && !hideAmounts
        ? `${summary.cumulativeGrowthPct > 0 ? "+" : ""}${summary.cumulativeGrowthPct}% total`
        : null;

  const grossNum = Number(summary.grossAssets);
  const liabNum = Number(summary.liabilitiesTotal);
  const debtRatio = grossNum > 0 ? (liabNum / grossNum) * 100 : 0;

  return (
    <section
      aria-label="Net worth overview"
      className="animate-nw-rise relative overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-primary/14 blur-3xl"
      />
      <div className="relative grid grid-cols-1 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-4 p-6 lg:col-span-5 lg:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Live Net Worth
              </span>
              {latest?.diffPct !== null &&
              latest?.diffPct !== undefined &&
              !hideAmounts ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                    isPositive
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : isNegative
                        ? "bg-destructive/12 text-destructive"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {isPositive ? (
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  ) : isNegative ? (
                    <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  )}
                  {isPositive ? "+" : ""}
                  {latest.diffPct.toFixed(2)}%
                </span>
              ) : null}
            </div>

            <p className="mt-2.5 text-4xl font-semibold tracking-tight text-foreground tabular-nums sm:text-[2.75rem] sm:leading-none">
              {formatMoney(summary.netWorth, hideAmounts)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
            <span>Assets minus liabilities · excl. unpaid CC bills</span>
            {summary.staleHoldingsCount > 0 ? (
              onInspectStale ? (
                <button
                  type="button"
                  onClick={onInspectStale}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-400"
                >
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                  {summary.staleHoldingsCount} stale{" "}
                  {summary.staleHoldingsCount === 1 ? "holding" : "holdings"}
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                  {summary.staleHoldingsCount} stale
                </span>
              )
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 divide-y divide-border/60 border-t border-border/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:col-span-7 lg:border-t-0 lg:border-l">
          <div className="flex flex-col justify-between p-5 lg:p-6">
            <span className="text-xs font-medium text-muted-foreground">
              Gross Assets
            </span>
            <p className="mt-3 text-xl font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
              {formatMoney(summary.grossAssets, hideAmounts)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {summary.holdingsCount}{" "}
              {summary.holdingsCount === 1 ? "holding" : "holdings"}
              {Number(summary.totalMonthlySip) > 0 && !hideAmounts
                ? ` · ${formatCurrency(summary.totalMonthlySip, { showDecimals: false })}/mo SIP`
                : ""}
            </p>
          </div>

          <div className="flex flex-col justify-between p-5 lg:p-6">
            <span className="text-xs font-medium text-muted-foreground">
              Liabilities
            </span>
            <p className="mt-3 text-xl font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
              {formatMoney(summary.liabilitiesTotal, hideAmounts)}
            </p>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {summary.liabilitiesCount}{" "}
              {summary.liabilitiesCount === 1 ? "active debt" : "active debts"}
              {grossNum > 0 && liabNum > 0 && !hideAmounts
                ? ` · ${debtRatio.toFixed(1)}% of assets`
                : " · no CC bills"}
            </p>
          </div>

          <div className="flex flex-col justify-between p-5 lg:p-6">
            <span className="text-xs font-medium text-muted-foreground">
              Snapshot Delta
            </span>
            <p
              className={cn(
                "mt-3 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl",
                hideAmounts || diffNum === null
                  ? "text-foreground"
                  : isPositive
                    ? "text-emerald-600 dark:text-emerald-400"
                    : isNegative
                      ? "text-destructive"
                      : "text-foreground",
              )}
            >
              {latest?.diff !== null && latest?.diff !== undefined
                ? hideAmounts
                  ? MASK
                  : `${isPositive ? "+" : ""}${formatCurrency(latest.diff, { showDecimals: false })}`
                : "—"}
            </p>
            <p className="mt-2 text-xs text-muted-foreground tabular-nums">
              {growthNote
                ? `${diffComparisonLabel} · ${growthNote}`
                : diffComparisonLabel}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
