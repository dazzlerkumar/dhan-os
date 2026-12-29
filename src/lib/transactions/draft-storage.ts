import type {
  DraftTransaction,
  TransactionItem,
  TransactionRow,
} from "@/types/transactions";

export const DRAFT_STORAGE_PREFIX = "dhan_tx_drafts_v1:";
export const AUTOSYNC_STORAGE_KEY = "dhan_tx_autosync_v1";

const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export type StorageResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: "unavailable" | "quota" | "corrupt" };

function getStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isQuotaError(error: unknown): boolean {
  if (typeof DOMException !== "undefined" && error instanceof DOMException) {
    return (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error.code === 22
    );
  }
  return false;
}

function isValidDraft(value: unknown): value is DraftTransaction {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  const validFlow =
    item.flow === "income" || item.flow === "expense" || item.flow === "invest";
  const validStatus =
    item.syncStatus === "pending" || item.syncStatus === "failed";
  const validCategory =
    item.categoryId === null || typeof item.categoryId === "number";
  const validPayment =
    item.paymentMethodId === null || typeof item.paymentMethodId === "number";
  const validNote = item.note === null || typeof item.note === "string";
  const validSyncError =
    item.syncError === null || typeof item.syncError === "string";

  return (
    typeof item.clientId === "string" &&
    typeof item.date === "string" &&
    typeof item.description === "string" &&
    typeof item.amount === "string" &&
    validFlow &&
    typeof item.isFixed === "boolean" &&
    validCategory &&
    validPayment &&
    validNote &&
    validStatus &&
    validSyncError &&
    typeof item.createdAt === "string" &&
    typeof item.updatedAt === "string"
  );
}

export function getDraftStorageKey(month: string): string {
  return `${DRAFT_STORAGE_PREFIX}${month}`;
}

export function getDraftMonth(date: string): string {
  return date.slice(0, 7);
}

export function loadDraftsForMonth(
  month: string,
): StorageResult<DraftTransaction[]> {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, reason: "unavailable" };
  }
  let raw: string | null;
  try {
    raw = storage.getItem(getDraftStorageKey(month));
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  if (raw === null) {
    return { ok: true, value: [] };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "corrupt" };
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, reason: "corrupt" };
  }
  return { ok: true, value: parsed.filter(isValidDraft) };
}

export function saveDraftsForMonth(
  month: string,
  drafts: DraftTransaction[],
): StorageResult<void> {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, reason: "unavailable" };
  }
  const key = getDraftStorageKey(month);
  try {
    if (drafts.length === 0) {
      storage.removeItem(key);
    } else {
      storage.setItem(key, JSON.stringify(drafts));
    }
    return { ok: true, value: undefined };
  } catch (error) {
    return {
      ok: false,
      reason: isQuotaError(error) ? "quota" : "unavailable",
    };
  }
}

export function listMonthsWithDrafts(): string[] {
  const storage = getStorage();
  if (!storage) {
    return [];
  }
  const months: string[] = [];
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith(DRAFT_STORAGE_PREFIX)) {
        continue;
      }
      const month = key.slice(DRAFT_STORAGE_PREFIX.length);
      if (!MONTH_KEY_REGEX.test(month)) {
        continue;
      }
      const result = loadDraftsForMonth(month);
      if (result.ok && result.value.length > 0) {
        months.push(month);
      }
    }
  } catch {
    return [];
  }
  return months.sort((a, b) => b.localeCompare(a));
}

export function countAllDrafts(): number {
  let total = 0;
  for (const month of listMonthsWithDrafts()) {
    const result = loadDraftsForMonth(month);
    if (result.ok) {
      total += result.value.length;
    }
  }
  return total;
}

