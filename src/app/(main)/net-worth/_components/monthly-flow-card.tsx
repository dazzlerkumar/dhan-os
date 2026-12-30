"use client";

import { ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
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
      <div className="h-44 animate-pulse rounded-2xl border border-border/70 bg-card" />
    );
  }

  const hasSalary = summary.salarySource !== "none";
  const leftoverNum = Number(summary.salaryAccountLeftover);
  const netNum = Number(summary.netMonthlyFlow);

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-muted/30 px-4 py-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Monthly Savings Flow ({computeShortMonthLabel(summary.currentMonth)}
            )
          </h2>
          <p className="text-xs text-muted-foreground">
            Auto baseline from salary, partitions, and active SIPs — only log
            extra additions or withdrawals
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onLogFlow("addition")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-8"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Addition</span>
          </button>
          <button
            type="button"
            onClick={() => onLogFlow("withdrawal")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-8"
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Withdrawal</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            {Number(summary.investPartitionsTotal) > 0
              ? "Auto SIP / Invest"
              : "Auto SIP (Holdings)"}
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
            {money(summary.autoSipAmount, hideAmounts)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {summary.sipSourceMismatch && !hideAmounts
              ? `Holdings SIP differs by ${formatCurrency(summary.sipSourceMismatch, { showDecimals: false })}`
              : Number(summary.investPartitionsTotal) > 0
                ? "From Invest / SIP partition"
                : "Sum of active monthly SIPs"}
          </p>
        </div>

        <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Stays in Salary Acc
          </p>
          <p
            className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
              hasSalary && leftoverNum < 0
                ? "text-destructive"
                : "text-foreground"
            }`}
          >
            {!hasSalary
              ? "—"
              : hideAmounts
                ? MASK
                : formatCurrency(summary.salaryAccountLeftover, {
                    showDecimals: false,
                  })}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {!hasSalary
              ? "Add salary below to calculate"
              : Number(summary.savingsPartitionsTotal) > 0
                ? hideAmounts
                  ? "Savings partition + unallocated"
                  : `${money(summary.savingsPartitionsTotal, false)} savings + ${money(summary.unallocatedSalary, false)} unalloc.`
                : hideAmounts
                  ? "Salary − Partitions − SIP"
                  : `${money(summary.currentSalary, false)} − ${money(summary.salaryPartitionsTotal, false)} − SIP`}
          </p>
        </div>

        <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <ArrowDownLeft
              className="h-3 w-3 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Extra Additions</span>
          </div>
          <p className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
            {hideAmounts
              ? MASK
              : `+${formatCurrency(summary.currentMonthAdditionsTotal, { showDecimals: false })}`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {summary.currentMonthAdditionsCount}{" "}
            {summary.currentMonthAdditionsCount === 1 ? "entry" : "entries"}{" "}
            this month
          </p>
        </div>

        <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
          <div className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
            <ArrowUpRight
              className="h-3 w-3 text-destructive"
              aria-hidden="true"
            />
            <span>Withdrawals</span>
          </div>
          <p className="mt-1 font-mono text-lg font-semibold text-destructive tabular-nums">
            {hideAmounts
              ? MASK
              : `-${formatCurrency(summary.currentMonthWithdrawalsTotal, { showDecimals: false })}`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {summary.currentMonthWithdrawalsCount}{" "}
            {summary.currentMonthWithdrawalsCount === 1 ? "entry" : "entries"}{" "}
            this month
          </p>
        </div>

        <div className="rounded-xl border border-primary/30 bg-primary/5 p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">
            Projected Net Flow
          </p>
          <p className="mt-1 font-mono text-lg font-bold text-foreground tabular-nums">
            {hideAmounts
              ? MASK
              : `${netNum > 0 ? "+" : netNum < 0 ? "-" : ""}${formatCurrency(Math.abs(netNum), { showDecimals: false })}`}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Baseline {money(summary.expectedMonthlyAddition, hideAmounts)} + net
            extras
          </p>
        </div>
      </div>
    </section>
  );
}
