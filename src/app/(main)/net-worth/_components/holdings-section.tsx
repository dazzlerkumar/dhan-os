"use client";

import { AlertCircle, Pencil, Plus, Trash2 } from "lucide-react";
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
        {["h1", "h2"].map((k) => (
          <div
            key={k}
            className="h-44 animate-pulse rounded-2xl border border-border/70 bg-card"
          />
        ))}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            Holdings
          </h2>
          <p className="text-xs text-muted-foreground">
            Account labels are masked automatically for screenshot safety
          </p>
        </div>
        <button
          type="button"
          onClick={() => onAdd("savings")}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-2xs transition-opacity hover:opacity-95 sm:min-h-9"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Holding</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {ASSET_CLASS_ORDER.map((assetClass) => {
          const rows = holdings.filter((h) => h.assetClass === assetClass);
          const subtotal = sumDecimalStrings(rows.map((r) => r.amount));
          const showSipCol =
            assetClass === "mutual_fund" ||
            assetClass === "fd_rd" ||
            rows.some((r) => r.monthlySip && Number(r.monthlySip) > 0);

          return (
            <div
              key={assetClass}
              className="flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border/70 bg-muted/30 px-4 py-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {ASSET_CLASS_LABELS[assetClass]}
                  </h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                    {rows.length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
                    {hideAmounts
                      ? "₹••••••"
                      : formatCurrency(subtotal, { showDecimals: false })}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdd(assetClass)}
                    aria-label={`Add ${ASSET_CLASS_LABELS[assetClass]} holding`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:h-8 sm:w-8"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {rows.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No {ASSET_CLASS_LABELS[assetClass].toLowerCase()} entries yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[340px] text-left text-xs">
                    <thead className="border-b border-border/60 text-[11px] font-medium text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5">Institution / Label</th>
                        {showSipCol ? (
                          <th className="px-2 py-2.5 text-right">SIP / mo</th>
                        ) : null}
                        <th className="px-2 py-2.5 text-right">Amount</th>
                        <th className="hidden px-2 py-2.5 text-right sm:table-cell">
                          Updated
                        </th>
                        <th className="w-20 px-3 py-2.5 text-right">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {rows.map((row) => (
                        <tr
                          key={row.id}
                          className="transition-colors hover:bg-muted/25"
                        >
                          <td className="px-4 py-2.5">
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
                                  className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground dark:text-accent"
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
                          </td>
                          {showSipCol ? (
                            <td className="px-2 py-2.5 text-right font-mono text-muted-foreground tabular-nums">
                              {row.monthlySip && Number(row.monthlySip) > 0
                                ? hideAmounts
                                  ? "₹•••"
                                  : formatCurrency(row.monthlySip, {
                                      showDecimals: false,
                                    })
                                : "—"}
                            </td>
                          ) : null}
                          <td className="px-2 py-2.5 text-right font-mono font-semibold text-foreground tabular-nums">
                            {hideAmounts
                              ? "₹••••••"
                              : formatCurrency(row.amount, {
                                  showDecimals: false,
                                })}
                          </td>
                          <td className="hidden px-2 py-2.5 text-right font-mono text-[11px] text-muted-foreground tabular-nums sm:table-cell">
                            {formatDateDisplay(row.updatedAt.slice(0, 10))}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => onEdit(row)}
                                aria-label={
                                  hideAmounts
                                    ? "Edit holding"
                                    : `Edit ${row.institution} ${row.instrument}`
                                }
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
                                aria-label={
                                  hideAmounts
                                    ? "Delete holding"
                                    : `Delete ${row.institution} ${row.instrument}`
                                }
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
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
