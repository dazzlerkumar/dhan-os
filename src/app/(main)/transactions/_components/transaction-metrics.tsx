"use client";

import { formatCurrency } from "@/lib/formatters";
import type { TransactionSummary } from "@/types/transactions";

interface TransactionMetricsProps {
  summary: TransactionSummary | null;
  isLoading: boolean;
}

export default function TransactionMetrics({
  summary,
  isLoading,
}: TransactionMetricsProps) {
  if (isLoading || !summary) {
    return (
      <section
        aria-label="Monthly summary"
        className="grid grid-cols-1 divide-y divide-border/60 rounded-2xl border border-border/70 bg-card md:grid-cols-3 md:divide-x md:divide-y-0"
      >
        {[1, 2, 3].map((i) => (
          <div key={i} className="animate-pulse p-5">
            <div className="h-3.5 w-24 rounded bg-muted" />
            <div className="mt-3 h-8 w-40 rounded bg-muted" />
            <div className="mt-3 h-3 w-32 rounded bg-muted" />
          </div>
        ))}
      </section>
    );
  }

  const income = Number.parseFloat(summary.income) || 0;
  const fixedExpenses = Number.parseFloat(summary.fixedExpenses) || 0;
  const variableExpenses = Number.parseFloat(summary.variableExpenses) || 0;
  const totalExpenses = fixedExpenses + variableExpenses;
  const savings = Number.parseFloat(summary.savings) || 0;
  const cashbacks = Number.parseFloat(summary.cashbacks) || 0;
  const creditSpend = Number.parseFloat(summary.creditSpend) || 0;
  const debitSpend = Number.parseFloat(summary.debitSpend) || 0;
  const savingsRate = income > 0 ? Math.round((savings / income) * 100) : 0;
  const fixedShare =
    totalExpenses > 0 ? Math.round((fixedExpenses / totalExpenses) * 100) : 0;

  return (
    <section
      aria-label="Monthly summary"
      className="grid grid-cols-1 divide-y divide-border/60 rounded-2xl border border-border/70 bg-card md:grid-cols-3 md:divide-x md:divide-y-0"
    >
      <div className="flex flex-col justify-between p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Net savings
          </span>
          {income > 0 && (
            <span
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                savings >= 0
                  ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                  : "bg-rose-500/12 text-rose-600 dark:text-rose-400"
              }`}
            >
              {savingsRate}% saved
            </span>
          )}
        </div>

        <p
          className={`mt-2.5 text-2xl font-semibold tracking-tight tabular-nums sm:text-[28px] ${
            savings >= 0
              ? "text-foreground"
              : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {formatCurrency(savings)}
        </p>

        <p className="mt-2 text-xs text-muted-foreground tabular-nums">
          {cashbacks > 0
            ? `Includes ${formatCurrency(cashbacks, { showDecimals: false })} cashback`
            : "Income minus total expenses"}
        </p>
      </div>

      <div className="flex flex-col justify-between p-5">
        <span className="text-xs font-medium text-muted-foreground">
          Income
        </span>

        <p className="mt-2.5 text-2xl font-semibold tracking-tight text-emerald-600 tabular-nums sm:text-[28px] dark:text-emerald-400">
          {formatCurrency(income)}
        </p>

        <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground tabular-nums">
          <span>
            Cashback {formatCurrency(cashbacks, { showDecimals: false })}
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-between p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            Expenses
          </span>
          {totalExpenses > 0 && (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {fixedShare}% fixed
            </span>
          )}
        </div>

        <p className="mt-2.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-[28px]">
          {formatCurrency(totalExpenses)}
        </p>

        <div className="mt-2.5 space-y-2">
          {totalExpenses > 0 && (
            <div
              className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted"
              aria-hidden="true"
            >
              <div
                className="h-full bg-primary transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${fixedShare}%` }}
              />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
            <span>
              Fixed {formatCurrency(fixedExpenses, { showDecimals: false })}
            </span>
            <span>
              Variable{" "}
              {formatCurrency(variableExpenses, { showDecimals: false })}
            </span>
            <span>
              Card {formatCurrency(creditSpend, { showDecimals: false })}
            </span>
            <span>
              Bank {formatCurrency(debitSpend, { showDecimals: false })}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
