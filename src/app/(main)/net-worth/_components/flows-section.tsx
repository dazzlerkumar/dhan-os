"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { formatCurrency, formatDateDisplay } from "@/lib/formatters";
import {
  ASSET_CLASS_SHORT_LABELS,
  maskAccountLabel,
  sumDecimalStrings,
} from "@/lib/net-worth";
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
      <div className="h-44 animate-pulse rounded-2xl border border-border/70 bg-card" />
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
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-muted/30 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Extra Additions & Withdrawals
            </h2>
            <span className="rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
              {flows.length}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Log leftover expense savings, external income, or withdrawals —
            never auto-mutates holding balances
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border/80 bg-background p-0.5 text-xs">
            {(["all", "addition", "withdrawal"] as FlowFilter[]).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`min-h-11 rounded-lg px-2.5 py-1 font-medium capitalize transition-colors sm:min-h-8 ${
                  filter === tab
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab === "all" ? "All" : `${tab}s`}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onAdd("addition")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-8"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Addition</span>
          </button>
          <button
            type="button"
            onClick={() => onAdd("withdrawal")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-8"
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Withdrawal</span>
          </button>
        </div>
      </div>

      {flows.length > 0 ? (
        <div className="flex flex-wrap items-center gap-4 border-b border-border/50 bg-background/40 px-4 py-2 text-xs font-mono tabular-nums">
          <span className="text-muted-foreground">
            Additions:{" "}
            <strong className="text-emerald-700 dark:text-emerald-400">
              {hideAmounts
                ? "₹••••"
                : `+${formatCurrency(additionsTotal, { showDecimals: false })}`}
            </strong>
          </span>
          <span className="text-muted-foreground">
            Withdrawals:{" "}
            <strong className="text-destructive">
              {hideAmounts
                ? "₹••••"
                : `-${formatCurrency(withdrawalsTotal, { showDecimals: false })}`}
            </strong>
          </span>
        </div>
      ) : null}

      {visibleRows.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-muted-foreground">
          {flows.length === 0
            ? "No extra additions or withdrawals logged yet. Fixed SIPs and salary leftover are already counted automatically."
            : `No ${filter} entries logged yet.`}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="border-b border-border/60 text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-2 py-2.5">Type / What For</th>
                <th className="px-2 py-2.5">Account / Source</th>
                <th className="px-2 py-2.5 text-right">Amount</th>
                <th className="hidden px-2 py-2.5 sm:table-cell">Note</th>
                <th className="w-20 px-3 py-2.5 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {visibleRows.map((row) => {
                const isAdd = row.direction === "addition";
                return (
                  <tr key={row.id} className="hover:bg-muted/25">
                    <td className="px-4 py-2.5 font-mono text-muted-foreground tabular-nums">
                      {formatDateDisplay(row.date)}
                    </td>
                    <td className="px-2 py-2.5 font-medium text-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        {isAdd ? (
                          <ArrowDownLeft
                            className="h-3.5 w-3.5 shrink-0 text-emerald-700 dark:text-emerald-400"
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
                    </td>
                    <td className="px-2 py-2.5 text-muted-foreground">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono">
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
                    </td>
                    <td
                      className={`px-2 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        isAdd
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-destructive"
                      }`}
                    >
                      {hideAmounts
                        ? "₹••••••"
                        : `${isAdd ? "+" : "-"}${formatCurrency(row.amount, { showDecimals: false })}`}
                    </td>
                    <td className="hidden max-w-48 px-2 py-2.5 text-muted-foreground sm:table-cell">
                      <span className="line-clamp-2">{row.note || "—"}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          aria-label={`Edit ${row.direction} ${row.purpose}`}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:h-7 sm:w-7"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(row)}
                          aria-label={`Delete ${row.direction} ${row.purpose}`}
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
