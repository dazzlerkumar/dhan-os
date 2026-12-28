"use client";

import { AlertCircle, Check, CornerDownLeft, Loader2, X } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { getTodayIST } from "@/lib/dates";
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
}

interface SavedFeedback {
  description: string;
  amount: string;
  flow: "income" | "expense" | "invest";
  month: string;
  differentMonth: boolean;
}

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
      setErrorMessage("Description is required.");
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
        setErrorMessage(payload?.error || "Failed to save transaction.");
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
        differentMonth ? 6000 : 3000,
      );

      onSaved(savedDate);
      requestAnimationFrame(() => {
        descriptionInputRef.current?.focus();
      });
    } catch {
      setErrorMessage("Network error. Your entry was kept — try again.");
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

  const inputBase =
    "h-11 w-full rounded-lg border border-input bg-background px-2.5 text-base text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-50 sm:h-9 sm:text-xs motion-reduce:transition-none";

  return (
    <section
      aria-label="Quick transaction entry"
      className="rounded-2xl border border-border/80 bg-card p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Quick Entry
          </h2>
          <span className="hidden rounded-md border border-border/80 bg-muted/50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground sm:inline-flex">
            Sheet mode
          </span>
          {batchCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
              <Check className="h-3 w-3" aria-hidden="true" />
              {batchCount} added
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenFullModal}
          className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Open detailed form
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        onKeyDown={handleFormKeyDown}
        noValidate
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-12 sm:items-end sm:gap-2 xl:grid-cols-[136px_96px_minmax(180px,1.5fr)_108px_minmax(132px,1fr)_minmax(140px,1fr)_84px_82px]"
      >
        <div className="col-span-1 sm:col-span-3 xl:col-span-1">
          <label
            htmlFor="qe-date"
            className="mb-1 block text-[11px] font-medium text-muted-foreground"
          >
            Date
          </label>
          <input
            id="qe-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={isSubmitting}
            className={`${inputBase} font-mono tabular-nums`}
          />
        </div>

        <div className="col-span-1 sm:col-span-2 xl:col-span-1">
          <label
            htmlFor="qe-flow"
            className="mb-1 block text-[11px] font-medium text-muted-foreground"
          >
            Flow
          </label>
          <select
            id="qe-flow"
            value={flow}
            onChange={(e) =>
              setFlow(e.target.value as "expense" | "income" | "invest")
            }
            disabled={isSubmitting}
            className={inputBase}
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
            <option value="invest">Invest</option>
          </select>
        </div>

        <div className="col-span-2 sm:col-span-4 xl:col-span-1">
          <label
            htmlFor="qe-description"
            className="mb-1 block text-[11px] font-medium text-muted-foreground"
          >
            Description <span className="text-destructive">*</span>
          </label>
          <input
            ref={descriptionInputRef}
            id="qe-description"
            type="text"
            autoComplete="off"
            placeholder="Swiggy, Instamart, Salary..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={isSubmitting}
            className={inputBase}
          />
        </div>

        <div className="col-span-1 sm:col-span-3 xl:col-span-1">
          <label
            htmlFor="qe-amount"
            className="mb-1 block text-[11px] font-medium text-muted-foreground"
          >
            Amount (₹) <span className="text-destructive">*</span>
          </label>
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
            className={`${inputBase} font-mono font-semibold tabular-nums`}
          />
        </div>

        <div className="col-span-1 sm:col-span-4 xl:col-span-1">
          <label
            htmlFor="qe-category"
            className="mb-1 block text-[11px] font-medium text-muted-foreground"
          >
            Category
          </label>
          <select
            id="qe-category"
            value={categoryId ?? ""}
            onChange={(e) => handleCategoryChange(e.target.value)}
            disabled={isSubmitting}
            className={inputBase}
          >
            <option value="">None</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-1 sm:col-span-4 xl:col-span-1">
          <label
            htmlFor="qe-method"
            className="mb-1 block text-[11px] font-medium text-muted-foreground"
          >
            Method
          </label>
          <select
            id="qe-method"
            value={paymentMethodId ?? ""}
            onChange={(e) =>
              setPaymentMethodId(
                e.target.value ? Number.parseInt(e.target.value, 10) : null,
              )
            }
            disabled={isSubmitting}
            className={inputBase}
          >
            <option value="">None</option>
            {paymentMethods.map((method) => (
              <option key={method.id} value={method.id}>
                {method.name}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-1 sm:col-span-2 xl:col-span-1">
          <span className="mb-1 block text-[11px] font-medium text-muted-foreground">
            Type
          </span>
          <button
            type="button"
            disabled={isSubmitting || flow !== "expense"}
            aria-pressed={flow === "expense" ? isFixed : false}
            onClick={() => setIsFixed((prev) => !prev)}
            className={`h-11 w-full cursor-pointer rounded-lg border px-2 text-xs font-semibold transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-45 sm:h-9 motion-reduce:transition-none ${
              flow === "expense" && isFixed
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-input bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {flow !== "expense" ? "—" : isFixed ? "Fixed" : "Variable"}
          </button>
        </div>

        <div className="col-span-2 flex gap-2 sm:col-span-2 xl:col-span-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:opacity-50 sm:h-9 sm:text-xs motion-reduce:transition-none"
          >
            {isSubmitting ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <>
                <span>Add</span>
                <CornerDownLeft
                  className="hidden h-3 w-3 xl:inline"
                  aria-hidden="true"
                />
              </>
            )}
          </button>
        </div>
      </form>

      <div className="mt-2.5 flex min-h-5 flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2">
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
                Saved {savedFeedback.description} (
                {savedFeedback.flow === "income" ? "+" : "-"}
                {formatCurrency(savedFeedback.amount)})
                {savedFeedback.differentMonth
                  ? ` to ${formatMonthDisplay(savedFeedback.month)}`
                  : ""}
              </span>
              {savedFeedback.differentMonth && (
                <button
                  type="button"
                  onClick={() => onJumpToMonth(savedFeedback.month)}
                  className="cursor-pointer underline underline-offset-2 hover:opacity-80"
                >
                  View month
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
            <p className="hidden text-muted-foreground sm:block">
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
                Tab
              </kbd>{" "}
              next ·{" "}
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
                Enter
              </kbd>{" "}
              save &amp; repeat ·{" "}
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
                Esc
              </kbd>{" "}
              clear ·{" "}
              <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
                N
              </kbd>{" "}
              focus · Date &amp; method stay sticky
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
