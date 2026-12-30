"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
      <DialogContent size="md" showClose={!isSyncing}>
        <DialogHeader>
          <DialogTitle>Unsynced transactions</DialogTitle>
          <DialogDescription>
            {unsyncedCount} draft{unsyncedCount === 1 ? "" : "s"} for{" "}
            {formatMonthDisplay(month)} are not saved to the database yet. Sync
            before leaving or discard them.
          </DialogDescription>
        </DialogHeader>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs font-medium text-destructive"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="destructive"
            disabled={isSyncing}
            onClick={onDiscard}
            className="min-h-10 sm:min-h-9"
          >
            Discard drafts
          </Button>

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={isSyncing}
              onClick={onStay}
              className="min-h-10 sm:min-h-9"
            >
              Stay
            </Button>
            <Button
              type="button"
              disabled={isSyncing}
              onClick={onSyncAndProceed}
              className="min-h-10 sm:min-h-9"
            >
              {isSyncing ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {isSyncing ? "Syncing..." : `Sync and ${targetActionLabel}`}
              </span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
