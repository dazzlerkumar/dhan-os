"use client";

import { Loader2 } from "lucide-react";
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
import type {
  PaginationMeta,
  TransactionItem,
  TransactionSummary,
} from "@/types/transactions";
import ExpenseBreakdown from "./_components/expense-breakdown";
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

function TransactionsContent() {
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
  const [deletingTransaction, setDeletingTransaction] =
    useState<TransactionItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [breakdownRefreshKey, setBreakdownRefreshKey] = useState(0);

  const quickEntryRef = useRef<HTMLInputElement>(null);

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((method) => method.active !== false),
    [paymentMethods],
  );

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

  useEffect(() => {
    fetchSummary(selectedMonth);
  }, [selectedMonth, fetchSummary]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleMonthChange = (month: string) => {
    setSelectedMonth(month);
    setPage(1);
  };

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
      setDeletingTransaction(null);
      fetchTransactions();
      fetchSummary(selectedMonth);
      setBreakdownRefreshKey((prev) => prev + 1);
    } catch {
      setDeleteError("Network error. Try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditTransaction = (tx: TransactionItem) => {
    setEditingTransaction(tx);
    setIsDialogOpen(true);
  };

  const handleOpenAddModal = () => {
    setEditingTransaction(null);
    setIsDialogOpen(true);
  };

  const handleTransactionMutated = () => {
    fetchTransactions();
    fetchSummary(selectedMonth);
    setBreakdownRefreshKey((prev) => prev + 1);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const res = await fetch(
        `/api/transactions?month=${selectedMonth}&page=1&limit=1000`,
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
      />

      <TransactionMetrics summary={summary} isLoading={isSummaryLoading} />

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
        onJumpToMonth={handleMonthChange}
        onOpenFullModal={handleOpenAddModal}
      />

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
            onTransactionLogged={handleTransactionMutated}
          />
        </aside>
      </div>

      <TransactionDialog
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false);
          setEditingTransaction(null);
        }}
        transaction={editingTransaction}
        categories={categories}
        paymentMethods={
          editingTransaction ? paymentMethods : activePaymentMethods
        }
        onSuccess={handleTransactionMutated}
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
