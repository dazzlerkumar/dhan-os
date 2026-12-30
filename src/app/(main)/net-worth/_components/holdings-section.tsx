"use client";

import { AlertCircle, Pencil, Plus, Trash2 } from "lucide-react";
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
  ASSET_CLASS_LABELS,
  ASSET_CLASS_ORDER,
  maskAccountLabel,
  sumDecimalStrings,
} from "@/lib/net-worth";
import type { AssetClass, HoldingItem } from "@/types/net-worth";

interface HoldingsSectionProps {
  holdings: HoldingItem[];
  isLoading: boolean;
  hideAmounts: boolean;
  onAdd: (defaultClass: AssetClass) => void;
  onEdit: (holding: HoldingItem) => void;
  onDelete: (holding: HoldingItem) => void;
}

const ASSET_DOT_MAP: Record<AssetClass, string> = {
  savings: "var(--chart-3)",
  fd_rd: "var(--chart-5)",
  mutual_fund: "var(--chart-1)",
  stock: "var(--chart-2)",
};

export default function HoldingsSection({
  holdings,
  isLoading,
  hideAmounts,
  onAdd,
  onEdit,
  onDelete,
}: HoldingsSectionProps) {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-5 w-28 animate-pulse rounded bg-muted" />
          <div className="h-8 w-28 animate-pulse rounded-lg bg-muted" />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {["h1", "h2", "h3", "h4"].map((key) => (
            <div
              key={key}
              className="h-48 animate-pulse rounded-3xl border border-border/70 bg-card"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Asset Holdings
          </h2>
          <p className="text-xs text-muted-foreground">
            Account labels are masked automatically for screenshot safety
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => onAdd("savings")}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add Holding
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {ASSET_CLASS_ORDER.map((assetClass) => {
          const rows = holdings.filter((h) => h.assetClass === assetClass);
          const subtotal = sumDecimalStrings(rows.map((r) => r.amount));
          const showSipCol =
            assetClass === "mutual_fund" ||
            assetClass === "fd_rd" ||
            (!hideAmounts &&
              rows.some((r) => r.monthlySip && Number(r.monthlySip) > 0));

          return (
            <div
              key={assetClass}
              className="flex flex-col overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xs"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ASSET_DOT_MAP[assetClass] }}
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-foreground">
                    {ASSET_CLASS_LABELS[assetClass]}
                  </h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                    {rows.length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground tabular-nums">
                    {hideAmounts
                      ? "₹••••••"
                      : formatCurrency(subtotal, { showDecimals: false })}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onAdd(assetClass)}
                    aria-label={`Add ${ASSET_CLASS_LABELS[assetClass]} holding`}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {rows.length === 0 ? (
                <div className="flex flex-1 items-center justify-center px-5 py-10 text-center text-xs text-muted-foreground">
                  No {ASSET_CLASS_LABELS[assetClass].toLowerCase()} entries yet.
                </div>
              ) : (
                <>
                  <div className="divide-y divide-border/50 sm:hidden">
                    {rows.map((row) => (
                      <div key={row.id} className="space-y-2 px-5 py-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {row.institution}
                            </p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                              <span className="font-mono text-[11px]">
                                {hideAmounts
                                  ? "••••"
                                  : maskAccountLabel(row.instrument)}
                              </span>
                              {row.isStale ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                                  <AlertCircle
                                    className="h-2.5 w-2.5"
                                    aria-hidden="true"
                                  />
                                  Stale
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <p className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                            {hideAmounts
                              ? "₹••••••"
                              : formatCurrency(row.amount, {
                                  showDecimals: false,
                                })}
                          </p>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="tabular-nums">
                            {row.monthlySip && Number(row.monthlySip) > 0
                              ? hideAmounts
                                ? "SIP ₹•••"
                                : `SIP ${formatCurrency(row.monthlySip, { showDecimals: false })}/mo`
                              : `Updated ${formatDateDisplay(row.updatedAt.slice(0, 10))}`}
                          </span>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onEdit(row)}
                              aria-label={
                                hideAmounts
                                  ? "Edit holding"
                                  : `Edit ${row.institution} ${row.instrument}`
                              }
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
                              aria-label={
                                hideAmounts
                                  ? "Delete holding"
                                  : `Delete ${row.institution} ${row.instrument}`
                              }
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
                    ))}
                  </div>

                  <div className="hidden sm:block">
                    <Table className="text-xs">
                      <TableHeader>
                        <TableRow className="border-border/50 hover:bg-transparent">
                          <TableHead className="h-9 px-5 text-[11px] font-medium text-muted-foreground">
                            Institution / Label
                          </TableHead>
                          {showSipCol ? (
                            <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                              SIP / mo
                            </TableHead>
                          ) : null}
                          <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                            Amount
                          </TableHead>
                          <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                            Updated
                          </TableHead>
                          <TableHead className="h-9 w-24 px-4 text-right">
                            <span className="sr-only">Actions</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow
                            key={row.id}
                            className="border-border/40 hover:bg-muted/30"
                          >
                            <TableCell className="px-5 py-3">
                              <div className="font-medium text-foreground">
                                {row.institution}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                <span className="font-mono">
                                  {hideAmounts
                                    ? "••••"
                                    : maskAccountLabel(row.instrument)}
                                </span>
                                {row.isStale ? (
                                  <span
                                    className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400"
                                    title="Not updated in the current month"
                                  >
                                    <AlertCircle
                                      className="h-2.5 w-2.5"
                                      aria-hidden="true"
                                    />
                                    Stale
                                  </span>
                                ) : null}
                              </div>
                            </TableCell>
                            {showSipCol ? (
                              <TableCell className="px-3 py-3 text-right text-muted-foreground tabular-nums">
                                {row.monthlySip && Number(row.monthlySip) > 0
                                  ? hideAmounts
                                    ? "₹•••"
                                    : formatCurrency(row.monthlySip, {
                                        showDecimals: false,
                                      })
                                  : "—"}
                              </TableCell>
                            ) : null}
                            <TableCell className="px-3 py-3 text-right font-semibold text-foreground tabular-nums">
                              {hideAmounts
                                ? "₹••••••"
                                : formatCurrency(row.amount, {
                                    showDecimals: false,
                                  })}
                            </TableCell>
                            <TableCell className="px-3 py-3 text-right text-[11px] text-muted-foreground tabular-nums">
                              {formatDateDisplay(row.updatedAt.slice(0, 10))}
                            </TableCell>
                            <TableCell className="px-4 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => onEdit(row)}
                                  aria-label={
                                    hideAmounts
                                      ? "Edit holding"
                                      : `Edit ${row.institution} ${row.instrument}`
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
                                      ? "Delete holding"
                                      : `Delete ${row.institution} ${row.instrument}`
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
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
