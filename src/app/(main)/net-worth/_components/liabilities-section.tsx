"use client";

import { AlertCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { formatCurrency, formatDateDisplay } from "@/lib/formatters";
import { maskAccountLabel, sumDecimalStrings } from "@/lib/net-worth";
import type { LiabilityItem } from "@/types/net-worth";

interface LiabilitiesSectionProps {
  liabilities: LiabilityItem[];
  isLoading: boolean;
  hideAmounts: boolean;
  onAdd: () => void;
  onEdit: (liability: LiabilityItem) => void;
  onDelete: (liability: LiabilityItem) => void;
}

export default function LiabilitiesSection({
  liabilities,
  isLoading,
  hideAmounts,
  onAdd,
  onEdit,
  onDelete,
}: LiabilitiesSectionProps) {
  const total = sumDecimalStrings(liabilities.map((l) => l.amount));

  if (isLoading) {
    return (
      <div className="h-40 animate-pulse rounded-2xl border border-border/70 bg-card" />
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-muted/30 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Liabilities
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
              {liabilities.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Track outstanding loan principal only — unpaid credit card bills are
            excluded
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-sm font-semibold text-foreground tabular-nums">
            {hideAmounts
              ? "₹••••••"
              : formatCurrency(total, { showDecimals: false })}
          </span>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-8"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Liability</span>
          </button>
        </div>
      </div>

      {liabilities.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-muted-foreground">
          No liabilities recorded. Net Worth equals Gross Assets.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[340px] text-left text-xs">
            <thead className="border-b border-border/60 text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Institution / Label</th>
                <th className="px-2 py-2.5">Type</th>
                <th className="px-2 py-2.5 text-right">Principal</th>
                <th className="hidden px-2 py-2.5 text-right sm:table-cell">
                  Updated
                </th>
                <th className="w-20 px-3 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {liabilities.map((row) => (
                <tr key={row.id} className="hover:bg-muted/25">
                  <td className="px-4 py-2.5">
                    <div className="font-medium text-foreground">
                      {row.institution}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="font-mono">
                        {hideAmounts ? "••••" : maskAccountLabel(row.label)}
                      </span>
                      {row.isStale ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground dark:text-accent">
                          <AlertCircle
                            className="h-2.5 w-2.5"
                            aria-hidden="true"
                          />
                          Stale
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-2 py-2.5 capitalize text-muted-foreground">
                    {row.kind}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono font-semibold text-foreground tabular-nums">
                    {hideAmounts
                      ? "₹••••••"
                      : formatCurrency(row.amount, { showDecimals: false })}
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
                            ? "Edit liability"
                            : `Edit ${row.institution} ${row.label}`
                        }
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:h-7 sm:w-7"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(row)}
                        aria-label={
                          hideAmounts
                            ? "Delete liability"
                            : `Delete ${row.institution} ${row.label}`
                        }
                        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive sm:h-7 sm:w-7"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
