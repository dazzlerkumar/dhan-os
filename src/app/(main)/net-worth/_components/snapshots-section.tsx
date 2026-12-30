"use client";

import { CalendarPlus, History, Pencil, Trash2 } from "lucide-react";
import { Fragment } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency } from "@/lib/formatters";
import { computeMonthOnlyLabel, computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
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
      <div className="h-64 animate-pulse rounded-3xl border border-border/70 bg-card" />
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
    <section className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
            Monthly Growth Snapshots
          </h2>
          <p className="text-xs text-muted-foreground">
            Immutable log — editing live holdings never alters frozen months
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onBackfill}>
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            Backfill Month
          </Button>
          <Button variant="secondary" size="sm" onClick={onFreeze}>
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Freeze Month
          </Button>
        </div>
      </div>

      {snapshots.length === 0 ? (
        <div className="px-5 py-12 text-center text-xs text-muted-foreground">
          No snapshots frozen yet. Freeze this month or backfill past months
          from your sheet.
        </div>
      ) : (
        <>
          <div className="sm:hidden">
            {years.map((year) => {
              const yearRows = groupedByYear.get(year) ?? [];
              return (
                <div key={year}>
                  <div className="bg-muted/40 px-5 py-1.5 text-[11px] font-semibold text-foreground tabular-nums">
                    {year}
                  </div>
                  <div className="divide-y divide-border/50">
                    {yearRows.map((row) => {
                      const diffNum =
                        row.diff !== null ? Number(row.diff) : null;
                      const isPos = diffNum !== null && diffNum > 0;
                      const isNeg = diffNum !== null && diffNum < 0;
                      const hasGap = (row.monthGap ?? 1) > 1;
                      return (
                        <div key={row.id} className="space-y-2.5 px-5 py-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-foreground">
                                  {computeMonthOnlyLabel(row.month)}
                                </span>
                                <span className="rounded-full border border-border/80 bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                  {SOURCE_LABELS[row.source]}
                                </span>
                              </div>
                              {diffNum !== null ? (
                                <p
                                  className={cn(
                                    "mt-0.5 text-xs font-medium tabular-nums",
                                    hideAmounts
                                      ? "text-muted-foreground"
                                      : isPos
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : isNeg
                                          ? "text-destructive"
                                          : "text-muted-foreground",
                                  )}
                                >
                                  {hideAmounts
                                    ? "₹••••"
                                    : `${isPos ? "+" : ""}${formatCurrency(row.diff, { showDecimals: false })}${
                                        row.diffPct !== null
                                          ? ` (${isPos ? "+" : ""}${row.diffPct.toFixed(2)}%)`
                                          : ""
                                      }${hasGap && row.comparedMonth ? ` vs ${computeShortMonthLabel(row.comparedMonth)}` : ""}`}
                                </p>
                              ) : null}
                            </div>
                            <p className="text-sm font-semibold text-foreground tabular-nums">
                              {hideAmounts
                                ? "₹••••••"
                                : formatCurrency(row.netWorth, {
                                    showDecimals: false,
                                  })}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums">
                            <div className="flex justify-between gap-2 text-muted-foreground">
                              <span>Savings</span>
                              <span className="text-foreground">
                                {hideAmounts
                                  ? "•••"
                                  : formatCurrency(row.savingsTotal, {
                                      showDecimals: false,
                                    })}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2 text-muted-foreground">
                              <span>FD / RD</span>
                              <span className="text-foreground">
                                {hideAmounts
                                  ? "•••"
                                  : formatCurrency(row.fdRdTotal, {
                                      showDecimals: false,
                                    })}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2 text-muted-foreground">
                              <span>Mutual Funds</span>
                              <span className="text-foreground">
                                {hideAmounts
                                  ? "•••"
                                  : formatCurrency(row.mfTotal, {
                                      showDecimals: false,
                                    })}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2 text-muted-foreground">
                              <span>Stocks</span>
                              <span className="text-foreground">
                                {hideAmounts
                                  ? "•••"
                                  : formatCurrency(row.stocksTotal, {
                                      showDecimals: false,
                                    })}
                              </span>
                            </div>
                            {Number(row.liabilitiesTotal) > 0 ? (
                              <div className="col-span-2 flex justify-between gap-2 text-muted-foreground">
                                <span>Liabilities</span>
                                <span className="text-destructive">
                                  {hideAmounts
                                    ? "•••"
                                    : `-${formatCurrency(row.liabilitiesTotal, {
                                        showDecimals: false,
                                      })}`}
                                </span>
                              </div>
                            ) : null}
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <p className="line-clamp-2 text-[11px] text-muted-foreground">
                              {row.remarks || ""}
                            </p>
                            <div className="flex shrink-0 items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onEdit(row)}
                                aria-label={`Edit snapshot ${computeShortMonthLabel(row.month)}`}
                                className="h-9 w-9 text-muted-foreground hover:text-foreground"
                              >
                                <Pencil
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onDelete(row)}
                                aria-label={`Delete snapshot ${computeShortMonthLabel(row.month)}`}
                                className="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden sm:block">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="border-border/50 hover:bg-transparent">
                  <TableHead className="h-9 px-5 text-[11px] font-medium text-muted-foreground">
                    Month
                  </TableHead>
                  <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                    Net Worth
                  </TableHead>
                  <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                    Change
                  </TableHead>
                  <TableHead className="hidden h-9 px-2.5 text-right text-[11px] font-medium text-muted-foreground lg:table-cell">
                    Savings
                  </TableHead>
                  <TableHead className="hidden h-9 px-2.5 text-right text-[11px] font-medium text-muted-foreground lg:table-cell">
                    FD/RD
                  </TableHead>
                  <TableHead className="hidden h-9 px-2.5 text-right text-[11px] font-medium text-muted-foreground lg:table-cell">
                    MF
                  </TableHead>
                  <TableHead className="hidden h-9 px-2.5 text-right text-[11px] font-medium text-muted-foreground lg:table-cell">
                    Stocks
                  </TableHead>
                  <TableHead className="hidden h-9 px-2.5 text-right text-[11px] font-medium text-muted-foreground lg:table-cell">
                    Debt
                  </TableHead>
                  <TableHead className="h-9 px-3 text-[11px] font-medium text-muted-foreground">
                    Source
                  </TableHead>
                  <TableHead className="hidden h-9 px-3 text-[11px] font-medium text-muted-foreground xl:table-cell">
                    Remarks
                  </TableHead>
                  <TableHead className="h-9 w-24 px-4 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {years.map((year) => {
                  const yearRows = groupedByYear.get(year) ?? [];
                  return (
                    <Fragment key={year}>
                      <TableRow className="border-border/40 bg-muted/35 hover:bg-muted/35">
                        <TableCell
                          colSpan={11}
                          className="px-5 py-1.5 text-[11px] font-semibold text-foreground tabular-nums"
                        >
                          {year}
                        </TableCell>
                      </TableRow>
                      {yearRows.map((row) => {
                        const diffNum =
                          row.diff !== null ? Number(row.diff) : null;
                        const isPos = diffNum !== null && diffNum > 0;
                        const isNeg = diffNum !== null && diffNum < 0;
                        const hasGap = (row.monthGap ?? 1) > 1;
                        return (
                          <TableRow
                            key={row.id}
                            className="border-border/40 hover:bg-muted/30"
                          >
                            <TableCell className="px-5 py-3 font-medium text-foreground">
                              {computeMonthOnlyLabel(row.month)}
                            </TableCell>
                            <TableCell className="px-3 py-3 text-right font-semibold text-foreground tabular-nums">
                              {hideAmounts
                                ? "₹••••••"
                                : formatCurrency(row.netWorth, {
                                    showDecimals: false,
                                  })}
                            </TableCell>
                            <TableCell className="px-3 py-3 text-right tabular-nums">
                              {diffNum === null ? (
                                <span className="text-muted-foreground">—</span>
                              ) : hideAmounts ? (
                                <span className="text-muted-foreground">
                                  ₹••••
                                </span>
                              ) : (
                                <div className="flex flex-col items-end">
                                  <span
                                    className={cn(
                                      "font-semibold",
                                      isPos
                                        ? "text-emerald-600 dark:text-emerald-400"
                                        : isNeg
                                          ? "text-destructive"
                                          : "text-muted-foreground",
                                    )}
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
                            </TableCell>
                            <TableCell className="hidden px-2.5 py-3 text-right text-[11px] text-muted-foreground tabular-nums lg:table-cell">
                              {hideAmounts
                                ? "•••"
                                : formatCurrency(row.savingsTotal, {
                                    showDecimals: false,
                                  })}
                            </TableCell>
                            <TableCell className="hidden px-2.5 py-3 text-right text-[11px] text-muted-foreground tabular-nums lg:table-cell">
                              {hideAmounts
                                ? "•••"
                                : formatCurrency(row.fdRdTotal, {
                                    showDecimals: false,
                                  })}
                            </TableCell>
                            <TableCell className="hidden px-2.5 py-3 text-right text-[11px] text-muted-foreground tabular-nums lg:table-cell">
                              {hideAmounts
                                ? "•••"
                                : formatCurrency(row.mfTotal, {
                                    showDecimals: false,
                                  })}
                            </TableCell>
                            <TableCell className="hidden px-2.5 py-3 text-right text-[11px] text-muted-foreground tabular-nums lg:table-cell">
                              {hideAmounts
                                ? "•••"
                                : formatCurrency(row.stocksTotal, {
                                    showDecimals: false,
                                  })}
                            </TableCell>
                            <TableCell
                              className={cn(
                                "hidden px-2.5 py-3 text-right text-[11px] tabular-nums lg:table-cell",
                                !hideAmounts && Number(row.liabilitiesTotal) > 0
                                  ? "text-destructive"
                                  : "text-muted-foreground",
                              )}
                            >
                              {hideAmounts
                                ? "•••"
                                : Number(row.liabilitiesTotal) > 0
                                  ? `-${formatCurrency(row.liabilitiesTotal, { showDecimals: false })}`
                                  : "—"}
                            </TableCell>
                            <TableCell className="px-3 py-3">
                              <span className="inline-flex rounded-full border border-border/80 bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                                {SOURCE_LABELS[row.source]}
                              </span>
                            </TableCell>
                            <TableCell className="hidden max-w-48 whitespace-normal px-3 py-3 text-muted-foreground xl:table-cell">
                              <span className="line-clamp-2">
                                {row.remarks || "—"}
                              </span>
                            </TableCell>
                            <TableCell className="px-4 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => onEdit(row)}
                                  aria-label={`Edit snapshot ${computeShortMonthLabel(row.month)}`}
                                  className="text-muted-foreground hover:text-foreground"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => onDelete(row)}
                                  aria-label={`Delete snapshot ${computeShortMonthLabel(row.month)}`}
                                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
