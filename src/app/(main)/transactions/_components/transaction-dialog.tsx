"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CurrencyInput,
  dialogDateInputClass,
  dialogInputClass,
  dialogSelectTriggerClass,
  dialogTextareaClass,
} from "@/components/ui/dialog-fields";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

const NO_CATEGORY = "__none_cat__";
const NO_METHOD = "__none_method__";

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

  const selectedCategoryLabel = (() => {
    if (!categoryId) return "No category";
    return categories.find((c) => c.id === categoryId)?.name ?? "No category";
  })();

  const selectedMethodLabel = (() => {
    if (!paymentMethodId) return "No method";
    const method = paymentMethods.find((m) => m.id === paymentMethodId);
    return method
      ? `${method.name} (${method.kind.toUpperCase()})`
      : "No method";
  })();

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
      const url = transaction
        ? `/api/transactions/${transaction.id}`
        : "/api/transactions";
      const method = transaction ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(normalized),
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

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !open && !isSubmitting && onClose()}
    >
      <DialogContent size="lg" showClose={!isSubmitting}>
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

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <DialogBody>
            {errorMessage ? (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
              >
                <AlertCircle
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{errorMessage}</span>
              </div>
            ) : null}

            <div>
              <span className="block text-xs font-medium text-muted-foreground">
                Flow
              </span>
              <fieldset
                aria-label="Transaction flow"
                className="m-0 mt-1 grid grid-cols-3 gap-1 rounded-xl border border-border/60 bg-muted/60 p-1"
              >
                {FLOW_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={flow === option.value}
                    onClick={() => setFlow(option.value)}
                    className={cn(
                      "min-h-9 cursor-pointer rounded-lg py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-8",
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
                  className="block text-xs font-medium text-muted-foreground"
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
                  className={dialogInputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="tx-amount"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Amount
                </label>
                <CurrencyInput
                  id="tx-amount"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tx-date"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Purchase date
                </label>
                <input
                  id="tx-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={dialogDateInputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="tx-ledger-month"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Budget month
                </label>
                <input
                  id="tx-ledger-month"
                  type="month"
                  required
                  value={ledgerMonth}
                  onChange={(e) => setLedgerMonth(e.target.value)}
                  className={dialogDateInputClass}
                />
              </div>
            </div>

            {flow === "expense" ? (
              <div>
                <span className="block text-xs font-medium text-muted-foreground">
                  Expense type
                </span>
                <fieldset
                  aria-label="Expense type"
                  className="m-0 mt-1 grid grid-cols-2 gap-1 rounded-xl border border-border/60 bg-muted/60 p-1"
                >
                  <button
                    type="button"
                    aria-pressed={!isFixed}
                    onClick={() => setIsFixed(false)}
                    className={cn(
                      "min-h-9 cursor-pointer rounded-lg py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-8",
                      !isFixed
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Variable
                  </button>
                  <button
                    type="button"
                    aria-pressed={isFixed}
                    onClick={() => setIsFixed(true)}
                    className={cn(
                      "min-h-9 cursor-pointer rounded-lg py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-8",
                      isFixed
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Fixed
                  </button>
                </fieldset>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tx-category"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Category
                </label>
                <Select
                  value={categoryId ? String(categoryId) : NO_CATEGORY}
                  onValueChange={(val) => {
                    if (!val || val === NO_CATEGORY) {
                      handleCategoryChange(null);
                    } else {
                      handleCategoryChange(Number.parseInt(val, 10));
                    }
                  }}
                >
                  <SelectTrigger
                    id="tx-category"
                    className={dialogSelectTriggerClass}
                  >
                    <SelectValue>{() => selectedCategoryLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_CATEGORY}>No category</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label
                  htmlFor="tx-method"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Payment method
                </label>
                <Select
                  value={paymentMethodId ? String(paymentMethodId) : NO_METHOD}
                  onValueChange={(val) => {
                    if (!val || val === NO_METHOD) {
                      setPaymentMethodId(null);
                    } else {
                      setPaymentMethodId(Number.parseInt(val, 10));
                    }
                  }}
                >
                  <SelectTrigger
                    id="tx-method"
                    className={dialogSelectTriggerClass}
                  >
                    <SelectValue>{() => selectedMethodLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_METHOD}>No method</SelectItem>
                    {paymentMethods.map((m) => (
                      <SelectItem key={m.id} value={String(m.id)}>
                        {m.name} ({m.kind.toUpperCase()})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-note"
                className="block text-xs font-medium text-muted-foreground"
              >
                Note (optional)
              </label>
              <textarea
                id="tx-note"
                rows={2}
                placeholder="Receipt details or split info"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={dialogTextareaClass}
              />
            </div>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-10 sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !description.trim() || !amount}
              className="min-h-10 sm:min-h-9"
            >
              {isSubmitting ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {isSubmitting
                  ? "Saving..."
                  : isEdit
                    ? "Save changes"
                    : "Save transaction"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
