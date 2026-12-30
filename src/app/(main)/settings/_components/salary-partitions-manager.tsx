"use client";

import {
  AlertCircle,
  Check,
  ExternalLink,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type {
  SalaryPartitionItem,
  SalaryPartitionKind,
  SalarySettingsResponse,
} from "@/types/transactions";

const DEFAULT_COLORS = ["#713CE9", "#10B981", "#E9713C", "#0EA5E9", "#F59E0B"];

const KIND_LABELS: Record<SalaryPartitionKind, string> = {
  expense: "Expense",
  emi: "EMI / Debt",
  invest: "Invest / SIP",
  savings: "Savings",
};

const KIND_OPTIONS: SalaryPartitionKind[] = [
  "expense",
  "emi",
  "invest",
  "savings",
];

export default function SalaryPartitionsManager() {
  const [monthlySalary, setMonthlySalary] = useState("0");
  const [salarySource, setSalarySource] = useState<
    "salary_history" | "settings" | "none"
  >("none");
  const [salaryEffectiveFrom, setSalaryEffectiveFrom] = useState<string | null>(
    null,
  );
  const [salaryInput, setSalaryInput] = useState("");
  const [partitions, setPartitions] = useState<SalaryPartitionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingSalary, setIsSavingSalary] = useState(false);
  const [savedSalaryTick, setSavedSalaryTick] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newKind, setNewKind] = useState<SalaryPartitionKind>("expense");
  const [newIsExpense, setNewIsExpense] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [mutatingId, setMutatingId] = useState<number | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const fetchSettings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/salary-partitions");
      if (!res.ok) throw new Error("Could not load salary partitions.");
      const data = (await res.json()) as SalarySettingsResponse;
      setMonthlySalary(data.monthlySalary);
      setSalarySource(data.salarySource ?? "settings");
      setSalaryEffectiveFrom(data.effectiveFrom ?? null);
      setSalaryInput(
        Number.parseFloat(data.monthlySalary) > 0
          ? String(Number.parseFloat(data.monthlySalary))
          : "",
      );
      setPartitions(data.partitions || []);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load salary partitions.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
    return () => {
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, [fetchSettings]);

  const handleSaveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseFloat(salaryInput || "0");
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError("Enter a valid salary amount.");
      return;
    }

    setIsSavingSalary(true);
    setError(null);
    try {
      const res = await fetch("/api/salary-partitions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ monthlySalary: parsed }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        if (res.status === 409) {
          await fetchSettings();
        }
        throw new Error(data?.error || "Could not save salary.");
      }
      const updated = (await res.json()) as { monthlySalary: string };
      setMonthlySalary(updated.monthlySalary);
      setSavedSalaryTick(true);
      if (savedTimerRef.current !== null) {
        window.clearTimeout(savedTimerRef.current);
      }
      savedTimerRef.current = window.setTimeout(
        () => setSavedSalaryTick(false),
        2000,
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not save monthly salary.",
      );
    } finally {
      setIsSavingSalary(false);
    }
  };

  const handleCreatePartition = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    const amt = Number.parseFloat(newAmount);
    if (!trimmed) {
      setError("Enter a partition name.");
      return;
    }
    if (!Number.isFinite(amt) || amt < 0) {
      setError("Enter a valid amount.");
      return;
    }

    setIsCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/salary-partitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          amount: amt,
          kind: newIsExpense ? "expense" : newKind,
          isExpensePartition: newIsExpense,
          color: DEFAULT_COLORS[partitions.length % DEFAULT_COLORS.length],
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error || "Could not create partition.");
      }
      const created = (await res.json()) as SalaryPartitionItem;
      setPartitions((prev) => {
        const updated = created.isExpensePartition
          ? prev.map((p) => ({ ...p, isExpensePartition: false }))
          : prev;
        return [...updated, created];
      });
      setNewName("");
      setNewAmount("");
      setNewKind("expense");
      setNewIsExpense(false);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not create partition.",
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdatePartition = async (
    id: number,
    patch: Partial<
      Pick<
        SalaryPartitionItem,
        "name" | "amount" | "kind" | "isExpensePartition"
      >
    >,
  ) => {
    if (mutatingId !== null) return;
    setMutatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/salary-partitions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(data?.error || "Could not update partition.");
      }
      const updated = (await res.json()) as SalaryPartitionItem;
      setPartitions((prev) =>
        prev.map((p) => {
          if (p.id === id) return updated;
          if (updated.isExpensePartition) {
            return { ...p, isExpensePartition: false };
          }
          return p;
        }),
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not update partition.",
      );
    } finally {
      setMutatingId(null);
    }
  };

  const handleDeletePartition = async (id: number) => {
    if (mutatingId !== null) return;
    setMutatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/salary-partitions/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Could not delete partition.");
      setPartitions((prev) => prev.filter((p) => p.id !== id));
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not delete partition.",
      );
    } finally {
      setMutatingId(null);
    }
  };

  const salaryNum = Number.parseFloat(monthlySalary) || 0;
  const allocatedNum = partitions.reduce(
    (sum, p) => sum + (p.active ? Number.parseFloat(p.amount) || 0 : 0),
    0,
  );
  const unallocatedNum = salaryNum - allocatedNum;
  const hasExpensePartition = partitions.some(
    (p) => p.active && p.isExpensePartition,
  );

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-muted" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-border/70 bg-card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
              Monthly salary
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Split your salary into fixed rupee partitions. Mark one as your
              expense partition to drive the Transactions page.
            </p>
          </div>

          {salarySource === "salary_history" ? (
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-right">
                <p className="font-mono text-base font-bold text-foreground tabular-nums">
                  {formatCurrency(salaryNum, { showDecimals: false })}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Synced from Net Worth
                  {salaryEffectiveFrom
                    ? ` · ${computeShortMonthLabel(salaryEffectiveFrom)}`
                    : ""}
                </p>
              </div>
              <Link
                href="/net-worth#salary-history"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-muted sm:min-h-9"
              >
                <span>Manage in Net Worth</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <form
              onSubmit={handleSaveSalary}
              className="flex items-center gap-2"
            >
              <div className="relative w-40">
                <span
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
                  aria-hidden="true"
                >
                  ₹
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  aria-label="Monthly salary in rupees"
                  placeholder="100000"
                  value={salaryInput}
                  onChange={(e) => setSalaryInput(e.target.value)}
                  className="h-11 w-full rounded-xl border border-input bg-background pl-7 pr-3 text-right text-xs font-medium text-foreground tabular-nums focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 sm:h-9"
                />
              </div>
              <button
                type="submit"
                disabled={isSavingSalary}
                className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:h-9"
              >
                {isSavingSalary ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : savedSalaryTick ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : null}
                <span>{savedSalaryTick ? "Saved" : "Save"}</span>
              </button>
            </form>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-border/50 pt-3 text-xs tabular-nums">
          <span className="text-muted-foreground">
            Allocated{" "}
            <strong className="font-semibold text-foreground">
              {formatCurrency(allocatedNum, { showDecimals: false })}
            </strong>
          </span>
          <span
            className={cn(
              unallocatedNum < 0 ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {unallocatedNum < 0 ? "Over-allocated " : "Unallocated "}
            <strong className="font-semibold">
              {formatCurrency(Math.abs(unallocatedNum), {
                showDecimals: false,
              })}
            </strong>
          </span>
          {!hasExpensePartition && partitions.length > 0 && (
            <span className="text-amber-600 dark:text-amber-400">
              Select one partition as your Transactions expense budget.
            </span>
          )}
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-xs text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      <section className="rounded-2xl border border-border/70 bg-card p-5">
        <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
          Partitions
        </h3>

        <div className="mt-3 divide-y divide-border/50">
          {partitions.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No partitions yet. Add Expenses, Loan, Investments, or Goal
              buckets below.
            </p>
          ) : (
            partitions.map((partition) => {
              const amt = Number.parseFloat(partition.amount) || 0;
              const pct =
                salaryNum > 0 ? ((amt / salaryNum) * 100).toFixed(1) : null;

              return (
                <div
                  key={partition.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: partition.color || "var(--primary)",
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-medium text-foreground">
                      {partition.name}
                    </span>
                    {partition.isExpensePartition && (
                      <span className="rounded-md bg-primary/12 px-2 py-0.5 text-[11px] font-medium text-primary">
                        Expenses budget
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="text-sm font-semibold text-foreground">
                        {formatCurrency(amt, { showDecimals: false })}
                      </span>
                      {pct !== null && (
                        <span className="w-12 text-right text-xs text-muted-foreground">
                          {pct}%
                        </span>
                      )}
                    </div>

                    <select
                      aria-label={`Category for ${partition.name}`}
                      disabled={
                        mutatingId === partition.id ||
                        partition.isExpensePartition
                      }
                      value={partition.kind}
                      onChange={(e) =>
                        handleUpdatePartition(partition.id, {
                          kind: e.target.value as SalaryPartitionKind,
                        })
                      }
                      className="h-11 rounded-lg border border-border/80 bg-background px-2 text-xs text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60 sm:h-7"
                    >
                      {KIND_OPTIONS.map((k) => (
                        <option key={k} value={k}>
                          {KIND_LABELS[k]}
                        </option>
                      ))}
                    </select>

                    {!partition.isExpensePartition && (
                      <button
                        type="button"
                        disabled={mutatingId === partition.id}
                        onClick={() =>
                          handleUpdatePartition(partition.id, {
                            isExpensePartition: true,
                          })
                        }
                        className="h-11 cursor-pointer rounded-lg border border-border/80 bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:h-7"
                      >
                        Use for Transactions
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={mutatingId === partition.id}
                      aria-label={`Delete ${partition.name}`}
                      onClick={() => handleDeletePartition(partition.id)}
                      className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:h-8 sm:w-8"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form
          onSubmit={handleCreatePartition}
          className="mt-4 flex flex-col gap-2.5 border-t border-border/60 pt-4 sm:flex-row sm:items-center"
        >
          <input
            type="text"
            placeholder="Partition name (Expenses, Loan, Goal 1)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="h-9 flex-1 rounded-xl border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          <div className="relative sm:w-36">
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
              aria-hidden="true"
            >
              ₹
            </span>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="50000"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              className="h-9 w-full rounded-xl border border-input bg-background pl-7 pr-3 text-right text-xs font-medium text-foreground tabular-nums focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            />
          </div>
          <select
            aria-label="Partition type"
            value={newIsExpense ? "expense" : newKind}
            disabled={newIsExpense}
            onChange={(e) => setNewKind(e.target.value as SalaryPartitionKind)}
            className="h-11 rounded-xl border border-input bg-background px-2.5 text-xs text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60 sm:h-9"
          >
            {KIND_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={newIsExpense}
              onChange={(e) => setNewIsExpense(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Expense budget</span>
          </label>
          <button
            type="submit"
            disabled={isCreating}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-foreground px-3.5 text-xs font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isCreating ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Add</span>
          </button>
        </form>
      </section>
    </div>
  );
}
