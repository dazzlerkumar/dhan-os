"use client";

import { ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel, getCurrentMonthIST } from "@/lib/net-worth";
import type { SalaryHistoryItem } from "@/types/net-worth";

interface SalaryHistorySectionProps {
  entries: SalaryHistoryItem[];
  isLoading: boolean;
  hideAmounts: boolean;
  onAdd: () => void;
  onEdit: (item: SalaryHistoryItem) => void;
  onDelete: (item: SalaryHistoryItem) => void;
}

const MASK = "₹••••••";

export default function SalaryHistorySection({
  entries,
  isLoading,
  hideAmounts,
  onAdd,
  onEdit,
  onDelete,
}: SalaryHistorySectionProps) {
  if (isLoading) {
    return (
      <div className="h-44 animate-pulse rounded-2xl border border-border/70 bg-card" />
    );
  }

  const currentMonthStart = `${getCurrentMonthIST()}-01`;
  const current =
    entries.find((e) => e.effectiveFrom <= currentMonthStart) ?? null;

  return (
    <section
      id="salary-history"
      className="scroll-mt-24 overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-muted/30 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Salary History
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
              {entries.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Latest entry drives{" "}
            <Link
              href="/settings?tab=salary-partitions"
              className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
            >
              Settings → Salary Partitions
            </Link>
          </p>
        </div>

        <button
          type="button"
          onClick={onAdd}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-2xs transition-opacity hover:opacity-95 sm:min-h-8"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Salary</span>
        </button>
      </div>

      {current ? (
        <div className="grid grid-cols-1 gap-3 border-b border-border/60 bg-background/40 px-4 py-3 sm:grid-cols-3">
          <div>
            <p className="text-[11px] text-muted-foreground">
              Current Monthly Salary
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-foreground tabular-nums">
              {hideAmounts
                ? MASK
                : formatCurrency(current.monthlySalary, {
                    showDecimals: false,
                  })}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Effective {computeShortMonthLabel(current.effectiveFrom)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Previous Salary</p>
            <p className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
              {current.previousSalary
                ? hideAmounts
                  ? MASK
                  : formatCurrency(current.previousSalary, {
                      showDecimals: false,
                    })
                : "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-muted-foreground">Latest Change</p>
            <p className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
              {current.diff !== null ? (
                hideAmounts ? (
                  MASK
                ) : (
                  <span className="inline-flex items-center gap-1">
                    {Number(current.diff) > 0 ? (
                      <ArrowUpRight
                        className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    ) : null}
                    {Number(current.diff) > 0 ? "+" : ""}
                    {formatCurrency(current.diff, { showDecimals: false })}
                    {current.diffPct !== null
                      ? ` (${current.diffPct > 0 ? "+" : ""}${current.diffPct.toFixed(1)}%)`
                      : ""}
                  </span>
                )
              ) : (
                "—"
              )}
            </p>
          </div>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-muted-foreground">
          No salary history yet. Add your current (and optional previous)
          monthly take-home salary to drive Settings → Salary Partitions.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead className="border-b border-border/60 text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Effective From</th>
                <th className="px-2 py-2.5 text-right">Monthly Salary</th>
                <th className="px-2 py-2.5 text-right">Change</th>
                <th className="px-2 py-2.5">Label</th>
                <th className="hidden px-2 py-2.5 sm:table-cell">Note</th>
                <th className="w-20 px-3 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {entries.map((row) => {
                const diffNum = row.diff !== null ? Number(row.diff) : null;
                const isCurrent = current?.id === row.id;
                const isScheduled = row.effectiveFrom > currentMonthStart;
                return (
                  <tr key={row.id} className="hover:bg-muted/25">
                    <td className="px-4 py-2.5 font-medium text-foreground">
                      <div className="flex items-center gap-2">
                        <span className="font-mono tabular-nums">
                          {computeShortMonthLabel(row.effectiveFrom)}
                        </span>
                        {isCurrent ? (
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            Current
                          </span>
                        ) : isScheduled ? (
                          <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent-foreground dark:text-accent">
                            Scheduled
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono font-semibold text-foreground tabular-nums">
                      {hideAmounts
                        ? MASK
                        : formatCurrency(row.monthlySalary, {
                            showDecimals: false,
                          })}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                      {diffNum === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : hideAmounts ? (
                        <span className="text-muted-foreground">₹••••</span>
                      ) : (
                        <span
                          className={
                            diffNum > 0
                              ? "font-medium text-emerald-700 dark:text-emerald-400"
                              : diffNum < 0
                                ? "font-medium text-destructive"
                                : "text-muted-foreground"
                          }
                        >
                          {diffNum > 0 ? "+" : ""}
                          {formatCurrency(row.diff, { showDecimals: false })}
                          {row.diffPct !== null
                            ? ` (${diffNum > 0 ? "+" : ""}${row.diffPct.toFixed(1)}%)`
                            : ""}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-foreground">
                      {row.label || "—"}
                    </td>
                    <td className="hidden max-w-48 px-2 py-2.5 text-muted-foreground sm:table-cell">
                      <span className="line-clamp-2">{row.note || "—"}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          aria-label={`Edit salary ${computeShortMonthLabel(row.effectiveFrom)}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:h-7 sm:w-7"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(row)}
                          aria-label={`Delete salary ${computeShortMonthLabel(row.effectiveFrom)}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive sm:h-7 sm:w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
