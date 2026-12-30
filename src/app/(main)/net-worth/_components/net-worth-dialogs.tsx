"use client";

import { AlertTriangle, Loader2, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
import { getTodayIST } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import {
  ASSET_CLASS_LABELS,
  ASSET_CLASS_ORDER,
  ASSET_CLASS_SHORT_LABELS,
  computeShortMonthLabel,
  detectSensitiveIdentifier,
  getCurrentMonthIST,
  maskAccountLabel,
  subtractDecimalStrings,
  sumDecimalStrings,
} from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type {
  AssetClass,
  HoldingItem,
  LiabilityItem,
  LiabilityKind,
  NetWorthFlowDirection,
  NetWorthFlowItem,
  NetWorthSnapshotItem,
  NetWorthSummary,
  SalaryHistoryItem,
} from "@/types/net-worth";

const MASK = "₹••••••";

const segmentTrackClass =
  "m-0 mt-1 grid gap-1 rounded-xl border border-border/60 bg-muted/60 p-1";

function segmentButtonClass(active: boolean) {
  return cn(
    "min-h-9 cursor-pointer rounded-lg px-2 py-1.5 text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none sm:min-h-8",
    active
      ? "bg-card text-foreground shadow-xs"
      : "text-muted-foreground hover:text-foreground",
  );
}

interface HoldingDialogProps {
  open: boolean;
  onClose: () => void;
  defaultAssetClass: AssetClass;
  editing: HoldingItem | null;
  onSaved: () => void;
}

export function HoldingDialog({
  open,
  onClose,
  defaultAssetClass,
  editing,
  onSaved,
}: HoldingDialogProps) {
  const [assetClass, setAssetClass] = useState<AssetClass>(defaultAssetClass);
  const [institution, setInstitution] = useState("");
  const [instrument, setInstrument] = useState("");
  const [amount, setAmount] = useState("");
  const [monthlySip, setMonthlySip] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setAssetClass(editing.assetClass);
      setInstitution(editing.institution);
      setInstrument(editing.instrument);
      setAmount(editing.amount);
      setMonthlySip(editing.monthlySip ?? "");
    } else {
      setAssetClass(defaultAssetClass);
      setInstitution("");
      setInstrument("");
      setAmount("");
      setMonthlySip("");
    }
    setError(null);
  }, [open, editing, defaultAssetClass]);

  const privacyWarning = detectSensitiveIdentifier(instrument);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const payload = {
        assetClass,
        institution,
        instrument,
        amount,
        monthlySip: monthlySip.trim() === "" ? null : monthlySip,
      };
      const res = await fetch(
        editing
          ? `/api/net-worth/holdings/${editing.id}`
          : "/api/net-worth/holdings",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save holding");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error while saving holding");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !isSaving && onClose()}
    >
      <DialogContent size="md" showClose={!isSaving}>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit holding" : "Add holding"}</DialogTitle>
          <DialogDescription>
            Use nicknames, fund names, or masked suffixes (e.g. ••••4821) so
            screenshots stay private.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <DialogBody>
            <div>
              <span className="block text-xs font-medium text-muted-foreground">
                Asset class
              </span>
              <fieldset
                aria-label="Asset class"
                className={cn(segmentTrackClass, "grid-cols-2 sm:grid-cols-4")}
              >
                {ASSET_CLASS_ORDER.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={assetClass === c}
                    onClick={() => setAssetClass(c)}
                    className={segmentButtonClass(assetClass === c)}
                  >
                    {ASSET_CLASS_SHORT_LABELS[c]}
                  </button>
                ))}
              </fieldset>
            </div>

            <div>
              <label
                htmlFor="nw-holding-institution"
                className="text-xs font-medium text-muted-foreground"
              >
                Institution / broker
              </label>
              <input
                id="nw-holding-institution"
                type="text"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="HDFC, SBI, Zerodha, Coin..."
                className={dialogInputClass}
              />
            </div>

            <div>
              <label
                htmlFor="nw-holding-instrument"
                className="text-xs font-medium text-muted-foreground"
              >
                Masked label / fund / ticker
              </label>
              <input
                id="nw-holding-instrument"
                type="text"
                required
                value={instrument}
                onChange={(e) => setInstrument(e.target.value)}
                placeholder="Savings ••••4821 or Quant ELSS"
                className={dialogInputClass}
              />
              {privacyWarning ? (
                <p className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-amber-500/12 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-400">
                  <ShieldAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>
                    {privacyWarning} Long digit runs will be auto-masked to{" "}
                    <strong className="font-mono">
                      {maskAccountLabel(instrument)}
                    </strong>
                    .
                  </span>
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="nw-holding-amount"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Current value
                </label>
                <CurrencyInput
                  id="nw-holding-amount"
                  min="0"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div>
                <label
                  htmlFor="nw-holding-sip"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Monthly SIP (optional)
                </label>
                <CurrencyInput
                  id="nw-holding-sip"
                  min="0"
                  value={monthlySip}
                  onChange={(e) => setMonthlySip(e.target.value)}
                  placeholder="5000"
                />
              </div>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            ) : null}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              {isSaving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {isSaving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : "Add holding"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface LiabilityDialogProps {
  open: boolean;
  onClose: () => void;
  editing: LiabilityItem | null;
  onSaved: () => void;
}

export function LiabilityDialog({
  open,
  onClose,
  editing,
  onSaved,
}: LiabilityDialogProps) {
  const [kind, setKind] = useState<LiabilityKind>("loan");
  const [institution, setInstitution] = useState("");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setKind(editing.kind);
      setInstitution(editing.institution);
      setLabel(editing.label);
      setAmount(editing.amount);
    } else {
      setKind("loan");
      setInstitution("");
      setLabel("");
      setAmount("");
    }
    setError(null);
  }, [open, editing]);

  const privacyWarning = detectSensitiveIdentifier(label);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const res = await fetch(
        editing
          ? `/api/net-worth/liabilities/${editing.id}`
          : "/api/net-worth/liabilities",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, institution, label, amount }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save liability");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error while saving liability");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !isSaving && onClose()}
    >
      <DialogContent size="md" showClose={!isSaving}>
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit liability" : "Add liability"}
          </DialogTitle>
          <DialogDescription>
            Record outstanding principal (not monthly EMI). Exclude unpaid
            credit card bills.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <DialogBody>
            <div>
              <span className="block text-xs font-medium text-muted-foreground">
                Type
              </span>
              <fieldset
                aria-label="Liability type"
                className={cn(segmentTrackClass, "grid-cols-2")}
              >
                <button
                  type="button"
                  aria-pressed={kind === "loan"}
                  onClick={() => setKind("loan")}
                  className={segmentButtonClass(kind === "loan")}
                >
                  Loan
                </button>
                <button
                  type="button"
                  aria-pressed={kind === "other"}
                  onClick={() => setKind("other")}
                  className={segmentButtonClass(kind === "other")}
                >
                  Other debt
                </button>
              </fieldset>
            </div>

            <div>
              <label
                htmlFor="nw-liability-institution"
                className="text-xs font-medium text-muted-foreground"
              >
                Lender / institution
              </label>
              <input
                id="nw-liability-institution"
                type="text"
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="HDFC, SBI, Family..."
                className={dialogInputClass}
              />
            </div>

            <div>
              <label
                htmlFor="nw-liability-label"
                className="text-xs font-medium text-muted-foreground"
              >
                Label (masked)
              </label>
              <input
                id="nw-liability-label"
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Education Loan ••••1024"
                className={dialogInputClass}
              />
              {privacyWarning ? (
                <p className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-amber-500/12 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-400">
                  <ShieldAlert
                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{privacyWarning}</span>
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="nw-liability-amount"
                className="text-xs font-medium text-muted-foreground"
              >
                Principal outstanding
              </label>
              <CurrencyInput
                id="nw-liability-amount"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            ) : null}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              {isSaving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {isSaving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : "Add liability"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface SnapshotDialogProps {
  open: boolean;
  onClose: () => void;
  mode: "freeze" | "backfill" | "edit";
  editing: NetWorthSnapshotItem | null;
  summary: NetWorthSummary | null;
  hideAmounts?: boolean;
  onSaved: () => void;
}

export function SnapshotDialog({
  open,
  onClose,
  mode,
  editing,
  summary,
  hideAmounts = false,
  onSaved,
}: SnapshotDialogProps) {
  const [month, setMonth] = useState(getCurrentMonthIST());
  const [savingsTotal, setSavingsTotal] = useState("0");
  const [fdRdTotal, setFdRdTotal] = useState("0");
  const [mfTotal, setMfTotal] = useState("0");
  const [stocksTotal, setStocksTotal] = useState("0");
  const [liabilitiesTotal, setLiabilitiesTotal] = useState("0");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (mode === "edit" && editing) {
      setMonth(editing.month.slice(0, 7));
      setSavingsTotal(editing.savingsTotal);
      setFdRdTotal(editing.fdRdTotal);
      setMfTotal(editing.mfTotal);
      setStocksTotal(editing.stocksTotal);
      setLiabilitiesTotal(editing.liabilitiesTotal);
      setRemarks(editing.remarks ?? "");
    } else if (mode === "freeze") {
      setMonth(getCurrentMonthIST());
      setRemarks("");
    } else {
      setMonth(getCurrentMonthIST());
      setSavingsTotal("0");
      setFdRdTotal("0");
      setMfTotal("0");
      setStocksTotal("0");
      setLiabilitiesTotal("0");
      setRemarks("");
    }
  }, [open, mode, editing]);

  const previewSavings =
    mode === "freeze" ? (summary?.savingsTotal ?? "0.00") : savingsTotal;
  const previewFdRd =
    mode === "freeze" ? (summary?.fdRdTotal ?? "0.00") : fdRdTotal;
  const previewMf = mode === "freeze" ? (summary?.mfTotal ?? "0.00") : mfTotal;
  const previewStocks =
    mode === "freeze" ? (summary?.stocksTotal ?? "0.00") : stocksTotal;

  const previewGross =
    mode === "freeze"
      ? (summary?.grossAssets ?? "0.00")
      : sumDecimalStrings([savingsTotal, fdRdTotal, mfTotal, stocksTotal]);
  const previewLiab =
    mode === "freeze"
      ? (summary?.liabilitiesTotal ?? "0.00")
      : sumDecimalStrings([liabilitiesTotal]);
  const previewNetWorth = subtractDecimalStrings(previewGross, previewLiab);
  const editDelta =
    mode === "edit" && editing
      ? subtractDecimalStrings(previewNetWorth, editing.netWorth)
      : null;

  const displayAmount = (val: string) =>
    hideAmounts ? MASK : formatCurrency(val, { showDecimals: false });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      let res: Response;
      if (mode === "edit" && editing) {
        res = await fetch(
          `/api/net-worth/snapshots/${editing.month.slice(0, 7)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              savingsTotal,
              fdRdTotal,
              mfTotal,
              stocksTotal,
              liabilitiesTotal,
              remarks: remarks.trim() || null,
            }),
          },
        );
      } else if (mode === "freeze") {
        res = await fetch("/api/net-worth/snapshots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "freeze",
            month,
            remarks: remarks.trim() || null,
          }),
        });
      } else {
        res = await fetch("/api/net-worth/snapshots", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "backfill",
            month,
            savingsTotal,
            fdRdTotal,
            mfTotal,
            stocksTotal,
            liabilitiesTotal,
            remarks: remarks.trim() || null,
          }),
        });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save snapshot");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error while saving snapshot");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !isSaving && onClose()}
    >
      <DialogContent size="lg" showClose={!isSaving}>
        <DialogHeader>
          <DialogTitle>
            {mode === "freeze"
              ? "Freeze monthly snapshot"
              : mode === "backfill"
                ? "Backfill historical snapshot"
                : `Edit snapshot · ${editing ? computeShortMonthLabel(editing.month) : ""}`}
          </DialogTitle>
          <DialogDescription>
            {mode === "freeze"
              ? "Captures current live balances into an immutable monthly row. Later edits will not alter this snapshot."
              : mode === "backfill"
                ? "Enter historical asset-class totals from your previous sheet."
                : "Corrections are tagged as edited and automatically recalculate adjacent monthly deltas."}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <DialogBody>
            <div className="overflow-hidden rounded-2xl border border-primary/25 bg-primary/6 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                  Snapshot net worth
                </span>
                {editDelta !== null && !hideAmounts ? (
                  <span
                    className={cn(
                      "text-[11px] font-medium tabular-nums",
                      Number(editDelta) > 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : Number(editDelta) < 0
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {Number(editDelta) > 0 ? "+" : ""}
                    {formatCurrency(editDelta, { showDecimals: false })} vs
                    saved
                  </span>
                ) : null}
              </div>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                {displayAmount(previewNetWorth)}
              </p>

              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-border/60 pt-3 text-[11px] tabular-nums sm:grid-cols-3">
                <div className="flex justify-between gap-2 text-muted-foreground">
                  <span>Savings</span>
                  <span className="font-medium text-foreground">
                    {displayAmount(previewSavings)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-muted-foreground">
                  <span>FD / RD</span>
                  <span className="font-medium text-foreground">
                    {displayAmount(previewFdRd)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-muted-foreground">
                  <span>MF</span>
                  <span className="font-medium text-foreground">
                    {displayAmount(previewMf)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-muted-foreground">
                  <span>Stocks</span>
                  <span className="font-medium text-foreground">
                    {displayAmount(previewStocks)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-muted-foreground">
                  <span>Gross</span>
                  <span className="font-medium text-foreground">
                    {displayAmount(previewGross)}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-muted-foreground">
                  <span>Debt</span>
                  <span
                    className={cn(
                      "font-medium",
                      !hideAmounts && Number(previewLiab) > 0
                        ? "text-destructive"
                        : "text-foreground",
                    )}
                  >
                    {hideAmounts
                      ? MASK
                      : Number(previewLiab) > 0
                        ? `-${formatCurrency(previewLiab, { showDecimals: false })}`
                        : "₹0"}
                  </span>
                </div>
              </div>
            </div>

            {mode !== "edit" ? (
              <div>
                <label
                  htmlFor="nw-snapshot-month"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Month
                </label>
                <input
                  id="nw-snapshot-month"
                  type="month"
                  required
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className={dialogDateInputClass}
                />
              </div>
            ) : null}

            {mode === "freeze" && (summary?.staleHoldingsCount ?? 0) > 0 ? (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {summary?.staleHoldingsCount} holding
                  {summary?.staleHoldingsCount === 1 ? " was" : "s were"} not
                  updated in {computeShortMonthLabel(getCurrentMonthIST())}. You
                  can still freeze now, or update stale rows first to avoid
                  transfer-gap skew.
                </span>
              </div>
            ) : null}

            {mode !== "freeze" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="nw-snap-savings"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Savings & cash
                  </label>
                  <CurrencyInput
                    id="nw-snap-savings"
                    min="0"
                    required
                    value={savingsTotal}
                    onChange={(e) => setSavingsTotal(e.target.value)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="nw-snap-fdrd"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    FD / RD
                  </label>
                  <CurrencyInput
                    id="nw-snap-fdrd"
                    min="0"
                    required
                    value={fdRdTotal}
                    onChange={(e) => setFdRdTotal(e.target.value)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="nw-snap-mf"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Mutual funds
                  </label>
                  <CurrencyInput
                    id="nw-snap-mf"
                    min="0"
                    required
                    value={mfTotal}
                    onChange={(e) => setMfTotal(e.target.value)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="nw-snap-stocks"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Stocks
                  </label>
                  <CurrencyInput
                    id="nw-snap-stocks"
                    min="0"
                    required
                    value={stocksTotal}
                    onChange={(e) => setStocksTotal(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label
                    htmlFor="nw-snap-liab"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Liabilities (excl. unpaid CC bills)
                  </label>
                  <CurrencyInput
                    id="nw-snap-liab"
                    min="0"
                    required
                    value={liabilitiesTotal}
                    onChange={(e) => setLiabilitiesTotal(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            <div>
              <label
                htmlFor="nw-snapshot-remarks"
                className="text-xs font-medium text-muted-foreground"
              >
                Remarks (optional)
              </label>
              <textarea
                id="nw-snapshot-remarks"
                rows={2}
                maxLength={400}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Withdrew for laptop purchase; topped up expense partition"
                className={dialogTextareaClass}
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            ) : null}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              {isSaving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {isSaving
                  ? "Saving..."
                  : mode === "freeze"
                    ? "Freeze snapshot"
                    : mode === "backfill"
                      ? "Save backfill"
                      : "Save correction"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface FlowDialogProps {
  open: boolean;
  onClose: () => void;
  defaultDirection: NetWorthFlowDirection;
  holdings: HoldingItem[];
  editing: NetWorthFlowItem | null;
  onSaved: () => void;
}

export function FlowDialog({
  open,
  onClose,
  defaultDirection,
  holdings,
  editing,
  onSaved,
}: FlowDialogProps) {
  const [direction, setDirection] =
    useState<NetWorthFlowDirection>(defaultDirection);
  const [date, setDate] = useState(getTodayIST());
  const [amount, setAmount] = useState("");
  const [purpose, setPurpose] = useState("");
  const [sourceChoice, setSourceChoice] = useState<string>("custom");
  const [customSourceLabel, setCustomSourceLabel] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const editingId = editing?.id ?? null;
  const editingRef = useRef(editing);
  editingRef.current = editing;
  const defaultSourceRef = useRef(
    holdings[0] ? String(holdings[0].id) : "custom",
  );
  defaultSourceRef.current = holdings[0] ? String(holdings[0].id) : "custom";

  useEffect(() => {
    if (!open) return;
    setError(null);
    const currentEditing = editingRef.current;
    if (editingId !== null && currentEditing) {
      setDirection(currentEditing.direction);
      setDate(currentEditing.date);
      setAmount(currentEditing.amount);
      setPurpose(currentEditing.purpose);
      if (currentEditing.holdingId) {
        setSourceChoice(String(currentEditing.holdingId));
        setCustomSourceLabel("");
      } else {
        setSourceChoice("custom");
        setCustomSourceLabel(currentEditing.sourceLabel);
      }
      setNote(currentEditing.note ?? "");
    } else {
      setDirection(defaultDirection);
      setDate(getTodayIST());
      setAmount("");
      setPurpose("");
      setSourceChoice(defaultSourceRef.current);
      setCustomSourceLabel("");
      setNote("");
    }
  }, [open, editingId, defaultDirection]);

  const privacyWarning =
    sourceChoice === "custom"
      ? detectSensitiveIdentifier(customSourceLabel)
      : null;
  const isAddition = direction === "addition";

  const selectedSourceLabel =
    sourceChoice === "custom"
      ? "Custom / External source"
      : (() => {
          const found = holdings.find((h) => String(h.id) === sourceChoice);
          return found
            ? `${found.institution} · ${maskAccountLabel(found.instrument)} (${ASSET_CLASS_LABELS[found.assetClass]})`
            : "Custom / External source";
        })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const payload =
        sourceChoice === "custom"
          ? {
              date,
              direction,
              amount,
              purpose,
              holdingId: null,
              sourceLabel: customSourceLabel,
              note: note.trim() || null,
            }
          : {
              date,
              direction,
              amount,
              purpose,
              holdingId: Number(sourceChoice),
              note: note.trim() || null,
            };

      const res = await fetch(
        editing ? `/api/net-worth/flows/${editing.id}` : "/api/net-worth/flows",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save entry");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error while saving entry");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !isSaving && onClose()}
    >
      <DialogContent size="md" showClose={!isSaving}>
        <DialogHeader>
          <DialogTitle>
            {editing
              ? `Edit ${isAddition ? "addition" : "withdrawal"}`
              : isAddition
                ? "Log extra addition"
                : "Log withdrawal"}
          </DialogTitle>
          <DialogDescription>
            {isAddition
              ? "Record leftover expense-partition savings, bonus, or external income. Fixed SIPs and salary leftover are already counted automatically."
              : "Records why money left savings or investments. Does not auto-deduct holding balances — update balances separately once settled."}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <DialogBody>
            <div>
              <span className="block text-xs font-medium text-muted-foreground">
                Direction
              </span>
              <fieldset
                aria-label="Flow direction"
                className={cn(segmentTrackClass, "grid-cols-2")}
              >
                <button
                  type="button"
                  aria-pressed={isAddition}
                  onClick={() => setDirection("addition")}
                  className={segmentButtonClass(isAddition)}
                >
                  Addition (+)
                </button>
                <button
                  type="button"
                  aria-pressed={!isAddition}
                  onClick={() => setDirection("withdrawal")}
                  className={segmentButtonClass(!isAddition)}
                >
                  Withdrawal (−)
                </button>
              </fieldset>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="nw-flow-amount"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Amount
                </label>
                <CurrencyInput
                  id="nw-flow-amount"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div>
                <label
                  htmlFor="nw-flow-date"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Date
                </label>
                <input
                  id="nw-flow-date"
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className={dialogDateInputClass}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="nw-flow-purpose"
                className="text-xs font-medium text-muted-foreground"
              >
                What for
              </label>
              <input
                id="nw-flow-purpose"
                type="text"
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder={
                  isAddition
                    ? "Saved from expense partition, bonus, freelance..."
                    : "Bought laptop, expense partition top-up..."
                }
                className={dialogInputClass}
              />
            </div>

            <div>
              <label
                htmlFor="nw-flow-source"
                className="text-xs font-medium text-muted-foreground"
              >
                {isAddition ? "Added into / source" : "Source withdrawn"}
              </label>
              <Select
                value={sourceChoice}
                onValueChange={(val) => {
                  if (val) setSourceChoice(val);
                }}
              >
                <SelectTrigger
                  id="nw-flow-source"
                  className={dialogSelectTriggerClass}
                >
                  <SelectValue>{() => selectedSourceLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {holdings.map((h) => (
                    <SelectItem key={h.id} value={String(h.id)}>
                      {h.institution} · {maskAccountLabel(h.instrument)} (
                      {ASSET_CLASS_LABELS[h.assetClass]})
                    </SelectItem>
                  ))}
                  <SelectItem value="custom">
                    Custom / External source
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {sourceChoice === "custom" ? (
              <div>
                <label
                  htmlFor="nw-flow-custom-source"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Custom label (masked)
                </label>
                <input
                  id="nw-flow-custom-source"
                  type="text"
                  required
                  value={customSourceLabel}
                  onChange={(e) => setCustomSourceLabel(e.target.value)}
                  placeholder="Expense leftover, External, Savings ••••1234"
                  className={dialogInputClass}
                />
                {privacyWarning ? (
                  <p className="mt-1.5 flex items-start gap-1.5 rounded-xl bg-amber-500/12 px-2.5 py-2 text-[11px] text-amber-700 dark:text-amber-400">
                    <ShieldAlert
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{privacyWarning}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            <div>
              <label
                htmlFor="nw-flow-note"
                className="text-xs font-medium text-muted-foreground"
              >
                Note (optional)
              </label>
              <textarea
                id="nw-flow-note"
                rows={2}
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional context..."
                className={dialogTextareaClass}
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            ) : null}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              {isSaving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {isSaving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : isAddition
                      ? "Log addition"
                      : "Log withdrawal"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface SalaryHistoryDialogProps {
  open: boolean;
  onClose: () => void;
  editing: SalaryHistoryItem | null;
  onSaved: () => void;
}

export function SalaryHistoryDialog({
  open,
  onClose,
  editing,
  onSaved,
}: SalaryHistoryDialogProps) {
  const [effectiveFrom, setEffectiveFrom] = useState(getCurrentMonthIST());
  const [monthlySalary, setMonthlySalary] = useState("");
  const [label, setLabel] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editing) {
      setEffectiveFrom(editing.effectiveFrom.slice(0, 7));
      setMonthlySalary(editing.monthlySalary);
      setLabel(editing.label ?? "");
      setNote(editing.note ?? "");
    } else {
      setEffectiveFrom(getCurrentMonthIST());
      setMonthlySalary("");
      setLabel("");
      setNote("");
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const res = await fetch(
        editing
          ? `/api/net-worth/salary-history/${editing.id}`
          : "/api/net-worth/salary-history",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            effectiveFrom,
            monthlySalary,
            label: label.trim() || null,
            note: note.trim() || null,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not save salary entry");
        return;
      }
      onSaved();
      onClose();
    } catch {
      setError("Network error while saving salary entry");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && !isSaving && onClose()}
    >
      <DialogContent size="md" showClose={!isSaving}>
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit salary entry" : "Add salary entry"}
          </DialogTitle>
          <DialogDescription>
            The latest entry by effective month automatically drives Settings →
            Salary Partitions.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col gap-4"
        >
          <DialogBody>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="nw-sal-month"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Effective from
                </label>
                <input
                  id="nw-sal-month"
                  type="month"
                  required
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className={dialogDateInputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="nw-sal-amount"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Monthly take-home
                </label>
                <CurrencyInput
                  id="nw-sal-amount"
                  min="0.01"
                  required
                  value={monthlySalary}
                  onChange={(e) => setMonthlySalary(e.target.value)}
                  placeholder="100000"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="nw-sal-label"
                className="text-xs font-medium text-muted-foreground"
              >
                Label (optional)
              </label>
              <input
                id="nw-sal-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Appraisal 2026, Job switch, Joining..."
                className={dialogInputClass}
              />
            </div>

            <div>
              <label
                htmlFor="nw-sal-note"
                className="text-xs font-medium text-muted-foreground"
              >
                Note (optional)
              </label>
              <textarea
                id="nw-sal-note"
                rows={2}
                maxLength={400}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional context..."
                className={dialogTextareaClass}
              />
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {error}
              </p>
            ) : null}
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSaving}
              className="min-h-10 sm:min-h-9"
            >
              {isSaving ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : null}
              <span>
                {isSaving
                  ? "Saving..."
                  : editing
                    ? "Save changes"
                    : "Add salary"}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
