"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
import type { NetWorthSummary } from "@/types/net-worth";

interface NetWorthMetricsProps {
  summary: NetWorthSummary | null;
  isLoading: boolean;
  hideAmounts: boolean;
}

const MASK = "₹••••••";

function formatMoney(value: string, hide: boolean, showDecimals = false) {
  if (hide) return MASK;
  return formatCurrency(value, { showDecimals });
}

export default function NetWorthMetrics({
  summary,
  isLoading,
  hideAmounts,
}: NetWorthMetricsProps) {
  if (isLoading || !summary) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {["m1", "m2", "m3", "m4"].map((key) => (
          <div
            key={key}
            className="h-28 animate-pulse rounded-2xl border border-border/70 bg-card p-5"
          />
        ))}
      </div>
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
      : `vs ${computeShortMonthLabel(latest.comparedMonth)} (MoM)`
    : "Need 2 snapshots";

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
        <p className="text-xs font-medium text-muted-foreground">
          Net Worth (Live)
        </p>
        <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {formatMoney(summary.netWorth, hideAmounts)}
        </p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          Gross Assets − Liabilities · excl. CC bills
        </p>
      </div>

      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
        <p className="text-xs font-medium text-muted-foreground">
          Gross Assets
        </p>
        <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {formatMoney(summary.grossAssets, hideAmounts)}
        </p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {summary.holdingsCount}{" "}
          {summary.holdingsCount === 1 ? "holding" : "holdings"}
          {Number(summary.totalMonthlySip) > 0 && !hideAmounts
            ? ` · ${formatCurrency(summary.totalMonthlySip, { showDecimals: false })}/mo SIP`
            : ""}
        </p>
      </div>

      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
        <p className="text-xs font-medium text-muted-foreground">Liabilities</p>
        <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {formatMoney(summary.liabilitiesTotal, hideAmounts)}
        </p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {summary.liabilitiesCount}{" "}
          {summary.liabilitiesCount === 1 ? "active debt" : "active debts"} · no
          CC bills
        </p>
      </div>

      <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted-foreground">
            Latest Snapshot Diff
          </p>
          {latest?.diffPct !== null &&
          latest?.diffPct !== undefined &&
          !hideAmounts ? (
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                isPositive
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : isNegative
                    ? "bg-destructive/10 text-destructive"
                    : "bg-muted text-muted-foreground"
              }`}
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
        <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {latest?.diff !== null && latest?.diff !== undefined
            ? hideAmounts
              ? MASK
              : `${isPositive ? "+" : ""}${formatCurrency(latest.diff, { showDecimals: false })}`
            : "—"}
        </p>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {summary.cagrPct !== null && !hideAmounts
            ? `${diffComparisonLabel} · ${summary.cagrPct > 0 ? "+" : ""}${summary.cagrPct}% CAGR`
            : summary.cumulativeGrowthPct !== null && !hideAmounts
              ? `${diffComparisonLabel} · ${summary.cumulativeGrowthPct > 0 ? "+" : ""}${summary.cumulativeGrowthPct}% total`
              : diffComparisonLabel}
        </p>
      </div>
    </div>
  );
}
