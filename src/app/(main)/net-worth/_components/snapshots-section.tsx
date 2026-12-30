"use client";

import { CalendarPlus, History, Pencil, Trash2 } from "lucide-react";
import { Fragment } from "react";
import { formatCurrency } from "@/lib/formatters";
import { computeMonthOnlyLabel, computeShortMonthLabel } from "@/lib/net-worth";
import type { NetWorthSnapshotItem } from "@/types/net-worth";

interface SnapshotsSectionProps {
  snapshots: NetWorthSnapshotItem[];
  isLoading: boolean;
  hideAmounts: boolean;
  onFreeze: () => void;
  onBackfill: () => void;
  onEdit: (snapshot: NetWorthSnapshotItem) => void;
  onDelete: (snapshot: NetWorthSnapshotItem) => void;
}

const SOURCE_LABELS: Record<NetWorthSnapshotItem["source"], string> = {
  live_freeze: "Frozen",
  backfill: "Backfill",
  manual_edit: "Edited",
};

export default function SnapshotsSection({
  snapshots,
  isLoading,
  hideAmounts,
  onFreeze,
  onBackfill,
  onEdit,
  onDelete,
}: SnapshotsSectionProps) {
  if (isLoading) {
    return (
      <div className="h-64 animate-pulse rounded-2xl border border-border/70 bg-card" />
    );
  }

  const groupedByYear = new Map<string, NetWorthSnapshotItem[]>();
  for (const row of snapshots) {
    const year = row.month.slice(0, 4);
    const list = groupedByYear.get(year) ?? [];
    list.push(row);
    groupedByYear.set(year, list);
  }
  const years = [...groupedByYear.keys()].sort((a, b) => b.localeCompare(a));

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-muted/30 px-4 py-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Monthly Growth Snapshots
          </h2>
          <p className="text-xs text-muted-foreground">
            Immutable monthly log — editing holdings never alters past rows
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackfill}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-8"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Backfill Month</span>
          </button>
          <button
            type="button"
            onClick={onFreeze}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-2xs transition-opacity hover:opacity-95 sm:min-h-8"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Freeze Month</span>
          </button>
        </div>
      </div>

      {snapshots.length === 0 ? (
        <div className="px-4 py-10 text-center text-xs text-muted-foreground">
          No snapshots frozen yet. Freeze this month or backfill past months
          from your sheet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-border/60 text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Month</th>
                <th className="px-2 py-2.5 text-right">Growth (Net Worth)</th>
                <th className="px-2 py-2.5 text-right">Diff</th>
                <th className="hidden px-2 py-2.5 text-right md:table-cell">
                  S / FD / MF / EQ / Debt
                </th>
                <th className="px-2 py-2.5">Source</th>
                <th className="px-2 py-2.5">Remarks</th>
                <th className="w-20 px-3 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {years.map((year) => {
                const yearRows = groupedByYear.get(year) ?? [];
                return (
                  <Fragment key={year}>
                    <tr className="bg-muted/40">
                      <td
                        colSpan={7}
                        className="px-4 py-1.5 font-mono text-[11px] font-semibold text-foreground"
                      >
                        {year}
                      </td>
                    </tr>
                    {yearRows.map((row) => {
                      const diffNum =
                        row.diff !== null ? Number(row.diff) : null;
                      const isPos = diffNum !== null && diffNum > 0;
                      const isNeg = diffNum !== null && diffNum < 0;
                      const hasGap = (row.monthGap ?? 1) > 1;
                      return (
                        <tr key={row.id} className="hover:bg-muted/25">
                          <td className="px-4 py-2.5 font-medium text-foreground">
                            {computeMonthOnlyLabel(row.month)}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono font-semibold text-foreground tabular-nums">
                            {hideAmounts
                              ? "₹••••••"
                              : formatCurrency(row.netWorth, {
                                  showDecimals: false,
                                })}
                          </td>
                          <td className="px-2 py-2.5 text-right font-mono tabular-nums">
                            {diffNum === null ? (
                              <span className="text-muted-foreground">—</span>
                            ) : hideAmounts ? (
                              <span className="text-muted-foreground">
                                ₹••••
                              </span>
                            ) : (
                              <div className="flex flex-col items-end">
                                <span
                                  className={
                                    isPos
                                      ? "font-semibold text-emerald-700 dark:text-emerald-400"
                                      : isNeg
                                        ? "font-semibold text-destructive"
                                        : "text-muted-foreground"
                                  }
                                >
                                  {isPos ? "+" : ""}
                                  {formatCurrency(row.diff, {
                                    showDecimals: false,
                                  })}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                  {row.diffPct !== null
                                    ? `${isPos ? "+" : ""}${row.diffPct.toFixed(2)}%`
                                    : "—"}
                                  {hasGap && row.comparedMonth
                                    ? ` vs ${computeShortMonthLabel(row.comparedMonth)}`
                                    : ""}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right font-mono text-[11px] text-muted-foreground tabular-nums md:table-cell">
                            {hideAmounts
                              ? "•••"
                              : [
                                  formatCurrency(row.savingsTotal, {
                                    showDecimals: false,
                                  }),
                                  formatCurrency(row.fdRdTotal, {
                                    showDecimals: false,
                                  }),
                                  formatCurrency(row.mfTotal, {
                                    showDecimals: false,
                                  }),
                                  formatCurrency(row.stocksTotal, {
                                    showDecimals: false,
                                  }),
                                  formatCurrency(row.liabilitiesTotal, {
                                    showDecimals: false,
                                  }),
                                ].join(" · ")}
                          </td>
                          <td className="px-2 py-2.5">
                            <span className="inline-flex rounded-full border border-border/80 bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {SOURCE_LABELS[row.source]}
                            </span>
                          </td>
                          <td className="max-w-52 px-2 py-2.5 text-muted-foreground">
                            <span className="line-clamp-2">
                              {row.remarks || "—"}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onEdit(row)}
                                aria-label={`Edit snapshot ${computeShortMonthLabel(row.month)}`}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:h-7 sm:w-7"
                              >
                                <Pencil
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDelete(row)}
                                aria-label={`Delete snapshot ${computeShortMonthLabel(row.month)}`}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive sm:h-7 sm:w-7"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
