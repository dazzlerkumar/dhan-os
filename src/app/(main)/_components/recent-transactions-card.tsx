"use client";

import { ArrowRight, Receipt } from "lucide-react";
import Link from "next/link";
import pathsConfig from "@/app/config/route-paths";
import { formatCurrency, formatDateDisplay } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { TransactionItem } from "@/types/transactions";

interface CategoryLookupItem {
  id: number;
  name: string;
  color: string | null;
}

interface PaymentMethodLookupItem {
  id: number;
  name: string;
  kind: string;
}

interface RecentTransactionsCardProps {
  transactions: TransactionItem[];
  categories: CategoryLookupItem[];
  paymentMethods: PaymentMethodLookupItem[];
  isLoading: boolean;
  isRefreshing: boolean;
  hideAmounts: boolean;
}

export default function RecentTransactionsCard({
  transactions,
  categories,
  paymentMethods,
  isLoading,
  isRefreshing,
  hideAmounts,
}: RecentTransactionsCardProps) {
  const categoryMap = new Map<number, CategoryLookupItem>();
  for (const cat of categories) categoryMap.set(cat.id, cat);

  const methodMap = new Map<number, PaymentMethodLookupItem>();
  for (const method of paymentMethods) methodMap.set(method.id, method);

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/70 bg-card/65 p-6">
        <div className="mb-4 h-5 w-40 animate-pulse rounded bg-muted" />
        <div className="space-y-3">
          {["r1", "r2", "r3", "r4", "r5"].map((key) => (
            <div
              key={key}
              className="h-11 w-full animate-pulse rounded-xl bg-muted/60"
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      className={cn(
        "flex h-full flex-col rounded-2xl border border-border/70 bg-card/65 p-5 transition-opacity duration-200 sm:p-6",
        isRefreshing ? "opacity-60" : "opacity-100",
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Recent Transactions
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Latest 6 entries in selected month
          </p>
        </div>
        <Link
          href={pathsConfig.main.transactions}
          className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-xs font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8"
        >
          <span>View all</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {transactions.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-10 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <Receipt className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-medium text-foreground">
            No transactions logged
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tap Log above or back-tap your phone to record your first entry.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border/50">
          {transactions.map((tx) => {
            const category = tx.categoryId
              ? categoryMap.get(tx.categoryId)
              : undefined;
            const method = tx.paymentMethodId
              ? methodMap.get(tx.paymentMethodId)
              : undefined;
            const isIncome = tx.flow === "income";
            const isInvest = tx.flow === "invest";
            const sign = isIncome ? "+" : isInvest ? "" : "-";

            return (
              <li
                key={tx.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-foreground">
                      {tx.description}
                    </span>
                    {tx.flow === "expense" && tx.isFixed ? (
                      <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                        Fixed
                      </span>
                    ) : null}
                    {isInvest ? (
                      <span className="rounded-md bg-chart-3/14 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-chart-3">
                        Invest
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      {formatDateDisplay(tx.date)}
                    </span>
                    {category ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/40 px-2 py-0.5 text-foreground/85">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: category.color || "var(--chart-1)",
                          }}
                          aria-hidden="true"
                        />
                        {category.name}
                      </span>
                    ) : null}
                    {method ? (
                      <span className="hidden truncate sm:inline">
                        {method.name}
                      </span>
                    ) : null}
                  </div>
                </div>

                <span
                  className={cn(
                    "shrink-0 font-mono text-sm font-semibold tabular-nums",
                    hideAmounts
                      ? "text-foreground"
                      : isIncome
                        ? "text-emerald-700 dark:text-chart-3"
                        : isInvest
                          ? "text-primary"
                          : "text-foreground",
                  )}
                >
                  {hideAmounts
                    ? "₹••••"
                    : `${sign}${formatCurrency(tx.amount, { showDecimals: false })}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
