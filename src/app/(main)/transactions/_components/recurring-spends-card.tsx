"use client";

import { Check, ChevronDown, Loader2, Plus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/formatters";

interface RecurringTemplateItem {
  id: number;
  description: string;
  amount: string | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  paymentMethodId: number | null;
  paymentMethodName: string | null;
  isFixed: boolean;
  dayOfMonth: number | null;
  active: boolean;
}

interface RecurringSpendsCardProps {
  onTransactionLogged: () => void;
  categories: Array<{ id: number; name: string }>;
  paymentMethods: Array<{ id: number; name: string }>;
}

export default function RecurringSpendsCard({
  onTransactionLogged,
  categories,
  paymentMethods,
}: RecurringSpendsCardProps) {
  const [templates, setTemplates] = useState<RecurringTemplateItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loggingId, setLoggingId] = useState<number | null>(null);
  const [loggedId, setLoggedId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newDescription, setNewDescription] = useState("");
  const [newAmount, setNewAmount] = useState("");
  const [newCategoryId, setNewCategoryId] = useState<number | null>(null);
  const [newPaymentMethodId, setNewPaymentMethodId] = useState<number | null>(
    null,
  );
  const [newDay, setNewDay] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loggedTimerRef = useRef<number | null>(null);

  const fetchTemplates = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/recurring-templates");
      if (res.ok) {
        const json = await res.json();
        setTemplates(json || []);
      }
    } catch {
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
    return () => {
      if (loggedTimerRef.current !== null) {
        window.clearTimeout(loggedTimerRef.current);
      }
    };
  }, [fetchTemplates]);

  const handleLog = async (template: RecurringTemplateItem) => {
    setLoggingId(template.id);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/recurring-templates/${template.id}/log`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setErrorMessage(
          data?.error || `Could not log ${template.description}.`,
        );
        return;
      }

      setLoggedId(template.id);
      if (loggedTimerRef.current !== null) {
        window.clearTimeout(loggedTimerRef.current);
      }
      loggedTimerRef.current = window.setTimeout(() => setLoggedId(null), 2500);
      onTransactionLogged();
    } catch {
      setErrorMessage(`Network error logging ${template.description}.`);
    } finally {
      setLoggingId(null);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDescription.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/recurring-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: newDescription.trim(),
          amount: newAmount ? Number.parseFloat(newAmount) : null,
          categoryId: newCategoryId,
          paymentMethodId: newPaymentMethodId,
          dayOfMonth: newDay,
          isFixed: true,
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setErrorMessage(data?.error || "Could not save template.");
        return;
      }

      setNewDescription("");
      setNewAmount("");
      setNewCategoryId(null);
      setNewPaymentMethodId(null);
      setNewDay(null);
      setIsAdding(false);
      fetchTemplates();
    } catch {
      setErrorMessage("Network error saving template.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "mt-1 h-8 w-full rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

  return (
    <section
      aria-label="Recurring bills"
      className="rounded-2xl border border-border/70 bg-card p-5"
    >
      <div className="flex items-center justify-between border-b border-border/60 pb-3">
        <h2 className="text-[15px] font-semibold tracking-tight text-foreground">
          Recurring bills
        </h2>

        <button
          type="button"
          onClick={() => {
            setIsAdding((prev) => !prev);
            setErrorMessage(null);
          }}
          className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        >
          {isAdding ? (
            <>
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Close</span>
            </>
          ) : (
            <>
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Add</span>
            </>
          )}
        </button>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </p>
      )}

      {isAdding && (
        <form
          onSubmit={handleCreateTemplate}
          className="mt-3 space-y-2.5 rounded-xl border border-border/70 bg-muted/30 p-3"
        >
          <div>
            <label
              htmlFor="template-description"
              className="block text-[11px] font-medium text-muted-foreground"
            >
              Name
            </label>
            <input
              id="template-description"
              type="text"
              placeholder="Internet, rent, SIP"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="template-amount"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Amount (optional)
              </label>
              <input
                id="template-amount"
                type="number"
                step="0.01"
                placeholder="999"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="template-day"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Due day
              </label>
              <input
                id="template-day"
                type="number"
                min="1"
                max="31"
                placeholder="5"
                value={newDay ?? ""}
                onChange={(e) =>
                  setNewDay(
                    e.target.value ? Number.parseInt(e.target.value, 10) : null,
                  )
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="template-category"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Category
              </label>
              <div className="relative mt-1">
                <select
                  id="template-category"
                  value={newCategoryId ?? ""}
                  onChange={(e) =>
                    setNewCategoryId(
                      e.target.value
                        ? Number.parseInt(e.target.value, 10)
                        : null,
                    )
                  }
                  className="h-8 w-full cursor-pointer appearance-none rounded-lg border border-input bg-background pl-2.5 pr-7 text-xs text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="template-method"
                className="block text-[11px] font-medium text-muted-foreground"
              >
                Method
              </label>
              <div className="relative mt-1">
                <select
                  id="template-method"
                  value={newPaymentMethodId ?? ""}
                  onChange={(e) =>
                    setNewPaymentMethodId(
                      e.target.value
                        ? Number.parseInt(e.target.value, 10)
                        : null,
                    )
                  }
                  className="h-8 w-full cursor-pointer appearance-none rounded-lg border border-input bg-background pl-2.5 pr-7 text-xs text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="">None</option>
                  {paymentMethods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSubmitting || !newDescription.trim()}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting && (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              )}
              <span>{isSubmitting ? "Saving" : "Save bill"}</span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-3 divide-y divide-border/50">
        {isLoading ? (
          ["tpl-1", "tpl-2", "tpl-3"].map((key) => (
            <div key={key} className="flex items-center justify-between py-2.5">
              <div className="space-y-1.5">
                <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
                <div className="h-3 w-16 animate-pulse rounded bg-muted" />
              </div>
              <div className="h-7 w-14 animate-pulse rounded-lg bg-muted" />
            </div>
          ))
        ) : templates.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-xs font-medium text-foreground">
              No recurring bills saved
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Save monthly bills here for one-click logging.
            </p>
          </div>
        ) : (
          templates.map((tpl) => {
            const isLogging = loggingId === tpl.id;
            const isLogged = loggedId === tpl.id;
            const amt = tpl.amount ? Number.parseFloat(tpl.amount) : null;

            return (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          tpl.categoryColor || "var(--muted-foreground)",
                      }}
                      aria-hidden="true"
                    />
                    <p className="truncate text-[13px] font-medium text-foreground">
                      {tpl.description}
                    </p>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 pl-3 text-[11px] text-muted-foreground tabular-nums">
                    <span>
                      {amt !== null
                        ? formatCurrency(amt, { showDecimals: false })
                        : "Variable amount"}
                    </span>
                    {tpl.dayOfMonth && <span>Day {tpl.dayOfMonth}</span>}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isLogging}
                  onClick={() => handleLog(tpl)}
                  className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 motion-reduce:transition-none ${
                    isLogged
                      ? "border-emerald-500/30 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "border-border/80 bg-background text-foreground hover:bg-muted/70"
                  }`}
                >
                  {isLogging ? (
                    <Loader2
                      className="h-3 w-3 animate-spin"
                      aria-hidden="true"
                    />
                  ) : isLogged ? (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  ) : null}
                  <span>{isLogged ? "Logged" : "Log"}</span>
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
