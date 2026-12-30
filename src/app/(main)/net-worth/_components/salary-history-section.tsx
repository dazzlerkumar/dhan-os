"use client";

import { ArrowUpRight, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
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
import { computeShortMonthLabel, getCurrentMonthIST } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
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
      <div className="h-56 animate-pulse rounded-3xl border border-border/70 bg-card" />
    );
  }

  const currentMonthStart = `${getCurrentMonthIST()}-01`;
  const current =
    entries.find((e) => e.effectiveFrom <= currentMonthStart) ?? null;

  return (
    <section
      id="salary-history"
      className="scroll-mt-24 overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Salary History
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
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

        <Button variant="secondary" size="sm" onClick={onAdd}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Salary
        </Button>
      </div>

      {current ? (
        <div className="grid grid-cols-1 divide-y divide-border/60 border-b border-border/60 bg-muted/20 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Current Monthly Salary
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {hideAmounts
                ? MASK
                : formatCurrency(current.monthlySalary, {
                    showDecimals: false,
                  })}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Effective {computeShortMonthLabel(current.effectiveFrom)}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Previous Salary
            </p>
            <p className="mt-1 text-xl font-semibold text-foreground tabular-nums">
              {current.previousSalary
                ? hideAmounts
                  ? MASK
                  : formatCurrency(current.previousSalary, {
                      showDecimals: false,
                    })
                : "—"}
            </p>
          </div>
          <div className="px-5 py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">
              Latest Change
            </p>
            <p
              className={cn(
                "mt-1 text-xl font-semibold tabular-nums",
                hideAmounts || current.diff === null
                  ? "text-foreground"
                  : Number(current.diff) > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : Number(current.diff) < 0
                      ? "text-destructive"
                      : "text-foreground",
              )}
            >
              {current.diff !== null ? (
                hideAmounts ? (
                  MASK
                ) : (
                  <span className="inline-flex items-center gap-1">
                    {Number(current.diff) > 0 ? (
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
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
        <div className="px-5 py-12 text-center text-xs text-muted-foreground">
          No salary history yet. Add your current (and optional previous)
          monthly take-home salary to drive Settings → Salary Partitions.
        </div>
      ) : (
        <>
          <div className="divide-y divide-border/50 sm:hidden">
            {entries.map((row) => {
              const diffNum = row.diff !== null ? Number(row.diff) : null;
              const isCurrent = current?.id === row.id;
              const isScheduled = row.effectiveFrom > currentMonthStart;
              return (
                <div key={row.id} className="space-y-2 px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground tabular-nums">
                          {computeShortMonthLabel(row.effectiveFrom)}
                        </span>
                        {isCurrent ? (
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            Current
                          </span>
                        ) : isScheduled ? (
                          <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                            Scheduled
                          </span>
                        ) : null}
                      </div>
                      {diffNum !== null ? (
                        <p
                          className={cn(
                            "mt-0.5 text-xs font-medium tabular-nums",
                            hideAmounts
                              ? "text-muted-foreground"
                              : diffNum > 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : diffNum < 0
                                  ? "text-destructive"
                                  : "text-muted-foreground",
                          )}
                        >
                          {hideAmounts
                            ? "₹••••"
                            : `${diffNum > 0 ? "+" : ""}${formatCurrency(row.diff, { showDecimals: false })}${
                                row.diffPct !== null
                                  ? ` (${diffNum > 0 ? "+" : ""}${row.diffPct.toFixed(1)}%)`
                                  : ""
                              }`}
                        </p>
                      ) : null}
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                      {hideAmounts
                        ? MASK
                        : formatCurrency(row.monthlySalary, {
                            showDecimals: false,
                          })}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">
                      {[row.label, row.note].filter(Boolean).join(" · ")}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEdit(row)}
                        aria-label={`Edit salary ${computeShortMonthLabel(row.effectiveFrom)}`}
                        className="h-9 w-9 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDelete(row)}
                        aria-label={`Delete salary ${computeShortMonthLabel(row.effectiveFrom)}`}
                        className="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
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
                    Effective From
                  </TableHead>
                  <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                    Monthly Salary
                  </TableHead>
                  <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                    Change
                  </TableHead>
                  <TableHead className="h-9 px-3 text-[11px] font-medium text-muted-foreground">
                    Label
                  </TableHead>
                  <TableHead className="hidden h-9 px-3 text-[11px] font-medium text-muted-foreground md:table-cell">
                    Note
                  </TableHead>
                  <TableHead className="h-9 w-24 px-4 text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((row) => {
                  const diffNum = row.diff !== null ? Number(row.diff) : null;
                  const isCurrent = current?.id === row.id;
                  const isScheduled = row.effectiveFrom > currentMonthStart;
                  return (
                    <TableRow
                      key={row.id}
                      className="border-border/40 hover:bg-muted/30"
                    >
                      <TableCell className="px-5 py-3 font-medium text-foreground">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums">
                            {computeShortMonthLabel(row.effectiveFrom)}
                          </span>
                          {isCurrent ? (
                            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                              Current
                            </span>
                          ) : isScheduled ? (
                            <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                              Scheduled
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right font-semibold text-foreground tabular-nums">
                        {hideAmounts
                          ? MASK
                          : formatCurrency(row.monthlySalary, {
                              showDecimals: false,
                            })}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-right tabular-nums">
                        {diffNum === null ? (
                          <span className="text-muted-foreground">—</span>
                        ) : hideAmounts ? (
                          <span className="text-muted-foreground">₹••••</span>
                        ) : (
                          <span
                            className={cn(
                              diffNum > 0
                                ? "font-medium text-emerald-600 dark:text-emerald-400"
                                : diffNum < 0
                                  ? "font-medium text-destructive"
                                  : "text-muted-foreground",
                            )}
                          >
                            {diffNum > 0 ? "+" : ""}
                            {formatCurrency(row.diff, { showDecimals: false })}
                            {row.diffPct !== null
                              ? ` (${diffNum > 0 ? "+" : ""}${row.diffPct.toFixed(1)}%)`
                              : ""}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="px-3 py-3 text-foreground">
                        {row.label || "—"}
                      </TableCell>
                      <TableCell className="hidden max-w-48 whitespace-normal px-3 py-3 text-muted-foreground md:table-cell">
                        <span className="line-clamp-2">{row.note || "—"}</span>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => onEdit(row)}
                            aria-label={`Edit salary ${computeShortMonthLabel(row.effectiveFrom)}`}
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
                            aria-label={`Delete salary ${computeShortMonthLabel(row.effectiveFrom)}`}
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
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