export function createDraftTransaction(input: {
  date: string;
  description: string;
  amount: string;
  flow: "income" | "expense" | "invest";
  isFixed: boolean;
  categoryId: number | null;
  paymentMethodId: number | null;
  note: string | null;
}): DraftTransaction {
  const now = new Date().toISOString();
  return {
    clientId: crypto.randomUUID(),
    date: input.date,
    description: input.description,
    amount: input.amount,
    flow: input.flow,
    isFixed: input.isFixed,
    categoryId: input.categoryId,
    paymentMethodId: input.paymentMethodId,
    note: input.note,
    syncStatus: "pending",
    syncError: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadAutoSyncPreference(defaultValue = true): boolean {
  const storage = getStorage();
  if (!storage) {
    return defaultValue;
  }
  try {
    const raw = storage.getItem(AUTOSYNC_STORAGE_KEY);
    if (raw === "true") {
      return true;
    }
    if (raw === "false") {
      return false;
    }
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

export function saveAutoSyncPreference(enabled: boolean): void {
  const storage = getStorage();
  if (!storage) {
    return;
  }
  try {
    storage.setItem(AUTOSYNC_STORAGE_KEY, enabled ? "true" : "false");
  } catch {
    return;
  }
}

function getRowRecord(row: TransactionRow) {
  return row.kind === "draft" ? row.draft : row.transaction;
}

function parseAmountMinorUnits(amount: string): number {
  const trimmed = amount.trim();
  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [wholePart = "0", fracPart = ""] = unsigned.split(".");
  if (!/^\d+$/.test(wholePart) || !/^\d*$/.test(fracPart)) {
    const fallback = Number(trimmed);
    return Number.isFinite(fallback) ? Math.round(fallback * 100) : 0;
  }
  const scaled =
    Number.parseInt(wholePart, 10) * 100 +
    Number.parseInt(fracPart.slice(0, 2).padEnd(2, "0"), 10);
  return negative ? -scaled : scaled;
}

function compareTieBreakDesc(a: TransactionRow, b: TransactionRow): number {
  const aRec = getRowRecord(a);
  const bRec = getRowRecord(b);
  if (aRec.createdAt !== bRec.createdAt) {
    return bRec.createdAt.localeCompare(aRec.createdAt);
  }
  if (a.kind === "committed" && b.kind === "committed") {
    return b.transaction.id - a.transaction.id;
  }
  if (a.kind !== b.kind) {
    return a.kind === "draft" ? -1 : 1;
  }
  return a.key.localeCompare(b.key);
}

export function mergeAndFilterTransactionRows(params: {
  drafts: DraftTransaction[];
  committed: TransactionItem[];
  search: string;
  flow: "all" | "expense" | "income" | "invest";
  categoryId: number | null;
  paymentMethodId: number | null;
  type: "all" | "fixed" | "variable";
  sortBy: "date" | "amount" | "description";
  sortDir: "asc" | "desc";
}): TransactionRow[] {
  const query = params.search.trim().toLowerCase();

  const matches = (item: DraftTransaction | TransactionItem): boolean => {
    if (query.length > 0 && !item.description.toLowerCase().includes(query)) {
      return false;
    }
    if (params.flow !== "all" && item.flow !== params.flow) {
      return false;
    }
    if (params.categoryId !== null && item.categoryId !== params.categoryId) {
      return false;
    }
    if (
      params.paymentMethodId !== null &&
      item.paymentMethodId !== params.paymentMethodId
    ) {
      return false;
    }
    if (params.type === "fixed" && !item.isFixed) {
      return false;
    }
    if (params.type === "variable" && item.isFixed) {
      return false;
    }
    return true;
  };

  const rows: TransactionRow[] = [];
  for (const draft of params.drafts) {
    if (matches(draft)) {
      rows.push({ kind: "draft", key: `draft:${draft.clientId}`, draft });
    }
  }
  for (const transaction of params.committed) {
    if (matches(transaction)) {
      rows.push({
        kind: "committed",
        key: `tx:${transaction.id}`,
        transaction,
      });
    }
  }

  const direction = params.sortDir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    const aRec = getRowRecord(a);
    const bRec = getRowRecord(b);
    let cmp = 0;

    if (params.sortBy === "date") {
      cmp = aRec.date.localeCompare(bRec.date);
    } else if (params.sortBy === "amount") {
      cmp =
        parseAmountMinorUnits(aRec.amount) - parseAmountMinorUnits(bRec.amount);
    } else {
      cmp = aRec.description.localeCompare(bRec.description);
    }

    if (cmp !== 0) {
      return cmp * direction;
    }
    return compareTieBreakDesc(a, b);
  });

  return rows;
}
