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
      <div className="h-44 animate-pulse rounded-3xl border border-border/70 bg-card" />
    );
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
              Liabilities
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground tabular-nums">
              {liabilities.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Outstanding loan principal only — unpaid credit card bills excluded
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {hideAmounts
              ? "₹••••••"
              : formatCurrency(total, { showDecimals: false })}
          </span>
          <Button variant="outline" size="sm" onClick={onAdd}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Liability
          </Button>
        </div>
      </div>

      {liabilities.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-muted-foreground">
          No liabilities recorded. Net Worth equals Gross Assets.
        </div>
      ) : (
        <>
          <div className="divide-y divide-border/50 sm:hidden">
            {liabilities.map((row) => (
              <div key={row.id} className="space-y-2 px-5 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {row.institution}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="font-mono text-[11px]">
                        {hideAmounts ? "••••" : maskAccountLabel(row.label)}
                      </span>
                      <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground">
                        {row.kind}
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
                      : formatCurrency(row.amount, { showDecimals: false })}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span className="tabular-nums">
                    Updated {formatDateDisplay(row.updatedAt.slice(0, 10))}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onEdit(row)}
                      aria-label={
                        hideAmounts
                          ? "Edit liability"
                          : `Edit ${row.institution} ${row.label}`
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
                          ? "Delete liability"
                          : `Delete ${row.institution} ${row.label}`
                      }
                      className="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                  <TableHead className="h-9 px-3 text-[11px] font-medium text-muted-foreground">
                    Type
                  </TableHead>
                  <TableHead className="h-9 px-3 text-right text-[11px] font-medium text-muted-foreground">
                    Principal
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
                {liabilities.map((row) => (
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
                          {hideAmounts ? "••••" : maskAccountLabel(row.label)}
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
                    </TableCell>
                    <TableCell className="px-3 py-3 capitalize text-muted-foreground">
                      {row.kind}
                    </TableCell>
                    <TableCell className="px-3 py-3 text-right font-semibold text-foreground tabular-nums">
                      {hideAmounts
                        ? "₹••••••"
                        : formatCurrency(row.amount, { showDecimals: false })}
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
                              ? "Edit liability"
                              : `Edit ${row.institution} ${row.label}`
                          }
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => onDelete(row)}
                          aria-label={
                            hideAmounts
                              ? "Delete liability"
                              : `Delete ${row.institution} ${row.label}`
                          }
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
    </section>
  );
}
