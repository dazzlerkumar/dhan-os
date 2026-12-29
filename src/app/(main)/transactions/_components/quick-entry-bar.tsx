"use client";

import {
  AlertCircle,
  Check,
  ChevronDown,
  CornerDownLeft,
  Loader2,
  X,
} from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { getTodayIST, isValidCalendarDate } from "@/lib/dates";
import { formatCurrency, formatMonthDisplay } from "@/lib/formatters";
import { createTransactionSchema } from "@/lib/validations/transaction";

interface CategoryMeta {
  id: number;
  name: string;
  defaultType?: "fixed" | "variable";
  color: string | null;
}

interface PaymentMethodMeta {
  id: number;
  name: string;
  kind: string;
  active?: boolean;
}

interface QuickEntryBarProps {
  selectedMonth: string;
  categories: CategoryMeta[];
  paymentMethods: PaymentMethodMeta[];
  descriptionInputRef: RefObject<HTMLInputElement | null>;
  onSaved: (savedDate: string) => void;
  onJumpToMonth: (month: string) => void;
  onOpenFullModal: () => void;
  onAddDraft?: (input: {
    date: string;
    description: string;
    amount: string;
    flow: "income" | "expense" | "invest";
    isFixed: boolean;
    categoryId: number | null;
    paymentMethodId: number | null;
    note: string | null;
  }) => { savedMonth: string };
}

interface SavedFeedback {
  description: string;
  amount: string;
  flow: "income" | "expense" | "invest";
  month: string;
  differentMonth: boolean;
}

const FLOW_OPTIONS: Array<{
  value: "expense" | "income" | "invest";
  label: string;
}> = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "invest", label: "Invest" },
];

function getDefaultDateForMonth(month: string): string {
  const today = getTodayIST();
  if (today.startsWith(month)) {
    return today;
  }
  return `${month}-01`;
}

