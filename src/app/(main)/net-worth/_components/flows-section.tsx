"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDateDisplay } from "@/lib/formatters";
import {
  ASSET_CLASS_SHORT_LABELS,
  maskAccountLabel,
  sumDecimalStrings,
} from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type {
  NetWorthFlowDirection,
  NetWorthFlowItem,
} from "@/types/net-worth";

interface FlowsSectionProps {
  flows: NetWorthFlowItem[];
  isLoading: boolean;
  hideAmounts: boolean;
  onAdd: (direction: NetWorthFlowDirection) => void;
  onEdit: (item: NetWorthFlowItem) => void;
  onDelete: (item: NetWorthFlowItem) => void;
}

type FlowFilter = "all" | "addition" | "withdrawal";

export default function FlowsSection({
  flows,
  isLoading,
  hideAmounts,
  onAdd,
  onEdit,
  onDelete,
}: FlowsSectionProps) {
  const [filter, setFilter] = useState<FlowFilter>("all");

  if (isLoading) {
    return (
      <div className="h-52 animate-pulse rounded-3xl border border-border/70 bg-card" />
    );
  }

  const visibleRows = flows.filter((row) =>
    filter === "all" ? true : row.direction === filter,
  );
  const additionsTotal = sumDecimalStrings(
    flows.filter((r) => r.direction === "addition").map((r) => r.amount),
  );
  const withdrawalsTotal = sumDecimalStrings(
    flows.filter((r) => r.direction === "withdrawal").map((r) => r.amount),
  );

  return (
    <section className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Extra Additions & Withdrawals
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {flows.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Non-mutating event log — never alters live holding balances
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-border/80 bg-background/80 p-0.5 text-xs">
            {(["all", "addition", "withdrawal"] as FlowFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                aria-pressed={filter === tab}
                onClick={() => setFilter(tab)}
                className={cn(
                  "min-h-8 cursor-pointer rounded-full px-3 text-xs font-medium capitalize transition-colors",
                  filter === tab
                    ? "bg-foreground text-background shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab === "all" ? "All" : `${tab}s`}
              </button>
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={() => onAdd("addition")}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Addition
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAdd("withdrawal")}
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            Withdrawal
          </Button>
        </div>
      </div>

      {flows.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border/50 bg-muted/20 px-5 py-2.5 text-xs tabular-nums">
          <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
            All time
          </span>
          <span className="text-muted-foreground">
            Additions{" "}
            <strong className="font-semibold text-emerald-600 dark:text-emerald-400">
              {hideAmounts
                ? "₹••••"
                : `+${formatCurrency(additionsTotal, { showDecimals: false })}`}
            </strong>
          </span>
          <span className="text-muted-foreground">
            Withdrawals{" "}
            <strong className="font-semibold text-destructive">
              {hideAmounts
                ? "₹••••"
                : `-${formatCurrency(withdrawalsTotal, { showDecimals: false })}`}
            </strong>
          </span>
        </div>
      ) : null}

      {visibleRows.length === 0 ? (
        <div className="px-5 py-12 text-center text-xs text-muted-foreground">
          {flows.length === 0
            ? "No extra additions or withdrawals logged yet. Fixed SIPs and salary leftover are already counted automatically."
            : `No ${filter} entries logged yet.`}
        </div>
      ) : (
        <>
          <div className="divide-y divide-border/50 sm:hidden">
            {visibleRows.map((row) => {
              const isAdd = row.direction === "addition";
              return (
                <div key={row.id} className="space-y-2 px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                        {isAdd ? (
                          <ArrowDownLeft
                            className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowUpRight
                            className="h-3.5 w-3.5 shrink-0 text-destructive"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{row.purpose}</span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span className="tabular-nums">
                          {formatDateDisplay(row.date)}
                        </span>
                        <span>·</span>
                        <span className="font-mono">
                          {hideAmounts
                            ? "••••"
                            : maskAccountLabel(row.sourceLabel)}
                        </span>
                        {row.assetClass ? (
                          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium">
                            {ASSET_CLASS_SHORT_LABELS[row.assetClass]}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <p
                      className={cn(
                        "shrink-0 text-sm font-semibold tabular-nums",
                        isAdd
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-destructive",
                      )}
                    >
                      {hideAmounts
                        ? "₹••••••"
                        : `${isAdd ? "+" : "-"}${formatCurrency(row.amount, { showDecimals: false })}`}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">
                      {row.note || ""}
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEdit(row)}
                        aria-label={
                          hideAmounts
                            ? `Edit ${row.direction}`
                            : `Edit ${row.direction} ${row.purpose}`
                        }
                        className="h-9 w-9 text-muted-foreground hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDelete(row)}
                        aria-label={
                          hideAmounts
                            ? `Delete ${row.direction}`
                            : `Delete ${row.direction} ${row.purpose}`
                        }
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
                    Date
                  </TableHead>
                  <TableHead className="h-9 px-3 text-[11px] font-medium text-muted-foreground">
                    Type / What For
                  </TableHead>
                  <TableHead className="h-9 px-3 text-[11px] font-medium text-muted-foreground">
                    Account / Source
                  </TableHead>
                  <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                    Amount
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
                {visibleRows.map((row) => {
                  const isAdd = row.direction === "addition";
                  return (
                    <TableRow
                      key={row.id}
                      className="border-border/40 hover:bg-muted/30"
                    >
                      <TableCell className="px-5 py-3 text-muted-foreground tabular-nums">
                        {formatDateDisplay(row.date)}
                      </TableCell>
                      <TableCell className="px-3 py-3 font-medium text-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          {isAdd ? (
                            <ArrowDownLeft
                              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0 text-destructive"
                              aria-hidden="true"
                            />
                          )}
                          <span>{row.purpose}</span>
                        </span>
                      </TableCell>
                      <TableCell className="px-3 py-3 text-muted-foreground">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px]">
                            {hideAmounts
                              ? "••••"
                              : maskAccountLabel(row.sourceLabel)}
                          </span>
                          {row.assetClass ? (
                            <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {ASSET_CLASS_SHORT_LABELS[row.assetClass]}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell
                        className={cn(
                          "px-3 py-3 text-right font-semibold tabular-nums",
                          isAdd
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-destructive",
                        )}
                      >
                        {hideAmounts
                          ? "₹••••••"
                          : `${isAdd ? "+" : "-"}${formatCurrency(row.amount, { showDecimals: false })}`}
                      </TableCell>
                      <TableCell className="hidden max-w-52 whitespace-normal px-3 py-3 text-muted-foreground md:table-cell">
                        <span className="line-clamp-2">{row.note || "—"}</span>
                      </TableCell>
                      <TableCell className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => onEdit(row)}
                            aria-label={
                              hideAmounts
                                ? `Edit ${row.direction}`
                                : `Edit ${row.direction} ${row.purpose}`
                            }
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
                            aria-label={
                              hideAmounts
                                ? `Delete ${row.direction}`
                                : `Delete ${row.direction} ${row.purpose}`
                            }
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
