"use client";

import { CheckCircle2, CreditCard, Loader2, Repeat } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import pathsConfig from "@/app/config/route-paths";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatMonthDisplay } from "@/lib/formatters";
import { getCurrentMonthIST } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type { CardListItem } from "@/types/cards";
import type { RecurringTemplateItem } from "@/types/transactions";

interface ActionQueueCardProps {
  selectedMonth: string;
  recurringTemplates: RecurringTemplateItem[];
  pendingCards: CardListItem[];
  isLoading: boolean;
  hideAmounts: boolean;
  highlighted?: boolean;
  onRecurringLogged: () => void;
}

export default function ActionQueueCard({
  selectedMonth,
  recurringTemplates,
  pendingCards,
  isLoading,
  hideAmounts,
  highlighted = false,
  onRecurringLogged,
}: ActionQueueCardProps) {
  const [loggingId, setLoggingId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unlogged = recurringTemplates.filter(
    (item) => item.loggedInMonth === false,
  );
  const totalCount = unlogged.length + pendingCards.length;

  const handleLogRecurring = async (template: RecurringTemplateItem) => {
    setLoggingId(template.id);
    setErrorMsg(null);
    try {
      const currentMonth = getCurrentMonthIST();
      const body: { date?: string } = {};
      if (selectedMonth !== currentMonth) {
        const day = String(
          Math.min(Math.max(template.dayOfMonth ?? 1, 1), 28),
        ).padStart(2, "0");
        body.date = `${selectedMonth}-${day}`;
      }

      const res = await fetch(`/api/recurring-templates/${template.id}/log`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setErrorMsg(payload?.error || `Could not log ${template.description}.`);
        return;
      }

      onRecurringLogged();
    } catch {
      setErrorMsg(`Network error logging ${template.description}.`);
    } finally {
      setLoggingId(null);
    }
  };

  if (isLoading) {
    return (
      <section className="rounded-2xl border border-border/80 bg-card p-6">
        <div className="mb-4 h-5 w-36 animate-pulse rounded bg-muted" />
        <div className="space-y-3">
          {["a1", "a2", "a3"].map((key) => (
            <div
              key={key}
              className="h-14 w-full animate-pulse rounded-xl bg-muted/60"
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      id="dashboard-action-queue"
      className={cn(
        "flex h-full flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-2xs transition-shadow duration-300 sm:p-6",
        highlighted ? "ring-2 ring-primary/50" : "ring-0",
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Action Queue
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Recurring bills &amp; pending statements
          </p>
        </div>
        {totalCount > 0 ? (
          <span className="rounded-full bg-primary/12 px-2 py-0.5 font-mono text-[11px] font-semibold text-primary tabular-nums">
            {totalCount}
          </span>
        ) : null}
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMsg}
        </div>
      ) : null}

      {totalCount === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-10 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-chart-3/12 text-emerald-700 dark:text-chart-3">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-medium text-foreground">
            All caught up for {formatMonthDisplay(selectedMonth)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            No unlogged recurring bills or pending card statements.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {unlogged.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                <Repeat className="h-3 w-3 text-primary" aria-hidden="true" />
                <span>Unlogged Recurring ({unlogged.length})</span>
              </div>
              <ul className="divide-y divide-border/50 rounded-2xl border border-border/60 bg-background/40">
                {unlogged.map((item) => {
                  const hasAmount =
                    item.amount !== null && Number.parseFloat(item.amount) > 0;
                  const isBusy = loggingId === item.id;
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.description}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                          {hasAmount
                            ? hideAmounts
                              ? "₹••••"
                              : formatCurrency(item.amount, {
                                  showDecimals: false,
                                })
                            : "Variable amount"}
                          {item.dayOfMonth ? ` · Day ${item.dayOfMonth}` : ""}
                        </p>
                      </div>
                      {hasAmount ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => handleLogRecurring(item)}
                          className="min-h-10 shrink-0 rounded-full px-3 text-xs sm:min-h-8"
                        >
                          {isBusy ? (
                            <Loader2
                              className="h-3 w-3 animate-spin"
                              aria-hidden="true"
                            />
                          ) : null}
                          <span>{isBusy ? "Logging" : "Log"}</span>
                        </Button>
                      ) : (
                        <Link
                          href={pathsConfig.main.transactions}
                          className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-border/80 px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:min-h-8"
                        >
                          Enter
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          {pendingCards.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                <CreditCard
                  className="h-3 w-3 text-chart-2"
                  aria-hidden="true"
                />
                <span>Pending Card Statements ({pendingCards.length})</span>
              </div>
              <ul className="divide-y divide-border/50 rounded-2xl border border-border/60 bg-background/40">
                {pendingCards.map((card) => (
                  <li
                    key={card.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {card.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                        {card.currentCycleSpend !== undefined
                          ? hideAmounts
                            ? "Cycle spend: ₹••••"
                            : `Cycle spend: ${formatCurrency(card.currentCycleSpend, { showDecimals: false })}`
                          : "Statement pending"}
                      </p>
                    </div>
                    <Link
                      href={pathsConfig.main.cards}
                      className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-border/80 px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted sm:min-h-8"
                    >
                      Review
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
