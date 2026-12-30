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
import { dialogInputClass } from "@/components/ui/dialog-fields";
import type { CardListItem } from "@/types/cards";

interface ConfigureCardDialogProps {
  isOpen: boolean;
  onClose: () => void;
  card: CardListItem | null;
  onSuccess: () => void;
}

export default function ConfigureCardDialog({
  isOpen,
  onClose,
  card,
  onSuccess,
}: ConfigureCardDialogProps) {
  const [statementDay, setStatementDay] = useState<string>("");
  const [dueDay, setDueDay] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (card) {
      setStatementDay(
        card.statementDay !== null ? String(card.statementDay) : "",
      );
      setDueDay(card.dueDay !== null ? String(card.dueDay) : "");
    } else {
      setStatementDay("");
      setDueDay("");
    }
    setErrorMessage(null);
  }, [isOpen, card]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!card) return;
    setErrorMessage(null);

    const sDay = statementDay ? Number.parseInt(statementDay, 10) : null;
    const dDay = dueDay ? Number.parseInt(dueDay, 10) : null;

    if (sDay !== null && (sDay < 1 || sDay > 31)) {
      setErrorMessage("Statement day must be between 1 and 31.");
      return;
    }

    if (dDay !== null && (dDay < 1 || dDay > 31)) {
      setErrorMessage("Due day must be between 1 and 31.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/payment-methods/${card.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          statementDay: sDay,
          dueDay: dDay,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(
          json?.error || "Failed to update card cycle configuration.",
        );
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to update card cycle configuration.",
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
      <DialogContent size="sm" showClose={!isSubmitting}>
        <DialogHeader>
          <DialogTitle>Configure billing cycle</DialogTitle>
          <DialogDescription>
            Set statement generation day and payment due day for {card?.name}.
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cfg-stmt-day"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Statement day
                </label>
                <input
                  id="cfg-stmt-day"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="31"
                  placeholder="e.g. 1"
                  value={statementDay}
                  onChange={(e) => setStatementDay(e.target.value)}
                  className={`${dialogInputClass} tabular-nums`}
                />
                <span className="mt-1 block text-[11px] text-muted-foreground">
                  1st – 31st
                </span>
              </div>

              <div>
                <label
                  htmlFor="cfg-due-day"
                  className="block text-xs font-medium text-muted-foreground"
                >
                  Payment due day
                </label>
                <input
                  id="cfg-due-day"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="31"
                  placeholder="e.g. 21"
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  className={`${dialogInputClass} tabular-nums`}
                />
                <span className="mt-1 block text-[11px] text-muted-foreground">
                  1st – 31st
                </span>
              </div>
            </div>

            <p className="rounded-xl border border-border/60 bg-muted/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
              Both statement day and due day are required for automatic billing
              cycle window and live spend computation.
            </p>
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
              disabled={isSubmitting}
              className="min-h-10 sm:min-h-9"
            >
              {isSubmitting ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>{isSubmitting ? "Saving..." : "Save configuration"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
