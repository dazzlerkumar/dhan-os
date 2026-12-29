"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMonthDisplay } from "@/lib/formatters";

interface LeaveGuardDialogProps {
  isOpen: boolean;
  month: string;
  targetActionLabel: string;
  unsyncedCount: number;
  isSyncing: boolean;
  errorMessage: string | null;
  onStay: () => void;
  onDiscard: () => void;
  onSyncAndProceed: () => void;
}

export default function LeaveGuardDialog({
  isOpen,
  month,
  targetActionLabel,
  unsyncedCount,
  isSyncing,
  errorMessage,
  onStay,
  onDiscard,
  onSyncAndProceed,
}: LeaveGuardDialogProps) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSyncing) {
          onStay();
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Unsynced transactions</DialogTitle>
          <DialogDescription>
            {unsyncedCount} draft{unsyncedCount === 1 ? "" : "s"} for{" "}
            {formatMonthDisplay(month)} are not saved to the database yet. Sync
            before leaving or discard them.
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

        <DialogFooter className="gap-2 sm:justify-between">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onDiscard}
            className="h-9 cursor-pointer rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 motion-reduce:transition-none"
          >
            Discard drafts
          </button>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              disabled={isSyncing}
              onClick={onStay}
              className="h-9 cursor-pointer rounded-xl border border-border/80 bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 motion-reduce:transition-none"
            >
              Stay
            </button>
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncAndProceed}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 motion-reduce:transition-none"
            >
              {isSyncing && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>
                {isSyncing ? "Syncing" : `Sync and ${targetActionLabel}`}
              </span>
            </button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
