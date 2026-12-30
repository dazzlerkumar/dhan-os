"use client";

import { AlertTriangle, ShieldAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  computeShortMonthLabel,
  detectSensitiveIdentifier,
  getCurrentMonthIST,
  maskAccountLabel,
  subtractDecimalStrings,
  sumDecimalStrings,
} from "@/lib/net-worth";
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

const inputClass =
  "mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 min-h-11 sm:min-h-10";

const selectTriggerClass =
  "mt-1 h-11 min-h-11 rounded-lg bg-background focus-visible:ring-3 focus-visible:ring-ring/40 sm:h-10 sm:min-h-10";

const MASK = "₹••••••";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Delete",
  isBusy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isBusy && onCancel()}>
      <DialogContent className="sm:max-w-sm" showClose={!isBusy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={isBusy}
          >
            {isBusy ? "Deleting..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Holding" : "Add Holding"}</DialogTitle>
          <DialogDescription>
            Use nicknames, fund names, or masked suffixes (e.g. ••••4821) so
            screenshots stay private.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="nw-holding-class"
              className="text-xs font-medium text-foreground"
            >
              Asset Class
            </label>
            <Select
              value={assetClass}
              onValueChange={(val) => {
                if (val) setAssetClass(val as AssetClass);
              }}
            >
              <SelectTrigger
                id="nw-holding-class"
                className={selectTriggerClass}
              >
                <SelectValue>
                  {() => ASSET_CLASS_LABELS[assetClass]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {ASSET_CLASS_ORDER.map((c) => (
                  <SelectItem key={c} value={c}>
                    {ASSET_CLASS_LABELS[c]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label
              htmlFor="nw-holding-institution"
              className="text-xs font-medium text-foreground"
            >
              Institution / Broker
            </label>
            <input
              id="nw-holding-institution"
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="HDFC, SBI, Zerodha, Coin..."
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="nw-holding-instrument"
              className="text-xs font-medium text-foreground"
            >
              Masked Label / Fund / Ticker
            </label>
            <input
              id="nw-holding-instrument"
              type="text"
              required
              value={instrument}
              onChange={(e) => setInstrument(e.target.value)}
              placeholder="Savings ••••4821 or Quant ELSS"
              className={inputClass}
            />
            {privacyWarning ? (
              <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-400">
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
                className="text-xs font-medium text-foreground"
              >
                Current Value (₹)
              </label>
              <input
                id="nw-holding-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="nw-holding-sip"
                className="text-xs font-medium text-foreground"
              >
                Monthly SIP (₹, optional)
              </label>
              <input
                id="nw-holding-sip"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={monthlySip}
                onChange={(e) => setMonthlySip(e.target.value)}
                placeholder="5000"
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Add Holding"}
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

const LIABILITY_LABELS: Record<LiabilityKind, string> = {
  loan: "Loan",
  other: "Other Debt",
};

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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Liability" : "Add Liability"}
          </DialogTitle>
          <DialogDescription>
            Record outstanding principal (not monthly EMI). Exclude unpaid
            credit card bills.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="nw-liability-kind"
              className="text-xs font-medium text-foreground"
            >
              Type
            </label>
            <Select
              value={kind}
              onValueChange={(val) => {
                if (val) setKind(val as LiabilityKind);
              }}
            >
              <SelectTrigger
                id="nw-liability-kind"
                className={selectTriggerClass}
              >
                <SelectValue>{() => LIABILITY_LABELS[kind]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="loan">Loan</SelectItem>
                <SelectItem value="other">Other Debt</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label
              htmlFor="nw-liability-institution"
              className="text-xs font-medium text-foreground"
            >
              Lender / Institution
            </label>
            <input
              id="nw-liability-institution"
              type="text"
              required
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="HDFC, SBI, Family..."
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="nw-liability-label"
              className="text-xs font-medium text-foreground"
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
              className={inputClass}
            />
            {privacyWarning ? (
              <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-400">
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
              className="text-xs font-medium text-foreground"
            >
              Principal Outstanding (₹)
            </label>
            <input
              id="nw-liability-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={`${inputClass} tabular-nums`}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Add Liability"}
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

  const displayAmount = (val: string, prefix = "") =>
    hideAmounts
      ? MASK
      : `${prefix}${formatCurrency(val, { showDecimals: false })}`;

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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "freeze"
              ? "Freeze Monthly Snapshot"
              : mode === "backfill"
                ? "Backfill Historical Snapshot"
                : `Edit Snapshot — ${editing ? computeShortMonthLabel(editing.month) : ""}`}
          </DialogTitle>
          <DialogDescription>
            {mode === "freeze"
              ? "Captures current live holdings and liabilities into a frozen row. Later balance edits will not alter this month."
              : mode === "backfill"
                ? "Enter historical asset-class totals directly from your sheet."
                : "Correcting a past snapshot is recorded explicitly as manual_edit and recalculates adjacent diffs."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode !== "edit" ? (
            <div>
              <label
                htmlFor="nw-snapshot-month"
                className="text-xs font-medium text-foreground"
              >
                Month
              </label>
              <input
                id="nw-snapshot-month"
                type="month"
                required
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className={`${inputClass} tabular-nums`}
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
                  className="text-xs font-medium text-foreground"
                >
                  Savings & Cash (₹)
                </label>
                <input
                  id="nw-snap-savings"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  value={savingsTotal}
                  onChange={(e) => setSavingsTotal(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label
                  htmlFor="nw-snap-fdrd"
                  className="text-xs font-medium text-foreground"
                >
                  FD / RD (₹)
                </label>
                <input
                  id="nw-snap-fdrd"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  value={fdRdTotal}
                  onChange={(e) => setFdRdTotal(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label
                  htmlFor="nw-snap-mf"
                  className="text-xs font-medium text-foreground"
                >
                  Mutual Funds (₹)
                </label>
                <input
                  id="nw-snap-mf"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  value={mfTotal}
                  onChange={(e) => setMfTotal(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label
                  htmlFor="nw-snap-stocks"
                  className="text-xs font-medium text-foreground"
                >
                  Stocks (₹)
                </label>
                <input
                  id="nw-snap-stocks"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  value={stocksTotal}
                  onChange={(e) => setStocksTotal(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="nw-snap-liab"
                  className="text-xs font-medium text-foreground"
                >
                  Liabilities (₹, excl. unpaid CC bills)
                </label>
                <input
                  id="nw-snap-liab"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  required
                  value={liabilitiesTotal}
                  onChange={(e) => setLiabilitiesTotal(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Gross Assets</span>
              <span className="font-medium text-foreground tabular-nums">
                {displayAmount(previewGross)}
              </span>
            </div>
            <div className="mt-1.5 flex justify-between text-muted-foreground">
              <span>Liabilities</span>
              <span className="font-medium text-foreground tabular-nums">
                {hideAmounts
                  ? MASK
                  : `-${formatCurrency(previewLiab, { showDecimals: false })}`}
              </span>
            </div>
            <div className="mt-2.5 flex justify-between border-t border-border/70 pt-2.5 text-sm font-semibold text-foreground">
              <span>Snapshot Net Worth</span>
              <span className="tabular-nums">
                {displayAmount(previewNetWorth)}
              </span>
            </div>
            {editDelta !== null ? (
              <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                <span>
                  Change vs previous ({displayAmount(editing?.netWorth ?? "0")})
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {hideAmounts
                    ? MASK
                    : `${Number(editDelta) > 0 ? "+" : ""}${formatCurrency(editDelta, { showDecimals: false })}`}
                </span>
              </div>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="nw-snapshot-remarks"
              className="text-xs font-medium text-foreground"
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
              className={`${inputClass} min-h-20 resize-none`}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : mode === "freeze"
                  ? "Freeze Snapshot"
                  : mode === "backfill"
                    ? "Save Backfill"
                    : "Save Correction"}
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

const FLOW_DIRECTION_LABELS: Record<NetWorthFlowDirection, string> = {
  addition: "Extra Addition (+)",
  withdrawal: "Withdrawal (−)",
};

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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing
              ? `Edit ${isAddition ? "Addition" : "Withdrawal"}`
              : isAddition
                ? "Log Extra Addition"
                : "Log Withdrawal"}
          </DialogTitle>
          <DialogDescription>
            {isAddition
              ? "Record leftover expense-partition savings, bonus, or external income. Fixed SIPs and salary leftover are already counted automatically."
              : "Records why money left savings or investments. Does not auto-deduct holding balances — update balances separately once settled."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="nw-flow-direction"
                className="text-xs font-medium text-foreground"
              >
                Type
              </label>
              <Select
                value={direction}
                onValueChange={(val) => {
                  if (val) setDirection(val as NetWorthFlowDirection);
                }}
              >
                <SelectTrigger
                  id="nw-flow-direction"
                  className={selectTriggerClass}
                >
                  <SelectValue>
                    {() => FLOW_DIRECTION_LABELS[direction]}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="addition">Extra Addition (+)</SelectItem>
                  <SelectItem value="withdrawal">Withdrawal (−)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label
                htmlFor="nw-flow-date"
                className="text-xs font-medium text-foreground"
              >
                Date
              </label>
              <input
                id="nw-flow-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="nw-flow-amount"
              className="text-xs font-medium text-foreground"
            >
              Amount (₹)
            </label>
            <input
              id="nw-flow-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className={`${inputClass} tabular-nums`}
            />
          </div>

          <div>
            <label
              htmlFor="nw-flow-purpose"
              className="text-xs font-medium text-foreground"
            >
              What For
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
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="nw-flow-source"
              className="text-xs font-medium text-foreground"
            >
              {isAddition ? "Added Into / Source" : "Source Withdrawn"}
            </label>
            <Select
              value={sourceChoice}
              onValueChange={(val) => {
                if (val) setSourceChoice(val);
              }}
            >
              <SelectTrigger id="nw-flow-source" className={selectTriggerClass}>
                <SelectValue>{() => selectedSourceLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {holdings.map((h) => (
                  <SelectItem key={h.id} value={String(h.id)}>
                    {h.institution} · {maskAccountLabel(h.instrument)} (
                    {ASSET_CLASS_LABELS[h.assetClass]})
                  </SelectItem>
                ))}
                <SelectItem value="custom">Custom / External source</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {sourceChoice === "custom" ? (
            <div>
              <label
                htmlFor="nw-flow-custom-source"
                className="text-xs font-medium text-foreground"
              >
                Custom Label (masked)
              </label>
              <input
                id="nw-flow-custom-source"
                type="text"
                required
                value={customSourceLabel}
                onChange={(e) => setCustomSourceLabel(e.target.value)}
                placeholder="Expense leftover, External, Savings ••••1234"
                className={inputClass}
              />
              {privacyWarning ? (
                <p className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-amber-500/12 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-400">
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
              className="text-xs font-medium text-foreground"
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
              className={`${inputClass} min-h-20 resize-none`}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : isAddition
                    ? "Log Addition"
                    : "Log Withdrawal"}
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
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Salary Entry" : "Add Salary Entry"}
          </DialogTitle>
          <DialogDescription>
            The latest entry by effective month automatically becomes the
            current salary used in Settings → Salary Partitions.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="nw-sal-month"
                className="text-xs font-medium text-foreground"
              >
                Effective From
              </label>
              <input
                id="nw-sal-month"
                type="month"
                required
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label
                htmlFor="nw-sal-amount"
                className="text-xs font-medium text-foreground"
              >
                Monthly Take-Home (₹)
              </label>
              <input
                id="nw-sal-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                value={monthlySalary}
                onChange={(e) => setMonthlySalary(e.target.value)}
                placeholder="100000"
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="nw-sal-label"
              className="text-xs font-medium text-foreground"
            >
              Label (optional)
            </label>
            <input
              id="nw-sal-label"
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Appraisal 2026, Job switch, Joining..."
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="nw-sal-note"
              className="text-xs font-medium text-foreground"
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
              className={`${inputClass} min-h-20 resize-none`}
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : editing ? "Save Changes" : "Add Salary"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
