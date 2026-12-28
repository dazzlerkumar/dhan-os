"use client";

import { ChevronDown, PieChart } from "lucide-react";
import { useEffect, useState } from "react";
import { formatCurrency } from "@/lib/formatters";
import type { CategoryBreakdownItem } from "@/types/transactions";

interface ExpenseBreakdownProps {
  selectedMonth: string;
  refreshKey?: number;
  selectedCategoryId: number | null;
  onSelectCategory: (categoryId: number | null) => void;
}

const DEFAULT_CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "#0EA5E9",
  "#8B5CF6",
  "#64748B",
];

export default function ExpenseBreakdown({
  selectedMonth,
  refreshKey = 0,
  selectedCategoryId,
  onSelectCategory,
}: ExpenseBreakdownProps) {
  const [data, setData] = useState<CategoryBreakdownItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    void refreshKey;
    async function loadBreakdown() {
      setIsLoading(true);
      try {
        const res = await fetch(
          `/api/transactions/category-breakdown?month=${selectedMonth}`,
        );
        if (res.ok) {
          const json = await res.json();
          setData(json || []);
        }
      } catch {
      } finally {
        setIsLoading(false);
      }
    }
    loadBreakdown();
  }, [selectedMonth, refreshKey]);

  const totalExpense = data.reduce(
    (acc, curr) => acc + (Number.parseFloat(curr.total) || 0),
    0,
  );

  const visibleItems = showAll ? data : data.slice(0, 6);
  const segmentGap = data.length > 1 ? 0.5 : 0;

  let cumulativePercent = 0;
  const donutSegments = data.map((item, index) => {
    const val = Number.parseFloat(item.total) || 0;
    const rawPercent = totalExpense > 0 ? (val / totalExpense) * 100 : 0;
    const drawPercent = Math.max(0, rawPercent - segmentGap);
    const strokeDasharray = `${drawPercent} ${100 - drawPercent}`;
    const strokeDashoffset = -cumulativePercent;
    cumulativePercent += rawPercent;
    const color =
      item.color || DEFAULT_CHART_COLORS[index % DEFAULT_CHART_COLORS.length];

    return {
      key: item.categoryId ?? `uncat-${index}`,
      categoryId: item.categoryId,
      name: item.name,
      val,
      percent: rawPercent,
      color,
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <section
      aria-label="Expense breakdown"
      className="rounded-2xl border border-border/70 bg-card p-5"
    >
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
          Expense breakdown
        </h2>
        {selectedCategoryId !== null && (
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className="cursor-pointer text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Reset
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center py-6">
          <div className="h-36 w-36 animate-pulse rounded-full bg-muted/70" />
          <div className="mt-5 w-full space-y-2.5">
            <div className="h-4 w-full animate-pulse rounded bg-muted/60" />
            <div className="h-4 w-full animate-pulse rounded bg-muted/60" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-muted/60" />
          </div>
        </div>
      ) : data.length === 0 || totalExpense === 0 ? (
        <div className="py-10 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <PieChart className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-xs font-medium text-foreground">
            No expenses yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Log an expense to see category shares.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          <div className="relative flex items-center justify-center py-1">
            <svg
              className="h-40 w-40 -rotate-90 transform"
              viewBox="0 0 36 36"
              aria-hidden="true"
            >
              <circle
                cx="18"
                cy="18"
                r="15.91549430918954"
                fill="transparent"
                stroke="currentColor"
                strokeWidth="3.2"
                className="text-muted/50"
              />
              {donutSegments.map((seg) => {
                const isDimmed =
                  selectedCategoryId !== null &&
                  seg.categoryId !== selectedCategoryId;
                return (
                  <circle
                    key={seg.key}
                    cx="18"
                    cy="18"
                    r="15.91549430918954"
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth="3.2"
                    strokeDasharray={seg.strokeDasharray}
                    strokeDashoffset={seg.strokeDashoffset}
                    strokeLinecap="butt"
                    opacity={isDimmed ? 0.25 : 1}
                    className="transition-opacity duration-200 motion-reduce:transition-none"
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-medium text-muted-foreground">
                Total spent
              </span>
              <span className="mt-0.5 text-sm font-semibold tracking-tight text-foreground tabular-nums">
                {formatCurrency(totalExpense, { showDecimals: false })}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            {visibleItems.map((item, idx) => {
              const val = Number.parseFloat(item.total) || 0;
              const percent =
                totalExpense > 0 ? Math.round((val / totalExpense) * 100) : 0;
              const color =
                item.color ||
                DEFAULT_CHART_COLORS[idx % DEFAULT_CHART_COLORS.length];
              const isSelected =
                item.categoryId !== null &&
                selectedCategoryId === item.categoryId;
              const isClickable = item.categoryId !== null;

              return (
                <button
                  key={item.categoryId ?? `uncat-${idx}`}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => {
                    if (!isClickable) return;
                    onSelectCategory(isSelected ? null : item.categoryId);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                    isClickable ? "cursor-pointer hover:bg-muted/60" : ""
                  } ${isSelected ? "bg-muted text-foreground" : ""}`}
                >
                  <span className="flex min-w-0 items-center gap-2 pr-2">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium text-foreground">
                      {item.name}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2.5 tabular-nums">
                    <span className="font-medium text-foreground">
                      {formatCurrency(val, { showDecimals: false })}
                    </span>
                    <span className="w-8 text-right text-[11px] text-muted-foreground">
                      {percent}%
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {data.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <span>
                {showAll ? "Show less" : `Show all ${data.length} categories`}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 motion-reduce:transition-none ${
                  showAll ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