export default function QuickEntryBar({
  selectedMonth,
  categories,
  paymentMethods,
  descriptionInputRef,
  onSaved,
  onJumpToMonth,
  onOpenFullModal,
  onAddDraft,
}: QuickEntryBarProps) {
  const [date, setDate] = useState<string>(() =>
    getDefaultDateForMonth(selectedMonth),
  );
  const [flow, setFlow] = useState<"expense" | "income" | "invest">("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [isFixed, setIsFixed] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<SavedFeedback | null>(
    null,
  );
  const [batchCount, setBatchCount] = useState(0);

  const amountInputRef = useRef<HTMLInputElement>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDate((prev) =>
      prev.startsWith(selectedMonth)
        ? prev
        : getDefaultDateForMonth(selectedMonth),
    );
  }, [selectedMonth]);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.key.toLowerCase() !== "n"
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      descriptionInputRef.current?.focus();
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [descriptionInputRef]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const handleCategoryChange = (value: string) => {
    const parsedId = value ? Number.parseInt(value, 10) : null;
    setCategoryId(parsedId);
    if (parsedId && flow === "expense") {
      const cat = categories.find((c) => c.id === parsedId);
      if (cat?.defaultType) {
        setIsFixed(cat.defaultType === "fixed");
      }
    }
  };

  const handleClearEntry = () => {
    setDescription("");
    setAmount("");
    setErrorMessage(null);
    descriptionInputRef.current?.focus();
  };

  const submitEntry = async () => {
    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);

    if (!description.trim()) {
      setErrorMessage("Enter a description.");
      descriptionInputRef.current?.focus();
      return;
    }

    const parsed = createTransactionSchema.safeParse({
      date,
      description,
      amount,
      flow,
      isFixed: flow === "expense" ? isFixed : false,
      categoryId,
      paymentMethodId,
      note: null,
      source: "web",
    });

    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setErrorMessage(issue?.message || "Check entered values.");
      if (issue?.path[0] === "amount") {
        amountInputRef.current?.focus();
      } else if (issue?.path[0] === "description") {
        descriptionInputRef.current?.focus();
      }
      return;
    }

    if (!isValidCalendarDate(date)) {
      setErrorMessage("Enter a valid calendar date.");
      return;
    }

    if (onAddDraft) {
      const { savedMonth } = onAddDraft({
        date: parsed.data.date,
        description: parsed.data.description,
        amount: parsed.data.amount,
        flow: parsed.data.flow,
        isFixed: parsed.data.flow === "expense" ? parsed.data.isFixed : false,
        categoryId: parsed.data.categoryId ?? null,
        paymentMethodId: parsed.data.paymentMethodId ?? null,
        note: null,
      });
      const differentMonth = savedMonth !== selectedMonth;

      setSavedFeedback({
        description: parsed.data.description,
        amount: parsed.data.amount,
        flow: parsed.data.flow,
        month: savedMonth,
        differentMonth,
      });
      setBatchCount((prev) => prev + 1);
      setDescription("");
      setAmount("");

      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(
        () => setSavedFeedback(null),
        differentMonth ? 6000 : 2500,
      );

      requestAnimationFrame(() => {
        descriptionInputRef.current?.focus();
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        date?: string;
      } | null;

      if (!res.ok) {
        setErrorMessage(payload?.error || "Could not save transaction.");
        return;
      }

      const savedDate = payload?.date || parsed.data.date;
      const savedMonth = savedDate.slice(0, 7);
      const differentMonth = savedMonth !== selectedMonth;

      setSavedFeedback({
        description: parsed.data.description,
        amount: parsed.data.amount,
        flow: parsed.data.flow,
        month: savedMonth,
        differentMonth,
      });
      setBatchCount((prev) => prev + 1);
      setDescription("");
      setAmount("");

      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      feedbackTimerRef.current = window.setTimeout(
        () => setSavedFeedback(null),
        differentMonth ? 6000 : 3500,
      );

      onSaved(savedDate);
      requestAnimationFrame(() => {
        descriptionInputRef.current?.focus();
      });
    } catch {
      setErrorMessage("Network error. Your entry is still here — try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void submitEntry();
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      handleClearEntry();
      return;
    }
    if (
      e.key === "Enter" &&
      (e.target as HTMLElement).tagName.toLowerCase() === "select"
    ) {
      e.preventDefault();
      void submitEntry();
    }
  };

  const fieldClass =
    "h-10 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 sm:h-9 sm:text-xs motion-reduce:transition-none";

  return (
    <section
      aria-label="Quick transaction entry"
      className="rounded-2xl border border-border/70 bg-card p-4"
    >
      <form onSubmit={handleSubmit} onKeyDown={handleFormKeyDown} noValidate>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-2">
          <fieldset
            aria-label="Transaction flow"
            className="m-0 grid shrink-0 grid-cols-3 rounded-xl border-0 bg-muted p-1 lg:w-[210px]"
          >
            {FLOW_OPTIONS.map((option) => {
              const isSelected = flow === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isSubmitting}
                  onClick={() => setFlow(option.value)}
                  className={`h-8 cursor-pointer rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 sm:h-7 motion-reduce:transition-none ${
                    isSelected
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </fieldset>

          <div className="min-w-0 flex-1">
            <label htmlFor="qe-description" className="sr-only">
              Description
            </label>
            <input
              ref={descriptionInputRef}
              id="qe-description"
              type="text"
              autoComplete="off"
              placeholder="Merchant or description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
              className={fieldClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-2 lg:flex lg:shrink-0 lg:items-center">
            <div className="relative col-span-1 lg:w-32">
              <label htmlFor="qe-amount" className="sr-only">
                Amount in rupees
              </label>
              <span
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
                aria-hidden="true"
              >
                ₹
              </span>
              <input
                ref={amountInputRef}
                id="qe-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={isSubmitting}
                className={`${fieldClass} pl-7 text-right font-medium tabular-nums`}
              />
            </div>

            <div className="col-span-1 lg:w-40">
              <label htmlFor="qe-category" className="sr-only">
                Category
              </label>
              <div className="relative">
                <select
                  id="qe-category"
                  value={categoryId ?? ""}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  disabled={isSubmitting}
                  className={`${fieldClass} cursor-pointer appearance-none pr-8`}
                >
                  <option value="">No category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="col-span-1 lg:w-40">
              <label htmlFor="qe-method" className="sr-only">
                Payment method
              </label>
              <div className="relative">
                <select
                  id="qe-method"
                  value={paymentMethodId ?? ""}
                  onChange={(e) =>
                    setPaymentMethodId(
                      e.target.value
                        ? Number.parseInt(e.target.value, 10)
                        : null,
                    )
                  }
                  disabled={isSubmitting}
                  className={`${fieldClass} cursor-pointer appearance-none pr-8`}
                >
                  <option value="">No method</option>
                  {paymentMethods.map((method) => (
                    <option key={method.id} value={method.id}>
                      {method.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="col-span-1 inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 lg:w-auto motion-reduce:transition-none"
            >
              {isSubmitting ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <>
                  <span>Add</span>
                  <CornerDownLeft className="h-3 w-3" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/50 pt-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="qe-date"
                className="text-xs text-muted-foreground"
              >
                Date
              </label>
              <input
                id="qe-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isSubmitting}
                className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground tabular-nums focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50"
              />
            </div>

            {flow === "expense" && (
              <fieldset
                aria-label="Expense type"
                className="m-0 inline-flex rounded-lg border-0 bg-muted p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={!isFixed}
                  disabled={isSubmitting}
                  onClick={() => setIsFixed(false)}
                  className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                    !isFixed
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Variable
                </button>
                <button
                  type="button"
                  aria-pressed={isFixed}
                  disabled={isSubmitting}
                  onClick={() => setIsFixed(true)}
                  className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                    isFixed
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Fixed
                </button>
              </fieldset>
            )}

            {batchCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 px-2 py-0.5 text-[11px] font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                <Check className="h-3 w-3" aria-hidden="true" />
                {batchCount} added
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {errorMessage ? (
              <p
                role="alert"
                className="inline-flex items-center gap-1.5 font-medium text-destructive"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </p>
            ) : savedFeedback ? (
              <output className="inline-flex flex-wrap items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Added {savedFeedback.description}{" "}
                  {savedFeedback.flow === "income"
                    ? "+"
                    : savedFeedback.flow === "expense"
                      ? "-"
                      : ""}
                  {formatCurrency(savedFeedback.amount)}
                  {savedFeedback.differentMonth
                    ? ` in ${formatMonthDisplay(savedFeedback.month)}`
                    : ""}
                </span>
                {savedFeedback.differentMonth && (
                  <button
                    type="button"
                    onClick={() => onJumpToMonth(savedFeedback.month)}
                    className="cursor-pointer underline underline-offset-2 hover:opacity-80"
                  >
                    Open month
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Dismiss saved message"
                  onClick={() => setSavedFeedback(null)}
                  className="cursor-pointer text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </output>
            ) : (
              <span className="hidden text-muted-foreground sm:inline">
                Press{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
                  N
                </kbd>{" "}
                to focus,{" "}
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
                  Enter
                </kbd>{" "}
                to save and add another.
              </span>
            )}

            <button
              type="button"
              onClick={onOpenFullModal}
              className="cursor-pointer font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              Add note
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
