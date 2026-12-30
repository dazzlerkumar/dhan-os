import { getTodayIST } from "@/lib/dates";
import type { AssetClass } from "@/types/net-worth";
import type { SalaryPartitionKind } from "@/types/transactions";

export const ASSET_CLASS_ORDER: AssetClass[] = [
  "savings",
  "fd_rd",
  "mutual_fund",
  "stock",
];

export const ASSET_CLASS_LABELS: Record<AssetClass, string> = {
  savings: "Savings & Cash",
  fd_rd: "FD / RD",
  mutual_fund: "Mutual Funds",
  stock: "Stocks",
};

export const ASSET_CLASS_SHORT_LABELS: Record<AssetClass, string> = {
  savings: "Savings",
  fd_rd: "FD/RD",
  mutual_fund: "MF",
  stock: "Stocks",
};

export function parseDecimalToPaise(
  value: string | number | null | undefined,
): bigint {
  if (value === null || value === undefined) return BigInt(0);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return BigInt(0);
    return parseDecimalToPaise(value.toFixed(2));
  }
  const raw = value.trim();
  if (raw.length === 0) return BigInt(0);

  const negative = raw.startsWith("-");
  const unsigned = negative || raw.startsWith("+") ? raw.slice(1) : raw;
  const match = unsigned.match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) {
    const asNum = Number(raw);
    if (!Number.isFinite(asNum)) return BigInt(0);
    return parseDecimalToPaise(asNum.toFixed(2));
  }

  const whole = match[1];
  const fracRaw = match[2] ?? "";
  let paise =
    BigInt(whole) * BigInt(100) + BigInt(fracRaw.padEnd(2, "0").slice(0, 2));
  if (fracRaw.length > 2 && Number(fracRaw[2]) >= 5) {
    paise += BigInt(1);
  }
  return negative ? -paise : paise;
}

