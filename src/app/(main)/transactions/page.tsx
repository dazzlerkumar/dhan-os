"use client";

import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PageWrapper from "@/components/layout/page-wrapper";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, getCurrentMonth } from "@/lib/formatters";
import {
  countAllDrafts,
  createDraftTransaction,
  getDraftMonth,
  listMonthsWithDrafts,
  loadAutoSyncPreference,
  loadDraftsForMonth,
  mergeAndFilterTransactionRows,
  saveAutoSyncPreference,
  saveDraftsForMonth,
} from "@/lib/transactions/draft-storage";
import {
  MAX_BATCH_SIZE,
  MAX_TRANSACTIONS_LIMIT,
} from "@/lib/validations/transaction";
import type {
  BatchTransactionsResponse,
  DraftTransaction,
  PaginationMeta,
  TransactionItem,
  TransactionSummary,
} from "@/types/transactions";
import EntryModeBar from "./_components/entry-mode-bar";
import ExpenseBreakdown from "./_components/expense-breakdown";
import LeaveGuardDialog from "./_components/leave-guard-dialog";
import QuickEntryBar from "./_components/quick-entry-bar";
import RecurringSpendsCard from "./_components/recurring-spends-card";
import TransactionDialog from "./_components/transaction-dialog";
import TransactionMetrics from "./_components/transaction-metrics";
import TransactionTable, {
  type FlowFilter,
  type SortDirection,
  type SortField,
} from "./_components/transaction-table";
import TransactionsHeader from "./_components/transactions-header";

interface CategoryItem {
  id: number;
  name: string;
  defaultType?: "fixed" | "variable";
  color: string | null;
}

interface PaymentMethodItem {
  id: number;
  name: string;
  kind: string;
  active?: boolean;
}

type DraftInput = {
  date: string;
  description: string;
  amount: string;
  flow: "income" | "expense" | "invest";
  isFixed: boolean;
  categoryId: number | null;
  paymentMethodId: number | null;
  note: string | null;
};

type LeaveAction = { type: "exit" } | { type: "month"; month: string };

const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000;

function formatSyncTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function storageWarningText(
  reason: "unavailable" | "quota" | "corrupt",
): string {
  if (reason === "quota") {
    return "Browser storage full — sync now before closing this tab.";
  }
  if (reason === "corrupt") {
    return "Stored drafts were unreadable and reset. Check saved rows before continuing.";
  }
  return "Browser storage unavailable — sync now before closing this tab.";
}

function TransactionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isEntryMode = searchParams.get("mode") === "entry";

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonth());
  const [summary, setSummary] = useState<TransactionSummary | null>(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState<boolean>(true);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodItem[]>([]);

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [isTableLoading, setIsTableLoading] = useState<boolean>(true);

  const [entryDbRows, setEntryDbRows] = useState<TransactionItem[]>([]);
  const [isEntryLoading, setIsEntryLoading] = useState<boolean>(false);
  const [drafts, setDrafts] = useState<DraftTransaction[]>([]);
  const [otherDraftMonths, setOtherDraftMonths] = useState<string[]>([]);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [authExpired, setAuthExpired] = useState<boolean>(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string | null>(null);
  const [autoSyncResetKey, setAutoSyncResetKey] = useState<number>(0);

  const [leaveAction, setLeaveAction] = useState<LeaveAction | null>(null);
  const [leaveError, setLeaveError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedFlow, setSelectedFlow] = useState<FlowFilter>("all");
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<number | null>(null);
  const [selectedType, setSelectedType] = useState<
    "all" | "fixed" | "variable"
  >("all");
  const [sortBy, setSortBy] = useState<SortField>("date");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [isExporting, setIsExporting] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionItem | null>(null);
  const [editingDraft, setEditingDraft] = useState<DraftTransaction | null>(
    null,
  );
  const [deletingTransaction, setDeletingTransaction] =
    useState<TransactionItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [breakdownRefreshKey, setBreakdownRefreshKey] = useState(0);

  const quickEntryRef = useRef<HTMLInputElement>(null);
  const isSyncingRef = useRef(false);
  const draftsRef = useRef<DraftTransaction[]>([]);
  const selectedMonthRef = useRef(selectedMonth);

  draftsRef.current = drafts;
  selectedMonthRef.current = selectedMonth;

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((method) => method.active !== false),
    [paymentMethods],
  );

  const refreshOtherDraftMonths = useCallback((month: string) => {
    setOtherDraftMonths(
      listMonthsWithDrafts().filter((item) => item !== month),
    );
  }, []);

  const persistDrafts = useCallback(
    (month: string, nextDrafts: DraftTransaction[]) => {
      const result = saveDraftsForMonth(month, nextDrafts);
      if (!result.ok) {
        setStorageWarning(storageWarningText(result.reason));
      } else {
        setStorageWarning(null);
      }
      refreshOtherDraftMonths(selectedMonthRef.current);
    },
    [refreshOtherDraftMonths],
  );

  useEffect(() => {
    setAutoSyncEnabled(loadAutoSyncPreference(true));
    if (typeof navigator !== "undefined") {
      setIsOffline(!navigator.onLine);
    }
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    async function loadMeta() {
      try {
        const [catRes, pmRes] = await Promise.all([
          fetch("/api/categories"),
          fetch("/api/payment-methods"),
        ]);
        if (catRes.ok) {
          setCategories(await catRes.json());
        }
        if (pmRes.ok) {
          setPaymentMethods(await pmRes.json());
        }
      } catch {}
    }
    loadMeta();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const resetFilters = useCallback(() => {
    setSelectedFlow("all");
    setSelectedCategory(null);
    setSelectedMethod(null);
    setSelectedType("all");
    setPage(1);
  }, []);

  const fetchSummary = useCallback(async (month: string) => {
    setIsSummaryLoading(true);
    try {
      const res = await fetch(`/api/transactions/summary?month=${month}`);
      if (res.ok) {
        setSummary(await res.json());
      }
    } catch {
    } finally {
      setIsSummaryLoading(false);
    }
  }, []);

  const fetchTransactions = useCallback(async () => {
    setIsTableLoading(true);
    const params = new URLSearchParams({
      month: selectedMonth,
      page: String(page),
      limit: String(limit),
      sortBy,
      sortDir,
    });

    if (debouncedSearch) params.set("search", debouncedSearch);
    if (selectedFlow !== "all") params.set("flow", selectedFlow);
    if (selectedCategory !== null)
      params.set("categoryId", String(selectedCategory));
    if (selectedMethod !== null)
      params.set("paymentMethodId", String(selectedMethod));
    if (selectedType === "fixed") params.set("isFixed", "true");
    if (selectedType === "variable") params.set("isFixed", "false");

    try {
      const res = await fetch(`/api/transactions?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setTransactions(json.data || []);
        if (json.pagination) {
          setPagination(json.pagination);
        }
      }
    } catch {
    } finally {
      setIsTableLoading(false);
    }
  }, [
    selectedMonth,
    page,
    limit,
    sortBy,
    sortDir,
    debouncedSearch,
    selectedFlow,
    selectedCategory,
    selectedMethod,
    selectedType,
  ]);

  const fetchEntryMonthRows = useCallback(async (month: string) => {
    setIsEntryLoading(true);
    try {
      const res = await fetch(
        `/api/transactions?month=${month}&page=1&limit=${MAX_TRANSACTIONS_LIMIT}&sortBy=date&sortDir=desc`,
      );
      if (res.ok) {
        const json = await res.json();
        setEntryDbRows(json.data || []);
      }
    } catch {
    } finally {
      setIsEntryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isEntryMode) return;
    fetchSummary(selectedMonth);
  }, [isEntryMode, selectedMonth, fetchSummary]);

  useEffect(() => {
    if (isEntryMode) return;
    fetchTransactions();
  }, [isEntryMode, fetchTransactions]);

  useEffect(() => {
    if (!isEntryMode) return;
    const loaded = loadDraftsForMonth(selectedMonth);
    if (loaded.ok) {
      setDrafts(loaded.value);
      setStorageWarning(null);
    } else {
      setDrafts([]);
      setStorageWarning(storageWarningText(loaded.reason));
    }
    setSyncError(null);
    refreshOtherDraftMonths(selectedMonth);
    fetchEntryMonthRows(selectedMonth);
  }, [
    isEntryMode,
    selectedMonth,
    fetchEntryMonthRows,
    refreshOtherDraftMonths,
  ]);

  const hasAnyUnsyncedDrafts = useMemo(
    () => drafts.length > 0 || otherDraftMonths.length > 0,
    [drafts.length, otherDraftMonths.length],
  );

  useEffect(() => {
    if (!isEntryMode && !hasAnyUnsyncedDrafts) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (draftsRef.current.length > 0 || countAllDrafts() > 0) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isEntryMode, hasAnyUnsyncedDrafts]);

  const pendingCount = useMemo(
    () => drafts.filter((item) => item.syncStatus === "pending").length,
    [drafts],
  );
  const failedCount = useMemo(
    () => drafts.filter((item) => item.syncStatus === "failed").length,
    [drafts],
  );

  const setEntryModeParam = useCallback(
    (enabled: boolean) => {
      const params = new URLSearchParams(searchParams.toString());
      if (enabled) {
        params.set("mode", "entry");
      } else {
        params.delete("mode");
      }
      const query = params.toString();
      router.replace(query ? `/transactions?${query}` : "/transactions", {
        scroll: false,
      });
    },
    [router, searchParams],
  );

  const syncCurrentMonth = useCallback(
    async ({
      includeFailed,
      resetTimer = false,
    }: {
      includeFailed: boolean;
      resetTimer?: boolean;
    }): Promise<{ ok: boolean; error: string | null }> => {
      if (isSyncingRef.current) {
        return { ok: false, error: "Sync already in progress." };
      }

      const month = selectedMonthRef.current;
      const currentDrafts = draftsRef.current;
      const candidates = includeFailed
        ? currentDrafts
        : currentDrafts.filter((item) => item.syncStatus === "pending");

      if (candidates.length === 0) {
        return {
          ok: currentDrafts.length === 0,
          error:
            currentDrafts.length > 0
              ? "Fix failed drafts before leaving."
              : null,
        };
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const message = "You are offline. Drafts remain saved locally.";
        setSyncError(message);
        return { ok: false, error: message };
      }

      isSyncingRef.current = true;
      setIsSyncing(true);
      setSyncError(null);
      if (resetTimer) {
        setAutoSyncResetKey((prev) => prev + 1);
      }

      try {
        const createdByClientId = new Map<string, TransactionItem>();
        const errorByClientId = new Map<string, string>();

        for (
          let offset = 0;
          offset < candidates.length;
          offset += MAX_BATCH_SIZE
        ) {
          const chunk = candidates.slice(offset, offset + MAX_BATCH_SIZE);
          const res = await fetch("/api/transactions/batch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: chunk.map((item) => ({
                clientId: item.clientId,
                date: item.date,
                description: item.description,
                amount: item.amount,
                flow: item.flow,
                isFixed: item.isFixed,
                categoryId: item.categoryId,
                paymentMethodId: item.paymentMethodId,
                note: item.note,
              })),
            }),
          });

          if (res.status === 401) {
            setAuthExpired(true);
            const message = "Session expired. Sign in again to sync drafts.";
            return { ok: false, error: message };
          }

          if (!res.ok) {
            const payload = (await res.json().catch(() => null)) as {
              error?: string;
            } | null;
            const message =
              payload?.error || "Sync failed. Drafts remain saved locally.";
            setSyncError(message);
            return { ok: false, error: message };
          }

          const data = (await res.json()) as BatchTransactionsResponse;
          for (const created of data.created) {
            createdByClientId.set(created.clientId, created.transaction);
          }
          for (const err of data.errors) {
            errorByClientId.set(err.clientId, err.message);
          }
        }

        setAuthExpired(false);

        const nextDrafts = draftsRef.current
          .filter((item) => !createdByClientId.has(item.clientId))
          .map((item) => {
            const errMessage = errorByClientId.get(item.clientId);
            if (errMessage) {
              return {
                ...item,
                syncStatus: "failed" as const,
                syncError: errMessage,
                updatedAt: new Date().toISOString(),
              };
            }
            return item;
          });

        setDrafts(nextDrafts);
        persistDrafts(month, nextDrafts);

        if (createdByClientId.size > 0 && selectedMonthRef.current === month) {
          const inserted = Array.from(createdByClientId.values()).filter((tx) =>
            tx.date.startsWith(month),
          );
          setEntryDbRows((prev) => {
            const existingIds = new Set(prev.map((row) => row.id));
            const additions = inserted.filter((tx) => !existingIds.has(tx.id));
            return additions.length > 0 ? [...additions, ...prev] : prev;
          });
          setLastSyncedLabel(formatSyncTime(new Date()));
        }

        if (errorByClientId.size > 0) {
          const message = `${errorByClientId.size} draft${errorByClientId.size === 1 ? "" : "s"} could not sync. Fix highlighted rows and retry.`;
          setSyncError(message);
          return { ok: false, error: message };
        }

        return { ok: nextDrafts.length === 0, error: null };
      } catch {
        const message = "Network error. Drafts remain saved locally.";
        setSyncError(message);
        return { ok: false, error: message };
      } finally {
        isSyncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [persistDrafts],
  );

  useEffect(() => {
    if (!isEntryMode || !autoSyncEnabled || authExpired) return;
    void autoSyncResetKey;
    const timer = window.setInterval(() => {
      if (
        document.visibilityState !== "visible" ||
        !navigator.onLine ||
        isSyncingRef.current
      ) {
        return;
      }
      const hasPending = draftsRef.current.some(
        (item) => item.syncStatus === "pending",
      );
      if (!hasPending) return;
      void syncCurrentMonth({ includeFailed: false });
    }, AUTO_SYNC_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [
    isEntryMode,
    autoSyncEnabled,
    authExpired,
    autoSyncResetKey,
    syncCurrentMonth,
  ]);

  const executeLeaveAction = useCallback(
    (action: LeaveAction) => {
      if (action.type === "exit") {
        setEntryModeParam(false);
        setBreakdownRefreshKey((prev) => prev + 1);
      } else {
        setSelectedMonth(action.month);
        setPage(1);
      }
      setLeaveAction(null);
      setLeaveError(null);
    },
    [setEntryModeParam],
  );

  const requestExitEntryMode = () => {
    if (drafts.length > 0) {
      setLeaveError(null);
      setLeaveAction({ type: "exit" });
      return;
    }
    executeLeaveAction({ type: "exit" });
  };

  const handleToggleEntryMode = () => {
    if (isEntryMode) {
      requestExitEntryMode();
    } else {
      setPage(1);
      setEntryModeParam(true);
    }
  };

  const handleMonthChange = (month: string) => {
    if (month === selectedMonth) return;
    if (isEntryMode && drafts.length > 0) {
      setLeaveError(null);
      setLeaveAction({ type: "month", month });
      return;
    }
    setSelectedMonth(month);
    setPage(1);
  };

  const handleDiscardAndProceed = () => {
    if (!leaveAction) return;
    setDrafts([]);
    persistDrafts(selectedMonth, []);
    setSyncError(null);
    executeLeaveAction(leaveAction);
  };

  const handleSyncAndProceed = async () => {
    if (!leaveAction) return;
    setLeaveError(null);
    const result = await syncCurrentMonth({
      includeFailed: true,
      resetTimer: true,
    });
    if (result.ok) {
      executeLeaveAction(leaveAction);
    } else {
      setLeaveError(result.error || "Could not sync all drafts.");
    }
  };

  const handleAddDraft = useCallback(
    (input: DraftInput): { savedMonth: string } => {
      const draft = createDraftTransaction(input);
      const targetMonth = getDraftMonth(draft.date);

      if (targetMonth === selectedMonthRef.current) {
        const nextDrafts = [draft, ...draftsRef.current];
        setDrafts(nextDrafts);
        persistDrafts(targetMonth, nextDrafts);
      } else {
        const loaded = loadDraftsForMonth(targetMonth);
        const existing = loaded.ok ? loaded.value : [];
        const result = saveDraftsForMonth(targetMonth, [draft, ...existing]);
        if (!result.ok) {
          setStorageWarning(storageWarningText(result.reason));
        }
        refreshOtherDraftMonths(selectedMonthRef.current);
      }

      return { savedMonth: targetMonth };
    },
    [persistDrafts, refreshOtherDraftMonths],
  );

  const handleSaveDraft = useCallback(
    (updated: DraftTransaction) => {
      const sourceMonth = selectedMonthRef.current;
      const targetMonth = getDraftMonth(updated.date);

      if (targetMonth === sourceMonth) {
        const nextDrafts = draftsRef.current.map((item) =>
          item.clientId === updated.clientId ? updated : item,
        );
        setDrafts(nextDrafts);
        persistDrafts(sourceMonth, nextDrafts);
      } else {
        const remaining = draftsRef.current.filter(
          (item) => item.clientId !== updated.clientId,
        );
        setDrafts(remaining);
        persistDrafts(sourceMonth, remaining);

        const loaded = loadDraftsForMonth(targetMonth);
        const existing = loaded.ok ? loaded.value : [];
        const result = saveDraftsForMonth(targetMonth, [updated, ...existing]);
        if (!result.ok) {
          setStorageWarning(storageWarningText(result.reason));
        }
        refreshOtherDraftMonths(sourceMonth);
      }
      setEditingDraft(null);
    },
    [persistDrafts, refreshOtherDraftMonths],
  );

  const handleDeleteDraft = useCallback(
    (draft: DraftTransaction) => {
      const nextDrafts = draftsRef.current.filter(
        (item) => item.clientId !== draft.clientId,
      );
      setDrafts(nextDrafts);
      persistDrafts(selectedMonthRef.current, nextDrafts);
    },
    [persistDrafts],
  );

  const handleSortChange = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDir(field === "description" ? "asc" : "desc");
    }
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTransaction || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/transactions/${deletingTransaction.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setDeleteError(data?.error || "Could not delete transaction.");
        return;
      }
      const deletedId = deletingTransaction.id;
      setDeletingTransaction(null);
      if (isEntryMode) {
        setEntryDbRows((prev) => prev.filter((row) => row.id !== deletedId));
      } else {
        fetchTransactions();
        fetchSummary(selectedMonth);
        setBreakdownRefreshKey((prev) => prev + 1);
      }
    } catch {
      setDeleteError("Network error. Try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditTransaction = (tx: TransactionItem) => {
    setEditingDraft(null);
    setEditingTransaction(tx);
    setIsDialogOpen(true);
  };

  const handleEditDraft = (draft: DraftTransaction) => {
    setEditingTransaction(null);
    setEditingDraft(draft);
    setIsDialogOpen(true);
  };

  const handleOpenAddModal = () => {
    setEditingTransaction(null);
    setEditingDraft(null);
    setIsDialogOpen(true);
  };

  const handleTransactionMutated = (updated?: TransactionItem) => {
    if (isEntryMode && updated) {
      setEntryDbRows((prev) => {
        if (!updated.date.startsWith(selectedMonth)) {
          return prev.filter((row) => row.id !== updated.id);
        }
        const exists = prev.some((row) => row.id === updated.id);
        return exists
          ? prev.map((row) => (row.id === updated.id ? updated : row))
          : [updated, ...prev];
      });
      return;
    }
    fetchTransactions();
    fetchSummary(selectedMonth);
    setBreakdownRefreshKey((prev) => prev + 1);
  };

  const handleToggleAutoSync = () => {
    setAutoSyncEnabled((prev) => {
      const next = !prev;
      saveAutoSyncPreference(next);
      return next;
    });
  };

  const entryMergedRows = useMemo(() => {
    if (!isEntryMode) return [];
    return mergeAndFilterTransactionRows({
      drafts,
      committed: entryDbRows,
      search: debouncedSearch,
      flow: selectedFlow,
      categoryId: selectedCategory,
      paymentMethodId: selectedMethod,
      type: selectedType,
      sortBy,
      sortDir,
    });
  }, [
    isEntryMode,
    drafts,
    entryDbRows,
    debouncedSearch,
    selectedFlow,
    selectedCategory,
    selectedMethod,
    selectedType,
    sortBy,
    sortDir,
  ]);

  const entryPagination: PaginationMeta = useMemo(() => {
    const total = entryMergedRows.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      page: Math.min(page, totalPages),
      limit,
      total,
      totalPages,
    };
  }, [entryMergedRows.length, limit, page]);

  const entryVisibleRows = useMemo(() => {
    const start = (entryPagination.page - 1) * limit;
    return entryMergedRows.slice(start, start + limit);
  }, [entryMergedRows, entryPagination.page, limit]);

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const res = await fetch(
        `/api/transactions?month=${selectedMonth}&page=1&limit=${MAX_TRANSACTIONS_LIMIT}`,
      );
      if (!res.ok) return;
      const json = await res.json();
      const rows: TransactionItem[] = json.data || [];

      const catMap = new Map(categories.map((c) => [c.id, c.name]));
      const pmMap = new Map(paymentMethods.map((m) => [m.id, m.name]));

      const csvRows = [
        [
          "Date",
          "Description",
          "Amount",
          "Flow",
          "Type",
          "Category",
          "Payment Method",
          "Note",
        ].join(","),
        ...rows.map((r) =>
          [
            `"${r.date}"`,
            `"${(r.description || "").replace(/"/g, '""')}"`,
            r.amount,
            r.flow,
            r.isFixed ? "Fixed" : "Variable",
            `"${(r.categoryId ? catMap.get(r.categoryId) || "" : "").replace(/"/g, '""')}"`,
            `"${(r.paymentMethodId ? pmMap.get(r.paymentMethodId) || "" : "").replace(/"/g, '""')}"`,
            `"${(r.note || "").replace(/"/g, '""')}"`,
          ].join(","),
        ),
      ];

      const blob = new Blob([csvRows.join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `dhan-transactions-${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <PageWrapper className="space-y-5">
      <TransactionsHeader
        selectedMonth={selectedMonth}
        onSelectMonth={handleMonthChange}
        onOpenAddModal={handleOpenAddModal}
        onExport={handleExport}
        isExporting={isExporting}
        isEntryMode={isEntryMode}
        onToggleEntryMode={handleToggleEntryMode}
      />

      {isEntryMode ? (
        <EntryModeBar
          selectedMonth={selectedMonth}
          pendingCount={pendingCount}
          failedCount={failedCount}
          isSyncing={isSyncing}
          autoSyncEnabled={autoSyncEnabled}
          isOffline={isOffline}
          authExpired={authExpired}
          storageWarning={storageWarning}
          syncError={syncError}
          otherDraftMonths={otherDraftMonths}
          lastSyncedLabel={lastSyncedLabel}
          onSyncNow={() => {
            void syncCurrentMonth({ includeFailed: true, resetTimer: true });
          }}
          onToggleAutoSync={handleToggleAutoSync}
          onJumpToMonth={handleMonthChange}
          onExit={requestExitEntryMode}
        />
      ) : (
        <TransactionMetrics summary={summary} isLoading={isSummaryLoading} />
      )}

      <QuickEntryBar
        selectedMonth={selectedMonth}
        categories={categories}
        paymentMethods={activePaymentMethods}
        descriptionInputRef={quickEntryRef}
        onSaved={(savedDate) => {
          if (savedDate.startsWith(selectedMonth)) {
            handleTransactionMutated();
          }
        }}
        onAddDraft={isEntryMode ? handleAddDraft : undefined}
        onJumpToMonth={handleMonthChange}
        onOpenFullModal={handleOpenAddModal}
      />

      {isEntryMode ? (
        <div className="min-w-0">
          <TransactionTable
            transactions={entryDbRows}
            rows={entryVisibleRows}
            pagination={entryPagination}
            isLoading={isEntryLoading}
            categories={categories}
            paymentMethods={paymentMethods}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedFlow={selectedFlow}
            onSelectFlow={(f) => {
              setSelectedFlow(f);
              setPage(1);
            }}
            selectedCategory={selectedCategory}
            onSelectCategory={(c) => {
              setSelectedCategory(c);
              setPage(1);
            }}
            selectedMethod={selectedMethod}
            onSelectMethod={(m) => {
              setSelectedMethod(m);
              setPage(1);
            }}
            selectedType={selectedType}
            onSelectType={(t) => {
              setSelectedType(t);
              setPage(1);
            }}
            onResetFilters={resetFilters}
            sortBy={sortBy}
            sortDir={sortDir}
            onSortChange={handleSortChange}
            page={entryPagination.page}
            onPageChange={setPage}
            limit={limit}
            onLimitChange={(l) => {
              setLimit(l);
              setPage(1);
            }}
            onEditTransaction={handleEditTransaction}
            onDeleteTransaction={(tx) => {
              setDeleteError(null);
              setDeletingTransaction(tx);
            }}
            onEditDraft={handleEditDraft}
            onDeleteDraft={handleDeleteDraft}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <TransactionTable
              transactions={transactions}
              pagination={pagination}
              isLoading={isTableLoading}
              categories={categories}
              paymentMethods={paymentMethods}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedFlow={selectedFlow}
              onSelectFlow={(f) => {
                setSelectedFlow(f);
                setPage(1);
              }}
              selectedCategory={selectedCategory}
              onSelectCategory={(c) => {
                setSelectedCategory(c);
                setPage(1);
              }}
              selectedMethod={selectedMethod}
              onSelectMethod={(m) => {
                setSelectedMethod(m);
                setPage(1);
              }}
              selectedType={selectedType}
              onSelectType={(t) => {
                setSelectedType(t);
                setPage(1);
              }}
              onResetFilters={resetFilters}
              sortBy={sortBy}
              sortDir={sortDir}
              onSortChange={handleSortChange}
              page={page}
              onPageChange={setPage}
              limit={limit}
              onLimitChange={(l) => {
                setLimit(l);
                setPage(1);
              }}
              onEditTransaction={handleEditTransaction}
              onDeleteTransaction={(tx) => {
                setDeleteError(null);
                setDeletingTransaction(tx);
              }}
            />
          </div>

          <aside className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:flex xl:flex-col">
            <ExpenseBreakdown
              selectedMonth={selectedMonth}
              refreshKey={breakdownRefreshKey}
              selectedCategoryId={selectedCategory}
              onSelectCategory={(catId) => {
                setSelectedCategory(catId);
                setPage(1);
              }}
            />
            <RecurringSpendsCard
              categories={categories}
              paymentMethods={activePaymentMethods}
              onTransactionLogged={() => handleTransactionMutated()}
            />
          </aside>
        </div>
      )}

      <TransactionDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingTransaction(null);
          setEditingDraft(null);
        }}
        transaction={editingTransaction}
        draft={editingDraft}
        categories={categories}
        paymentMethods={
          editingTransaction ? paymentMethods : activePaymentMethods
        }
        onSuccess={handleTransactionMutated}
        onSaveDraft={handleSaveDraft}
        onCreateDraft={
          isEntryMode
            ? (input) => {
                handleAddDraft(input);
              }
            : undefined
        }
      />

      <LeaveGuardDialog
        isOpen={leaveAction !== null}
        month={selectedMonth}
        targetActionLabel={leaveAction?.type === "month" ? "switch" : "exit"}
        unsyncedCount={drafts.length}
        isSyncing={isSyncing}
        errorMessage={leaveError}
        onStay={() => {
          setLeaveAction(null);
          setLeaveError(null);
        }}
        onDiscard={handleDiscardAndProceed}
        onSyncAndProceed={() => {
          void handleSyncAndProceed();
        }}
      />

      <Dialog
        open={deletingTransaction !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setDeletingTransaction(null);
            setDeleteError(null);
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete transaction</DialogTitle>
            <DialogDescription>
              {deletingTransaction
                ? `Remove "${deletingTransaction.description}" (${formatCurrency(deletingTransaction.amount)}) from your ledger? This cannot be undone.`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {deleteError && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {deleteError}
            </p>
          )}

          <DialogFooter>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => {
                setDeletingTransaction(null);
                setDeleteError(null);
              }}
              className="h-9 cursor-pointer rounded-xl border border-border/80 bg-card px-4 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-destructive px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {isDeleting && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{isDeleting ? "Deleting" : "Delete"}</span>
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageWrapper>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <PageWrapper className="space-y-5">
          <div className="h-10 w-48 animate-pulse rounded-lg bg-muted" />
          <div className="h-28 animate-pulse rounded-2xl bg-muted" />
          <div className="h-24 animate-pulse rounded-2xl bg-muted" />
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="h-96 animate-pulse rounded-2xl bg-muted" />
            <div className="h-96 animate-pulse rounded-2xl bg-muted" />
          </div>
        </PageWrapper>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}
