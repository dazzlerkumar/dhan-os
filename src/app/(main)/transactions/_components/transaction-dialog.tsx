"use client";

import { AlertCircle, ChevronDown, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getTodayIST, isValidCalendarDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { DraftTransaction, TransactionItem } from "@/types/transactions";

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
}

interface TransactionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: TransactionItem | null;
  draft?: DraftTransaction | null;
  defaultLedgerMonth: string;
  categories: CategoryMeta[];
  paymentMethods: PaymentMethodMeta[];
  onSuccess: (updated?: TransactionItem) => void;
  onSaveDraft?: (updated: DraftTransaction) => void;
  onCreateDraft?: (input: {
    date: string;
    ledgerMonth: string;
    description: string;
    amount: string;
    flow: "income" | "expense" | "invest";
    isFixed: boolean;
    categoryId: number | null;
    paymentMethodId: number | null;
    note: string | null;
  }) => void;
}

const FLOW_OPTIONS: Array<{
  value: "expense" | "income" | "invest";
  label: string;
}> = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "invest", label: "Invest" },
];

export default function TransactionDialog({
  isOpen,
  onClose,
  transaction,
  draft = null,
  defaultLedgerMonth,
  categories,
  paymentMethods,
  onSuccess,
  onSaveDraft,
  onCreateDraft,
}: TransactionDialogProps) {
  const isEdit = Boolean(transaction || draft);

  const [date, setDate] = useState(() => getTodayIST());
  const [ledgerMonth, setLedgerMonth] = useState(defaultLedgerMonth);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [flow, setFlow] = useState<"income" | "expense" | "invest">("expense");
  const [isFixed, setIsFixed] = useState(false);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [note, setNote] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const source = draft ?? transaction;
    if (source) {
      setDate(source.date);
      setLedgerMonth(source.ledgerMonth || defaultLedgerMonth);
      setDescription(source.description);
      setAmount(source.amount);
      setFlow(source.flow);
      setIsFixed(source.isFixed);
      setCategoryId(source.categoryId);
      setPaymentMethodId(source.paymentMethodId);
      setNote(source.note || "");
    } else {
      setDate(getTodayIST());
      setLedgerMonth(defaultLedgerMonth);
      setDescription("");
      setAmount("");
      setFlow("expense");
      setIsFixed(false);
      setCategoryId(null);
      setPaymentMethodId(null);
      setNote("");
    }
    setErrorMessage(null);
  }, [isOpen, transaction, draft, defaultLedgerMonth]);

  const handleCategoryChange = (newCatId: number | null) => {
    setCategoryId(newCatId);
    if (!isEdit && newCatId && flow === "expense") {
      const cat = categories.find((c) => c.id === newCatId);
      if (cat?.defaultType) {
        setIsFixed(cat.defaultType === "fixed");
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const numAmount = Number.parseFloat(amount);
    if (Number.isNaN(numAmount) || numAmount <= 0) {
      setErrorMessage("Enter an amount greater than 0.");
      return;
    }

    if (!description.trim()) {
      setErrorMessage("Enter a description.");
      return;
    }

    if (!isValidCalendarDate(date)) {
      setErrorMessage("Enter a valid calendar date.");
      return;
    }

    const targetLedgerMonth = (ledgerMonth || defaultLedgerMonth).trim();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(targetLedgerMonth)) {
      setErrorMessage("Enter a valid budget month (YYYY-MM).");
      return;
    }

    const normalized = {
      date,
      ledgerMonth: targetLedgerMonth,
      description: description.trim(),
      amount: numAmount.toFixed(2),
      flow,
      isFixed: flow === "expense" ? isFixed : false,
      categoryId: categoryId || null,
      paymentMethodId: paymentMethodId || null,
      note: note.trim() || null,
    };

    if (draft && onSaveDraft) {
      onSaveDraft({
        ...draft,
        ...normalized,
        syncStatus: "pending",
        syncError: null,
        updatedAt: new Date().toISOString(),
      });
      onClose();
      return;
    }

    if (!transaction && onCreateDraft) {
      onCreateDraft(normalized);
      onClose();
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = normalized;

      const url = transaction
        ? `/api/transactions/${transaction.id}`
        : "/api/transactions";
      const method = transaction ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.error || "Could not save transaction.");
      }

      const saved = (await res.json().catch(() => undefined)) as
        | TransactionItem
        | undefined;
      onSuccess(saved);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not save transaction.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const fieldClass =
    "h-9 w-full rounded-xl border border-input bg-background px-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit transaction" : "New transaction"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update this entry in your ledger."
              : "Add an expense, income, or investment entry."}
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Flow
            </span>
            <fieldset
              aria-label="Transaction flow"
              className="m-0 grid grid-cols-3 gap-1 rounded-xl border-0 bg-muted p-1"
            >
              {FLOW_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={flow === option.value}
                  onClick={() => setFlow(option.value)}
                  className={cn(
                    "cursor-pointer rounded-lg py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    flow === option.value
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {option.label}
                </button>
              ))}
            </fieldset>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-description"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Description
              </label>
              <input
                id="tx-description"
                type="text"
                required
                placeholder="Swiggy, salary, SIP"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={fieldClass}
              />
            </div>

            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Amount
              </label>
              <div className="relative">
                <span
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground"
                  aria-hidden="true"
                >
                  ₹
                </span>
                <input
                  id="tx-amount"
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={cn(fieldClass, "pl-7 font-medium tabular-nums")}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-date"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Purchase date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={cn(
                  fieldClass,
                  "tabular-nums dark:[color-scheme:dark]",
                )}
              />
            </div>

            <div>
              <label
                htmlFor="tx-ledger-month"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Budget month
              </label>
              <input
                id="tx-ledger-month"
                type="month"
                required
                value={ledgerMonth}
                onChange={(e) => setLedgerMonth(e.target.value)}
                className={cn(
                  fieldClass,
                  "tabular-nums dark:[color-scheme:dark]",
                )}
              />
            </div>
          </div>

          {flow === "expense" && (
            <div>
              <span className="mb-1 block text-xs font-medium text-muted-foreground">
                Expense type
              </span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-0.5">
                <button
                  type="button"
                  onClick={() => setIsFixed(false)}
                  className={cn(
                    "cursor-pointer rounded-lg py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    !isFixed
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Variable
                </button>
                <button
                  type="button"
                  onClick={() => setIsFixed(true)}
                  className={cn(
                    "cursor-pointer rounded-lg py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                    isFixed
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Fixed
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-category"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Category
              </label>
              <div className="relative">
                <select
                  id="tx-category"
                  value={categoryId ?? ""}
                  onChange={(e) =>
                    handleCategoryChange(
                      e.target.value
                        ? Number.parseInt(e.target.value, 10)
                        : null,
                    )
                  }
                  className={cn(
                    fieldClass,
                    "cursor-pointer appearance-none pr-8",
                  )}
                >
                  <option value="">No category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-method"
                className="mb-1 block text-xs font-medium text-muted-foreground"
              >
                Payment method
              </label>
              <div className="relative">
                <select
                  id="tx-method"
                  value={paymentMethodId ?? ""}
                  onChange={(e) =>
                    setPaymentMethodId(
                      e.target.value
                        ? Number.parseInt(e.target.value, 10)
                        : null,
                    )
                  }
                  className={cn(
                    fieldClass,
                    "cursor-pointer appearance-none pr-8",
                  )}
                >
                  <option value="">No method</option>
                  {paymentMethods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.kind.toUpperCase()})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-note"
              className="mb-1 block text-xs font-medium text-muted-foreground"
            >
              Note (optional)
            </label>
            <textarea
              id="tx-note"
              rows={2}
              placeholder="Receipt details or split info"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-input bg-background p-3 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-9 cursor-pointer rounded-xl border border-border/80 bg-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !description.trim() || !amount}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
            >
              {isSubmitting && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>
                {isSubmitting
                  ? "Saving"
                  : isEdit
                    ? "Save changes"
                    : "Save transaction"}
              </span>
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
