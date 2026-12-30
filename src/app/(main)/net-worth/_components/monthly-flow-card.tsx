"use client";

import { AlertTriangle, ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type { NetWorthFlowDirection, NetWorthSummary } from "@/types/net-worth";

interface MonthlyFlowCardProps {
  summary: NetWorthSummary | null;
  isLoading: boolean;
  hideAmounts: boolean;
  onLogFlow: (direction: NetWorthFlowDirection) => void;
}

const MASK = "₹••••••";

function money(val: string, hide: boolean) {
  return hide ? MASK : formatCurrency(val, { showDecimals: false });
}

export default function MonthlyFlowCard({
  summary,
  isLoading,
  hideAmounts,
  onLogFlow,
}: MonthlyFlowCardProps) {
  if (isLoading || !summary) {
    return (
      <div className="h-36 animate-pulse rounded-3xl border border-border/70 bg-card" />
    );
  }

  const hasSalary = summary.salarySource !== "none";
  const leftoverNum = Number(summary.salaryAccountLeftover);
  const netNum = Number(summary.netMonthlyFlow);

  return (
    <section
      aria-label="Monthly savings flow"
      className="animate-nw-rise overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xs"
      style={{ animationDelay: "110ms" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5 sm:px-6">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Monthly Flow · {computeShortMonthLabel(summary.currentMonth)}
          </h2>
          <p className="text-xs text-muted-foreground">
            Baseline from salary, partitions, and SIPs — log only extras or
            withdrawals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onLogFlow("addition")}
            className="min-h-10 sm:min-h-8"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Addition
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onLogFlow("withdrawal")}
            className="min-h-10 sm:min-h-8"
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            Withdrawal
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-border/60 sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-medium text-muted-foreground">
            {Number(summary.investPartitionsTotal) > 0
              ? "Auto SIP / Invest"
              : "Auto SIP (Holdings)"}
          </p>
          <p className="mt-1.5 text-lg font-semibold text-foreground tabular-nums">
            {money(summary.autoSipAmount, hideAmounts)}
          </p>
          {summary.sipSourceMismatch && !hideAmounts ? (
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400">
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              Holdings differ by{" "}
              {formatCurrency(summary.sipSourceMismatch, {
                showDecimals: false,
              })}
            </p>
          ) : (
            <p className="mt-1 text-[11px] text-muted-foreground">
              {Number(summary.investPartitionsTotal) > 0
                ? "From Invest partition"
                : "Sum of active SIPs"}
            </p>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Salary Leftover
          </p>
          <p
            className={cn(
              "mt-1.5 text-lg font-semibold tabular-nums",
              hasSalary && leftoverNum < 0
                ? "text-destructive"
                : "text-foreground",
            )}
          >
            {!hasSalary
              ? "—"
              : hideAmounts
                ? MASK
                : formatCurrency(summary.salaryAccountLeftover, {
                    showDecimals: false,
                  })}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            {!hasSalary
              ? "Add salary in Salary tab"
              : hideAmounts
                ? "Savings + unallocated"
                : Number(summary.savingsPartitionsTotal) > 0
                  ? `${money(summary.savingsPartitionsTotal, false)} sav + ${money(summary.unallocatedSalary, false)} free`
                  : `${money(summary.currentSalary, false)} − ${money(summary.salaryPartitionsTotal, false)} − SIP`}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <ArrowDownLeft
              className="h-3 w-3 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Extra Additions</span>
          </div>
          <p className="mt-1.5 text-lg font-semibold text-foreground tabular-nums">
            {hideAmounts
              ? MASK
              : `+${formatCurrency(summary.currentMonthAdditionsTotal, { showDecimals: false })}`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {summary.currentMonthAdditionsCount}{" "}
            {summary.currentMonthAdditionsCount === 1 ? "entry" : "entries"}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <ArrowUpRight
              className="h-3 w-3 text-destructive"
              aria-hidden="true"
            />
            <span>Withdrawals</span>
          </div>
          <p className="mt-1.5 text-lg font-semibold text-destructive tabular-nums">
            {hideAmounts
              ? MASK
              : `-${formatCurrency(summary.currentMonthWithdrawalsTotal, { showDecimals: false })}`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {summary.currentMonthWithdrawalsCount}{" "}
            {summary.currentMonthWithdrawalsCount === 1 ? "entry" : "entries"}
          </p>
        </div>

        <div className="bg-primary/6 p-4 sm:col-span-2 sm:p-5 lg:col-span-1">
          <p className="text-[11px] font-semibold text-primary">
            Projected Net Flow
          </p>
          <p className="mt-1.5 text-lg font-bold text-foreground tabular-nums">
            {hideAmounts
              ? MASK
              : `${netNum > 0 ? "+" : netNum < 0 ? "-" : ""}${formatCurrency(Math.abs(netNum), { showDecimals: false })}`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
            Base {money(summary.expectedMonthlyAddition, hideAmounts)} + extras
          </p>
        </div>
      </div>
    </section>
  );
}
