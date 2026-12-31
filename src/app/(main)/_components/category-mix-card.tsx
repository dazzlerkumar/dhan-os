"use client";

import { PieChart } from "lucide-react";
import Link from "next/link";
import pathsConfig from "@/app/config/route-paths";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { CategoryBreakdownItem } from "@/types/transactions";

interface CategoryMixCardProps {
  items: CategoryBreakdownItem[];
  isLoading: boolean;
  isRefreshing: boolean;
  hideAmounts: boolean;
}

const CHART_FALLBACKS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export default function CategoryMixCard({
  items,
  isLoading,
  isRefreshing,
  hideAmounts,
}: CategoryMixCardProps) {
  if (isLoading) {
    return (
      <section className="h-[26rem] animate-pulse rounded-2xl border border-border/80 bg-card p-6" />
    );
  }

  const parsed = items
    .map((item, idx) => ({
      key:
        item.categoryId !== null
          ? `cat-${item.categoryId}`
          : `uncat-${item.name}-${idx}`,
      name: item.name,
      amount: Number.parseFloat(item.total) || 0,
      color: item.color || CHART_FALLBACKS[idx % CHART_FALLBACKS.length],
    }))
    .filter((item) => item.amount > 0);

  const totalSpent = parsed.reduce((acc, item) => acc + item.amount, 0);

  const topFive = parsed.slice(0, 5);
  const rest = parsed.slice(5);
  const otherTotal = rest.reduce((acc, item) => acc + item.amount, 0);
  const rows =
    otherTotal > 0
      ? [
          ...topFive,
          {
            key: "other-group",
            name: `Other (${rest.length})`,
            amount: otherTotal,
            color: "var(--muted-foreground)",
          },
        ]
      : topFive;

  return (
    <section
      className={cn(
        "flex h-full flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-2xs transition-opacity duration-200 sm:p-6",
        isRefreshing ? "opacity-60" : "opacity-100",
      )}
    >
      <div className="mb-5 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Top Category Mix
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Expenses in selected month
          </p>
        </div>
        <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
          {hideAmounts
            ? "₹••••"
            : formatCurrency(totalSpent, { showDecimals: false })}
        </span>
      </div>

      {rows.length === 0 || totalSpent <= 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-10 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <PieChart className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-medium text-foreground">
            No expenses yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Log an expense to break down your spend by category.
          </p>
        </div>
      ) : (
        <ul className="flex flex-1 flex-col justify-center gap-4">
          {rows.map((row) => {
            const pct = totalSpent > 0 ? (row.amount / totalSpent) * 100 : 0;
            return (
              <li key={row.key}>
                <Link
                  href={pathsConfig.main.transactions}
                  className="group block space-y-1.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: row.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-foreground group-hover:text-primary">
                        {row.name}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-baseline gap-2.5 font-mono tabular-nums">
                      <span className="font-semibold text-foreground">
                        {hideAmounts
                          ? "₹••••"
                          : formatCurrency(row.amount, { showDecimals: false })}
                      </span>
                      <span className="w-10 text-right text-[11px] text-muted-foreground">
                        {pct.toFixed(0)}%
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
                      style={{
                        width: `${Math.max(2, pct)}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-5 flex items-center justify-between border-t border-border/60 pt-3.5 text-xs">
        <span className="text-muted-foreground">
          {parsed.length} {parsed.length === 1 ? "category" : "categories"}
        </span>
        <Link
          href={pathsConfig.main.transactions}
          className="font-medium text-primary hover:underline"
        >
          View ledger
        </Link>
      </div>
    </section>
  );
}
