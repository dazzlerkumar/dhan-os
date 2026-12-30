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
  dialogSelectTriggerClass,
} from "@/components/ui/dialog-fields";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getCurrentMonth } from "@/lib/formatters";
import type { CardListItem, CardStatementSummary } from "@/types/cards";

interface StatementDialogProps {
  isOpen: boolean;
  onClose: () => void;
  cards: CardListItem[];
  initialCard: CardListItem | null;
  editingStatement: CardStatementSummary | null;
  onSuccess: () => void;
}

export default function StatementDialog({
  isOpen,
  onClose,
  cards,
  initialCard,
  editingStatement,
  onSuccess,
}: StatementDialogProps) {
  const isEdit = Boolean(editingStatement);

  const [selectedCardId, setSelectedCardId] = useState<number>(
    initialCard?.id || (cards[0]?.id ?? 0),
  );
  const [cycleMonth, setCycleMonth] = useState<string>(getCurrentMonth());
  const [generatedAmount, setGeneratedAmount] = useState<string>("");
  const [paidDate, setPaidDate] = useState<string>("");
  const [rewards, setRewards] = useState<string>("0");
  const [customSpend, setCustomSpend] = useState<string>("");
  const [overrideSpend, setOverrideSpend] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingStatement) {
      if (initialCard) setSelectedCardId(initialCard.id);
      setCycleMonth(editingStatement.cycleMonth.slice(0, 7));
      setGeneratedAmount(editingStatement.generatedAmount || "");
      setPaidDate(editingStatement.paidDate || "");
      setRewards(editingStatement.rewards || "0");
      setCustomSpend(editingStatement.spend || "");
      setOverrideSpend(Boolean(editingStatement.spend));
    } else {
      if (initialCard) {
        setSelectedCardId(initialCard.id);
      } else if (cards[0]) {
        setSelectedCardId(cards[0].id);
      }
      setCycleMonth(getCurrentMonth());
      setGeneratedAmount("");
      setPaidDate("");
      setRewards("0");
      setCustomSpend("");
      setOverrideSpend(false);
    }
    setErrorMessage(null);
  }, [isOpen, editingStatement, initialCard, cards]);

  const selectedCardLabel = (() => {
    const found = cards.find((c) => c.id === selectedCardId);
    return found ? `${found.name} (${found.issuer || "Card"})` : "Select card";
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const numGenerated = Number.parseFloat(generatedAmount);
    if (Number.isNaN(numGenerated) || numGenerated < 0) {
      setErrorMessage("Generated amount must be a valid positive number or 0.");
      return;
    }

    const numRewards = Number.parseFloat(rewards || "0");
    if (Number.isNaN(numRewards) || numRewards < 0) {
      setErrorMessage("Rewards must be 0 or a positive number.");
      return;
    }

    if (!selectedCardId) {
      setErrorMessage("Please select a credit card.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isEdit && editingStatement) {
        const payload: {
          generatedAmount: string;
          paidDate: string | null;
          rewards: string;
          spend?: string;
        } = {
          generatedAmount: numGenerated.toFixed(2),
          paidDate: paidDate.trim() ? paidDate.trim() : null,
          rewards: numRewards.toFixed(2),
        };

        if (overrideSpend && customSpend.trim()) {
          const numSpend = Number.parseFloat(customSpend);
          if (!Number.isNaN(numSpend) && numSpend >= 0) {
            payload.spend = numSpend.toFixed(2);
          }
        }

        const res = await fetch(
          `/api/cards/${selectedCardId}/statements/${editingStatement.cycleMonth}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          },
        );

        if (!res.ok) {
          const json = await res.json().catch(() => null);
          throw new Error(json?.error || "Failed to update statement.");
        }
      } else {
        const payload: {
          cycleMonth: string;
          generatedAmount: string;
          paidDate: string | null;
          rewards: string;
          spend?: string;
        } = {
          cycleMonth: `${cycleMonth}-01`,
          generatedAmount: numGenerated.toFixed(2),
          paidDate: paidDate.trim() ? paidDate.trim() : null,
          rewards: numRewards.toFixed(2),
        };

        if (overrideSpend && customSpend.trim()) {
          const numSpend = Number.parseFloat(customSpend);
          if (!Number.isNaN(numSpend) && numSpend >= 0) {
            payload.spend = numSpend.toFixed(2);
          }
        }

        const res = await fetch(`/api/cards/${selectedCardId}/statements`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const json = await res.json().catch(() => null);
          throw new Error(json?.error || "Failed to create statement.");
        }
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save statement.",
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
      <DialogContent size="md" showClose={!isSubmitting}>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? "Edit statement" : "Log credit card statement"}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update statement details, settlement date, or rewards."
              : "Record the billed statement amount and rewards for a billing cycle."}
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
              <label
                htmlFor="stmt-card"
                className="block text-xs font-medium text-muted-foreground"
              >
                Credit card <span className="text-destructive">*</span>
              </label>
              <Select
                disabled={isEdit}
                value={String(selectedCardId)}
                onValueChange={(val) => {
                  if (val) setSelectedCardId(Number.parseInt(val, 10));
                }}
              >
                <SelectTrigger
                  id="stmt-card"
                  className={dialogSelectTriggerClass}
                >
                  <SelectValue>{() => selectedCardLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {cards.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>
                      {c.name} ({c.issuer || "Card"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="stmt-month"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Statement month <span className="text-destructive">*</span>
                </label>
                <input
                  id="stmt-month"
                  type="month"
                  disabled={isEdit}
                  required
                  value={cycleMonth}
                  onChange={(e) => setCycleMonth(e.target.value)}
                  className={dialogDateInputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="stmt-amount"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Billed amount <span className="text-destructive">*</span>
                </label>
                <CurrencyInput
                  id="stmt-amount"
                  min="0"
                  required
                  placeholder="0.00"
                  value={generatedAmount}
                  onChange={(e) => setGeneratedAmount(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="stmt-paid-date"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Paid date (optional)
                </label>
                <input
                  id="stmt-paid-date"
                  type="date"
                  value={paidDate}
                  onChange={(e) => setPaidDate(e.target.value)}
                  className={dialogDateInputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="stmt-rewards"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Rewards / cashback
                </label>
                <CurrencyInput
                  id="stmt-rewards"
                  min="0"
                  placeholder="0.00"
                  value={rewards}
                  onChange={(e) => setRewards(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-border/70 bg-muted/35 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="override-spend-toggle"
                  className="cursor-pointer text-xs font-medium text-foreground"
                >
                  Override cycle spend manually
                </label>
                <input
                  id="override-spend-toggle"
                  type="checkbox"
                  checked={overrideSpend}
                  onChange={(e) => setOverrideSpend(e.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
              {overrideSpend ? (
                <div>
                  <label htmlFor="stmt-override-spend" className="sr-only">
                    Custom cycle spend amount
                  </label>
                  <CurrencyInput
                    id="stmt-override-spend"
                    min="0"
                    placeholder="Custom spend amount"
                    value={customSpend}
                    onChange={(e) => setCustomSpend(e.target.value)}
                  />
                </div>
              ) : (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Cycle spend is automatically calculated from transactions in
                  this billing cycle window and frozen at creation.
                </p>
              )}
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
              disabled={isSubmitting || !generatedAmount}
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
                    ? "Update statement"
                    : "Save statement"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