export function formatPaiseToDecimal(paise: bigint): string {
  const negative = paise < BigInt(0);
  const abs = negative ? -paise : paise;
  const whole = abs / BigInt(100);
  const frac = (abs % BigInt(100)).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole.toString()}.${frac}`;
}

export function sumDecimalStrings(
  values: Array<string | number | null | undefined>,
): string {
  let total = BigInt(0);
  for (const val of values) {
    total += parseDecimalToPaise(val);
  }
  return formatPaiseToDecimal(total);
}

export function subtractDecimalStrings(a: string, b: string): string {
  return formatPaiseToDecimal(parseDecimalToPaise(a) - parseDecimalToPaise(b));
}

export function normalizeMonthToFirstDay(monthInput: string): string | null {
  const trimmed = monthInput.trim();
  const match = trimmed.match(/^(\d{4})-(0[1-9]|1[0-2])(?:-(01))?$/);
  if (!match) return null;
  return `${match[1]}-${match[2]}-01`;
}

export function getMonthKey(dateOrMonth: string): string {
  return dateOrMonth.slice(0, 7);
}

export function getCurrentMonthIST(now: Date = new Date()): string {
  return getTodayIST(now).slice(0, 7);
}

export function getMonthDelta(fromMonth: string, toMonth: string): number {
  const [fy, fm] = fromMonth.slice(0, 7).split("-").map(Number);
  const [ty, tm] = toMonth.slice(0, 7).split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

export function isTimestampBeforeMonth(
  isoTimestamp: string | Date,
  monthKey: string,
): boolean {
  const date =
    typeof isoTimestamp === "string" ? new Date(isoTimestamp) : isoTimestamp;
  if (Number.isNaN(date.getTime())) return true;
  const istDate = getTodayIST(date);
  return istDate.slice(0, 7) < monthKey;
}

export function computeDiffPct(
  currentValue: string,
  previousValue: string,
): number | null {
  const prevPaise = parseDecimalToPaise(previousValue);
  if (prevPaise <= BigInt(0)) return null;
  const currPaise = parseDecimalToPaise(currentValue);
  const diff = Number(currPaise - prevPaise);
  const prev = Number(prevPaise);
  const pct = (diff / prev) * 100;
  return Number.isFinite(pct) ? Number(pct.toFixed(2)) : null;
}

export function computeAllocationPct(
  partValue: string,
  totalValue: string,
): number | null {
  const totalPaise = parseDecimalToPaise(totalValue);
  if (totalPaise <= BigInt(0)) return null;
  const partPaise = parseDecimalToPaise(partValue);
  const pct = (Number(partPaise) / Number(totalPaise)) * 100;
  return Number.isFinite(pct) ? Number(pct.toFixed(1)) : null;
}

export function computeCagrPct(
  startValue: string,
  endValue: string,
  monthSpan: number,
): number | null {
  if (monthSpan < 12) return null;
  const startPaise = parseDecimalToPaise(startValue);
  const endPaise = parseDecimalToPaise(endValue);
  if (startPaise <= BigInt(0) || endPaise <= BigInt(0)) return null;
  const ratio = Number(endPaise) / Number(startPaise);
  const years = monthSpan / 12;
  const cagr = (ratio ** (1 / years) - 1) * 100;
  return Number.isFinite(cagr) ? Number(cagr.toFixed(2)) : null;
}

export function computeShortMonthLabel(monthStr: string): string {
  const key = monthStr.slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) return monthStr;
  const [year, month] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return dt.toLocaleString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function computeMonthOnlyLabel(monthStr: string): string {
  const key = monthStr.slice(0, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) return monthStr;
  const [year, month] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return dt.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
}

export function maskAccountLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "—";
  if (/^[•*]+[\dA-Za-z]{2,6}$/.test(trimmed)) return trimmed;
  const maskedPan = trimmed.replace(
    /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    (pan) => `••••${pan.slice(-2).toUpperCase()}`,
  );
  return maskedPan.replace(/\d[\d\s-]{6,}\d/g, (segment) => {
    const digits = segment.replace(/\D/g, "");
    if (digits.length < 8) return segment;
    return `••••${digits.slice(-4)}`;
  });
}

export function isPgUniqueViolation(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  if ("code" in err && String((err as { code?: unknown }).code) === "23505") {
    return true;
  }
  if ("cause" in err) {
    const cause = (err as { cause?: unknown }).cause;
    if (
      typeof cause === "object" &&
      cause !== null &&
      "code" in cause &&
      String((cause as { code?: unknown }).code) === "23505"
    ) {
      return true;
    }
  }
  return false;
}

export function parsePgSerialId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number.parseInt(raw, 10);
  return Number.isSafeInteger(id) && id > 0 && id <= 2_147_483_647 ? id : null;
}

export function detectSensitiveIdentifier(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/[A-Z]{5}\d{4}[A-Z]/i.test(trimmed)) {
    return "Looks like a PAN number. Use a nickname or masked label instead.";
  }
  const compactDigits = trimmed.replace(/[\s-]/g, "");
  if (/\d{9,}/.test(compactDigits)) {
    return "Avoid full account, folio, or demat numbers. Use last 4 digits (e.g. ••••4821).";
  }
  return null;
}

export function enrichSnapshots<
  T extends {
    id: number;
    month: string;
    savingsTotal: string;
    fdRdTotal: string;
    mfTotal: string;
    stocksTotal: string;
    total: string;
    liabilitiesTotal: string;
    netWorth: string;
    remarks: string | null;
    source: "live_freeze" | "backfill" | "manual_edit";
    createdAt: Date | string;
    updatedAt: Date | string;
  },
>(rows: T[]) {
  const asc = [...rows].sort((a, b) => a.month.localeCompare(b.month));
  const enrichedAsc = asc.map((row, idx) => {
    const prev = idx > 0 ? asc[idx - 1] : null;
    const diff = prev
      ? subtractDecimalStrings(row.netWorth, prev.netWorth)
      : null;
    const diffPct = prev ? computeDiffPct(row.netWorth, prev.netWorth) : null;
    const monthGap = prev ? getMonthDelta(prev.month, row.month) : null;

    return {
      ...row,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : row.createdAt,
      updatedAt:
        row.updatedAt instanceof Date
          ? row.updatedAt.toISOString()
          : row.updatedAt,
      diff,
      diffPct,
      comparedMonth: prev ? prev.month : null,
      monthGap,
    };
  });

  return enrichedAsc.reverse();
}

export function enrichSalaryHistory<
  T extends {
    id: number;
    effectiveFrom: string;
    monthlySalary: string;
    label: string | null;
    note: string | null;
    createdAt: Date | string;
    updatedAt: Date | string;
  },
>(rows: T[]) {
  const asc = [...rows].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom),
  );
  const enrichedAsc = asc.map((row, idx) => {
    const prev = idx > 0 ? asc[idx - 1] : null;
    const diff = prev
      ? subtractDecimalStrings(row.monthlySalary, prev.monthlySalary)
      : null;
    const diffPct = prev
      ? computeDiffPct(row.monthlySalary, prev.monthlySalary)
      : null;

    return {
      ...row,
      createdAt:
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : row.createdAt,
      updatedAt:
        row.updatedAt instanceof Date
          ? row.updatedAt.toISOString()
          : row.updatedAt,
      diff,
      diffPct,
      previousSalary: prev ? prev.monthlySalary : null,
    };
  });

  return enrichedAsc.reverse();
}

export function computeMonthlySavingsBaseline(input: {
  currentSalary: string;
  hasSalaryConfigured: boolean;
  partitions: Array<{
    amount: string;
    kind: SalaryPartitionKind;
    active: boolean;
  }>;
  holdingsMonthlySip: string;
  monthAdditions: string;
  monthWithdrawals: string;
}) {
  let expensePaise = BigInt(0);
  let emiPaise = BigInt(0);
  let investPaise = BigInt(0);
  let savingsPaise = BigInt(0);

  for (const row of input.partitions) {
    if (!row.active) continue;
    const paise = parseDecimalToPaise(row.amount);
    if (row.kind === "expense") expensePaise += paise;
    else if (row.kind === "emi") emiPaise += paise;
    else if (row.kind === "invest") investPaise += paise;
    else savingsPaise += paise;
  }

  const partitionsTotalPaise =
    expensePaise + emiPaise + investPaise + savingsPaise;
  const salaryPaise = parseDecimalToPaise(input.currentSalary);
  const holdingsSipPaise = parseDecimalToPaise(input.holdingsMonthlySip);
  const additionsPaise = parseDecimalToPaise(input.monthAdditions);
  const withdrawalsPaise = parseDecimalToPaise(input.monthWithdrawals);

  const hasInvestPartition = investPaise > BigInt(0);
  const autoSipPaise = hasInvestPartition ? investPaise : holdingsSipPaise;
  const sipSourceMismatch =
    hasInvestPartition && holdingsSipPaise !== investPaise
      ? formatPaiseToDecimal(holdingsSipPaise - investPaise)
      : null;

  const unallocatedPaise = input.hasSalaryConfigured
    ? salaryPaise - partitionsTotalPaise
    : BigInt(0);

  const salaryAccountLeftoverPaise = input.hasSalaryConfigured
    ? hasInvestPartition
      ? savingsPaise + unallocatedPaise
      : savingsPaise + unallocatedPaise - holdingsSipPaise
    : savingsPaise;

  const expectedMonthlyAdditionPaise =
    autoSipPaise + salaryAccountLeftoverPaise;
  const netMonthlyFlowPaise =
    expectedMonthlyAdditionPaise + additionsPaise - withdrawalsPaise;

  return {
    salaryPartitionsTotal: formatPaiseToDecimal(partitionsTotalPaise),
    expensePartitionsTotal: formatPaiseToDecimal(expensePaise),
    emiPartitionsTotal: formatPaiseToDecimal(emiPaise),
    investPartitionsTotal: formatPaiseToDecimal(investPaise),
    savingsPartitionsTotal: formatPaiseToDecimal(savingsPaise),
    unallocatedSalary: formatPaiseToDecimal(unallocatedPaise),
    autoSipAmount: formatPaiseToDecimal(autoSipPaise),
    sipSourceMismatch,
    salaryAccountLeftover: formatPaiseToDecimal(salaryAccountLeftoverPaise),
    expectedMonthlyAddition: formatPaiseToDecimal(expectedMonthlyAdditionPaise),
    netMonthlyFlow: formatPaiseToDecimal(netMonthlyFlowPaise),
  };
}
