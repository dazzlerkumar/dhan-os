"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import Link from "next/link";
import pathsConfig from "@/app/config/route-paths";
import { getMonthElapsedPctIST } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type { NetWorthSummary } from "@/types/net-worth";
import type { TransactionSummary } from "@/types/transactions";

interface DashboardHeroProps {
  selectedMonth: string;
  txSummary: TransactionSummary | null;
  nwSummary: NetWorthSummary | null;
  isTxLoading: boolean;
  isNwLoading: boolean;
  isRefreshing: boolean;
  hideAmounts: boolean;
}

const MASK = "₹••••••";

function formatMoney(
  value: number | string | null | undefined,
  hide: boolean,
  showDecimals = false,
) {
  if (hide) return MASK;
  return formatCurrency(value, { showDecimals });
}

function getDaysInMonth(monthStr: string): number {
  const match = monthStr.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!match) return 30;
  return new Date(
    Date.UTC(Number.parseInt(match[1], 10), Number.parseInt(match[2], 10), 0),
  ).getUTCDate();
}

export default function DashboardHero({
  selectedMonth,
  txSummary,
  nwSummary,
  isTxLoading,
  isNwLoading,
  isRefreshing,
  hideAmounts,
}: DashboardHeroProps) {
  const basePartition = Number.parseFloat(txSummary?.basePartition ?? "0") || 0;
  const extraIncome = Number.parseFloat(txSummary?.extraIncome ?? "0") || 0;
  const available = Number.parseFloat(txSummary?.available ?? "0") || 0;
  const fixedExpenses = Number.parseFloat(txSummary?.fixedExpenses ?? "0") || 0;
  const variableExpenses =
    Number.parseFloat(txSummary?.variableExpenses ?? "0") || 0;
  const totalExpenses = fixedExpenses + variableExpenses;
  const creditSpend = Number.parseFloat(txSummary?.creditSpend ?? "0") || 0;
  const debitSpend = Number.parseFloat(txSummary?.debitSpend ?? "0") || 0;
  const cashbacks = Number.parseFloat(txSummary?.cashbacks ?? "0") || 0;
  const remaining = Number.parseFloat(txSummary?.remaining ?? "0") || 0;

  const hasBudget = available > 0;
  const remainingPct = hasBudget
    ? Math.round((remaining / available) * 100)
    : null;
  const netSpent = Math.max(0, totalExpenses - cashbacks);
  const spendProgressPct = hasBudget
    ? Math.min(100, Math.max(0, Math.round((netSpent / available) * 100)))
    : 0;
  const fixedSharePct =
    totalExpenses > 0
      ? Math.round((fixedExpenses / totalExpenses) * 100)
      : null;
  const elapsedPct = getMonthElapsedPctIST(selectedMonth);
  const daysInMonth = getDaysInMonth(selectedMonth);
  const isOverBudget = hasBudget && remaining < 0;

  const latestSnapshot = nwSummary?.latestSnapshot ?? null;
  const diffNum =
    latestSnapshot?.diff !== null && latestSnapshot?.diff !== undefined
      ? Number(latestSnapshot.diff)
      : null;
  const isNwPositive = diffNum !== null && diffNum > 0;
  const isNwNegative = diffNum !== null && diffNum < 0;

  return (
    <section
      aria-label="Dashboard overview"
      className="relative overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/4 h-44 w-[28rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="relative grid grid-cols-1 lg:grid-cols-12">
        <div
          className={cn(
            "flex flex-col justify-between gap-5 p-6 transition-opacity duration-200 lg:col-span-5 lg:p-7",
            isRefreshing && !isTxLoading ? "opacity-60" : "opacity-100",
          )}
        >
          {isTxLoading ? (
            <div className="animate-pulse">
              <div className="h-3.5 w-32 rounded bg-muted" />
              <div className="mt-4 h-11 w-56 rounded-lg bg-muted" />
              <div className="mt-6 h-2 w-full rounded-full bg-muted" />
              <div className="mt-3 h-3.5 w-44 rounded bg-muted" />
            </div>
          ) : (
            <>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold tracking-[0.08em] text-foreground/70 uppercase">
                    Remaining Budget
                  </span>
                  {remainingPct !== null && !hideAmounts ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums",
                        isOverBudget
                          ? "bg-destructive/12 text-destructive"
                          : "bg-chart-3/14 text-emerald-700 dark:text-chart-3",
                      )}
                    >
                      {isOverBudget ? (
                        <ArrowDownRight
                          className="h-3 w-3"
                          aria-hidden="true"
                        />
                      ) : null}
                      {remainingPct}% left
                    </span>
                  ) : !hasBudget ? (
                    <Link
                      href={`${pathsConfig.main.settings}?tab=salary-partitions`}
                      className="rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/20"
                    >
                      No budget set
                    </Link>
                  ) : null}
                </div>

                <p
                  className={cn(
                    "mt-2.5 text-4xl font-semibold tracking-tight tabular-nums sm:text-[2.85rem] sm:leading-none",
                    !hideAmounts && isOverBudget
                      ? "text-destructive"
                      : "text-foreground",
                  )}
                >
                  {formatMoney(remaining, hideAmounts, false)}
                </p>
              </div>

              <div className="space-y-2.5">
                {hasBudget ? (
                  <div className="space-y-1.5">
                    <div className="relative h-2.5 w-full overflow-visible rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-300 motion-reduce:transition-none",
                          isOverBudget ? "bg-destructive" : "bg-primary",
                        )}
                        style={{
                          width: `${hideAmounts ? 0 : spendProgressPct}%`,
                        }}
                      />
                      {elapsedPct !== null ? (
                        <span
                          aria-hidden="true"
                          title={`${elapsedPct}% of month elapsed`}
                          className="absolute top-[-3px] h-4 w-1 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
                          style={{
                            left: `${Math.min(99, Math.max(1, elapsedPct))}%`,
                          }}
                        />
                      ) : null}
                    </div>
                    {elapsedPct !== null ? (
                      <div
                        aria-hidden="true"
                        className="flex items-center justify-between font-mono text-[10px] text-muted-foreground/80 tabular-nums"
                      >
                        <span>D1</span>
                        <span>D15</span>
                        <span>D{daysInMonth}</span>
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-foreground/70 tabular-nums">
                      <span>
                        {hideAmounts ? "••%" : `${spendProgressPct}%`} used
                        {isOverBudget && !hideAmounts ? " · over envelope" : ""}
                      </span>
                      {elapsedPct !== null ? (
                        <span>{elapsedPct}% elapsed</span>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                <p className="text-xs text-muted-foreground">
                  {cashbacks > 0 && !hideAmounts
                    ? `Includes +${formatCurrency(cashbacks, { showDecimals: false })} statement cashback`
                    : "Available envelope minus expenses + cashbacks"}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="grid grid-cols-1 divide-y divide-border/60 border-t border-border/60 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:col-span-7 lg:border-t-0 lg:border-l">
          <Link
            href={pathsConfig.main.transactions}
            className={cn(
              "group flex flex-col justify-between p-5 transition-all hover:bg-muted/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:p-6",
              isRefreshing && !isTxLoading ? "opacity-60" : "opacity-100",
            )}
          >
            {isTxLoading ? (
              <div className="animate-pulse">
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="mt-3 h-7 w-28 rounded bg-muted" />
                <div className="mt-2.5 h-3 w-24 rounded bg-muted" />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground">
                    Available
                  </span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 text-xl font-semibold tracking-tight text-emerald-700 tabular-nums sm:text-2xl dark:text-chart-3">
                  {formatMoney(available, hideAmounts)}
                </p>
                <p className="mt-2 font-mono text-xs text-muted-foreground tabular-nums">
                  {basePartition > 0
                    ? hideAmounts
                      ? "Partition · Extra"
                      : `Base ${formatCurrency(basePartition, { showDecimals: false })}${extraIncome > 0 ? ` · +${formatCurrency(extraIncome, { showDecimals: false })}` : ""}`
                    : "Set partition in Settings"}
                </p>
              </>
            )}
          </Link>

          <Link
            href={pathsConfig.main.transactions}
            className={cn(
              "group flex flex-col justify-between p-5 transition-all hover:bg-muted/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:p-6",
              isRefreshing && !isTxLoading ? "opacity-60" : "opacity-100",
            )}
          >
            {isTxLoading ? (
              <div className="animate-pulse">
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="mt-3 h-7 w-28 rounded bg-muted" />
                <div className="mt-2.5 h-3 w-24 rounded bg-muted" />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground">
                    Total Spent
                  </span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 text-xl font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
                  {formatMoney(totalExpenses, hideAmounts)}
                </p>
                <div className="mt-2 space-y-1 font-mono text-[11px] text-foreground/70 tabular-nums">
                  <p>
                    {fixedSharePct !== null && !hideAmounts
                      ? `Fixed ${fixedSharePct}% · Var ${100 - fixedSharePct}%`
                      : "Fixed / Variable split"}
                  </p>
                  <p className="text-muted-foreground">
                    {hideAmounts
                      ? "Card · Bank"
                      : `Card ${formatCurrency(creditSpend, { showDecimals: false })} · Bank ${formatCurrency(debitSpend, { showDecimals: false })}`}
                  </p>
                </div>
              </>
            )}
          </Link>

          <Link
            href={pathsConfig.main.netWorth}
            className="group flex flex-col justify-between p-5 transition-colors hover:bg-muted/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:p-6"
          >
            {isNwLoading ? (
              <div className="animate-pulse">
                <div className="h-3 w-20 rounded bg-muted" />
                <div className="mt-3 h-7 w-28 rounded bg-muted" />
                <div className="mt-2.5 h-3 w-24 rounded bg-muted" />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground">
                    Live Net Worth
                  </span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-3 text-xl font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
                  {nwSummary
                    ? formatMoney(nwSummary.netWorth, hideAmounts)
                    : "—"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums">
                  {latestSnapshot?.diffPct !== null &&
                  latestSnapshot?.diffPct !== undefined &&
                  !hideAmounts ? (
                    <span
                      className={cn(
                        "inline-flex items-center gap-0.5 font-semibold",
                        isNwPositive
                          ? "text-emerald-700 dark:text-chart-3"
                          : isNwNegative
                            ? "text-destructive"
                            : "text-muted-foreground",
                      )}
                    >
                      {isNwPositive ? (
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      ) : isNwNegative ? (
                        <ArrowDownRight
                          className="h-3 w-3"
                          aria-hidden="true"
                        />
                      ) : (
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      )}
                      {isNwPositive ? "+" : ""}
                      {latestSnapshot.diffPct.toFixed(1)}%
                    </span>
                  ) : null}
                  <span className="text-muted-foreground">
                    {latestSnapshot?.comparedMonth
                      ? `vs ${computeShortMonthLabel(latestSnapshot.comparedMonth)}`
                      : latestSnapshot
                        ? "1 snapshot"
                        : "No snapshots"}
                  </span>
                </div>
              </>
            )}
          </Link>
        </div>
      </div>
    </section>
  );
}
