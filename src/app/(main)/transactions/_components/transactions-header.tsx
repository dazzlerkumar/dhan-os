"use client";

import { Download, Loader2, PenLine, Plus } from "lucide-react";
import MonthSelector from "./month-selector";

interface TransactionsHeaderProps {
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onOpenAddModal: () => void;
  onExport: () => void;
  isExporting?: boolean;
  isEntryMode: boolean;
  onToggleEntryMode: () => void;
}

export default function TransactionsHeader({
  selectedMonth,
  onSelectMonth,
  onOpenAddModal,
  onExport,
  isExporting = false,
  isEntryMode,
  onToggleEntryMode,
}: TransactionsHeaderProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
          Transactions
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review monthly cashflow, recurring bills, and payment methods.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <MonthSelector
          selectedMonth={selectedMonth}
          onSelectMonth={onSelectMonth}
        />

        <button
          type="button"
          aria-pressed={isEntryMode}
          onClick={onToggleEntryMode}
          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
            isEntryMode
              ? "border-primary/40 bg-primary/12 text-foreground"
              : "border-border/80 bg-card text-foreground hover:bg-muted/60"
          }`}
        >
          <PenLine
            className={`h-3.5 w-3.5 ${
              isEntryMode ? "text-primary" : "text-muted-foreground"
            }`}
            aria-hidden="true"
          />
          <span>Entry mode</span>
        </button>

        {!isEntryMode && (
          <button
            type="button"
            onClick={onExport}
            disabled={isExporting}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-border/80 bg-card px-3 text-xs font-medium text-foreground shadow-xs transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
          >
            {isExporting ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-muted-foreground"
                aria-hidden="true"
              />
            ) : (
              <Download
                className="h-3.5 w-3.5 text-muted-foreground"
                aria-hidden="true"
              />
            )}
            <span>{isExporting ? "Exporting" : "Export CSV"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenAddModal}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New transaction</span>
        </button>
      </div>
    </header>
  );
}
