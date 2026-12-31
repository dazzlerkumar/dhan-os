"use client";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  ReceiptText,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatCurrency, formatDateDisplay } from "@/lib/formatters";
import type {
  DraftTransaction,
  PaginationMeta,
  TransactionItem,
  TransactionRow,
} from "@/types/transactions";
import TransactionFilters from "./transaction-filters";

export type SortField = "date" | "amount" | "description";
export type SortDirection = "asc" | "desc";
export type FlowFilter = "all" | "expense" | "income" | "invest";

interface CategoryInfo {
  id: number;
  name: string;
  color: string | null;
}

interface PaymentMethodInfo {
  id: number;
  name: string;
  kind: string;
}

interface TransactionTableProps {
  transactions: TransactionItem[];
  rows?: TransactionRow[];
  pagination: PaginationMeta;
  isLoading: boolean;
  categories: CategoryInfo[];
  paymentMethods: PaymentMethodInfo[];
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedFlow: FlowFilter;
  onSelectFlow: (flow: FlowFilter) => void;
  selectedCategory: number | null;
  onSelectCategory: (id: number | null) => void;
  selectedMethod: number | null;
  onSelectMethod: (id: number | null) => void;
  selectedType: "all" | "fixed" | "variable";
  onSelectType: (type: "all" | "fixed" | "variable") => void;
  onResetFilters: () => void;
  sortBy: SortField;
  sortDir: SortDirection;
  onSortChange: (field: SortField) => void;
  page: number;
  onPageChange: (newPage: number) => void;
  limit: number;
  onLimitChange: (newLimit: number) => void;
  onEditTransaction: (tx: TransactionItem) => void;
  onDeleteTransaction: (tx: TransactionItem) => void;
  onEditDraft?: (draft: DraftTransaction) => void;
  onDeleteDraft?: (draft: DraftTransaction) => void;
}

const FLOW_TABS: Array<{ value: FlowFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
  { value: "invest", label: "Invest" },
];

const PAGE_SIZES = [10, 20, 50, 100];

function SortIcon({
  field,
  activeField,
  direction,
}: {
  field: SortField;
  activeField: SortField;
  direction: SortDirection;
}) {
  if (field !== activeField) {
    return (
      <ArrowUpDown
        className="h-3.5 w-3.5 text-muted-foreground/60"
        aria-hidden="true"
      />
    );
  }
  return direction === "asc" ? (
    <ArrowUp className="h-3.5 w-3.5 text-foreground" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-foreground" aria-hidden="true" />
  );
}

function getTypeBadge(tx: {
  flow: "income" | "expense" | "invest";
  isFixed: boolean;
}): {
  label: string;
  className: string;
} {
  if (tx.flow === "income") {
    return {
      label: "Income",
      className:
        "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    };
  }
  if (tx.flow === "invest") {
    return {
      label: "Invest",
      className: "bg-primary/12 text-primary border-primary/20",
    };
  }
  if (tx.isFixed) {
    return {
      label: "Fixed",
      className: "bg-secondary text-secondary-foreground border-border/70",
    };
  }
  return {
    label: "Variable",
    className: "bg-muted/70 text-muted-foreground border-border/60",
  };
}

export default function TransactionTable({
  transactions,
  rows,
  pagination,
  isLoading,
  categories,
  paymentMethods,
  searchQuery,
  onSearchChange,
  selectedFlow,
  onSelectFlow,
  selectedCategory,
  onSelectCategory,
  selectedMethod,
  onSelectMethod,
  selectedType,
  onSelectType,
  onResetFilters,
  sortBy,
  sortDir,
  onSortChange,
  page,
  onPageChange,
  limit,
  onLimitChange,
  onEditTransaction,
  onDeleteTransaction,
  onEditDraft,
  onDeleteDraft,
}: TransactionTableProps) {
  const displayRows: TransactionRow[] = useMemo(
    () =>
      rows ??
      transactions.map((transaction) => ({
        kind: "committed" as const,
        key: `tx:${transaction.id}`,
        transaction,
      })),
    [rows, transactions],
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const methodMap = useMemo(
    () => new Map(paymentMethods.map((m) => [m.id, m])),
    [paymentMethods],
  );

  const activePopoverFiltersCount =
    (selectedCategory !== null ? 1 : 0) +
    (selectedMethod !== null ? 1 : 0) +
    (selectedType !== "all" ? 1 : 0);

  const hasAnyFilter =
    activePopoverFiltersCount > 0 ||
    selectedFlow !== "all" ||
    searchQuery.trim().length > 0;

  const totalPages = Math.max(1, pagination.totalPages || 1);
  const totalCount = pagination.total || 0;
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * limit + 1;
  const rangeEnd = Math.min(page * limit, totalCount);

  const activeCategoryName =
    selectedCategory !== null ? categoryMap.get(selectedCategory)?.name : null;
  const activeMethodName =
    selectedMethod !== null ? methodMap.get(selectedMethod)?.name : null;

  return (
    <section
      aria-label="Transactions ledger"
      className="overflow-hidden rounded-2xl border border-border/70 bg-card"
    >
      <div className="space-y-3 border-b border-border/60 p-4 sm:px-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3 overflow-x-auto">
            <h2 className="shrink-0 text-[15px] font-semibold tracking-tight text-foreground">
              Ledger
            </h2>
            <div
              role="tablist"
              aria-label="Filter by flow"
              className="inline-flex shrink-0 items-center rounded-xl bg-muted p-0.5"
            >
              {FLOW_TABS.map((tab) => {
                const isActive = selectedFlow === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectFlow(tab.value)}
                    className={`h-7 cursor-pointer whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                      isActive
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-initial">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                aria-label="Search transactions"
                placeholder="Search merchant or item"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                className="h-9 w-full rounded-xl border border-input bg-background pl-8 pr-8 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <TransactionFilters
              categories={categories}
              paymentMethods={paymentMethods}
              selectedCategory={selectedCategory}
              onSelectCategory={onSelectCategory}
              selectedMethod={selectedMethod}
              onSelectMethod={onSelectMethod}
              selectedType={selectedType}
              onSelectType={onSelectType}
              onResetFilters={onResetFilters}
              activePopoverFiltersCount={activePopoverFiltersCount}
            />
          </div>
        </div>

        {activePopoverFiltersCount > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeCategoryName && (
              <button
                type="button"
                onClick={() => onSelectCategory(null)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <span>Category: {activeCategoryName}</span>
                <X
                  className="h-3 w-3 text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            )}
            {activeMethodName && (
              <button
                type="button"
                onClick={() => onSelectMethod(null)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <span>Method: {activeMethodName}</span>
                <X
                  className="h-3 w-3 text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            )}
            {selectedType !== "all" && (
              <button
                type="button"
                onClick={() => onSelectType("all")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-background px-2 py-1 text-[11px] font-medium capitalize text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              >
                <span>Type: {selectedType}</span>
                <X
                  className="h-3 w-3 text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            )}
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-1 cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-border/60 hover:bg-transparent">
              <TableHead className="h-10 pl-4 text-xs font-medium text-muted-foreground sm:pl-5">
                <button
                  type="button"
                  onClick={() => onSortChange("description")}
                  className="inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Description</span>
                  <SortIcon
                    field="description"
                    activeField={sortBy}
                    direction={sortDir}
                  />
                </button>
              </TableHead>
              <TableHead className="hidden h-10 text-xs font-medium text-muted-foreground sm:table-cell">
                <button
                  type="button"
                  onClick={() => onSortChange("date")}
                  className="inline-flex cursor-pointer items-center gap-1.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Date</span>
                  <SortIcon
                    field="date"
                    activeField={sortBy}
                    direction={sortDir}
                  />
                </button>
              </TableHead>
              <TableHead className="hidden h-10 text-xs font-medium text-muted-foreground md:table-cell">
                Type
              </TableHead>
              <TableHead className="hidden h-10 text-xs font-medium text-muted-foreground lg:table-cell">
                Method
              </TableHead>
              <TableHead className="h-10 text-right text-xs font-medium text-muted-foreground">
                <button
                  type="button"
                  onClick={() => onSortChange("amount")}
                  className="ml-auto inline-flex cursor-pointer items-center justify-end gap-1.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Amount</span>
                  <SortIcon
                    field="amount"
                    activeField={sortBy}
                    direction={sortDir}
                  />
                </button>
              </TableHead>
              <TableHead className="h-10 w-12 pr-3 sm:pr-4">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, idx) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: skeleton row
                <TableRow key={`skel-${idx}`} className="border-border/50">
                  <TableCell className="py-3.5 pl-4 sm:pl-5">
                    <Skeleton className="h-4 w-44" />
                    <Skeleton className="mt-1.5 h-3 w-24" />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <Skeleton className="h-5 w-16 rounded-md" />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Skeleton className="h-4 w-24" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="ml-auto h-4 w-20" />
                  </TableCell>
                  <TableCell className="pr-3 sm:pr-4">
                    <Skeleton className="mx-auto h-6 w-6 rounded-md" />
                  </TableCell>
                </TableRow>
              ))
            ) : displayRows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={6} className="py-14 text-center">
                  <div className="mx-auto flex max-w-xs flex-col items-center">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      <ReceiptText className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <p className="mt-3 text-sm font-medium text-foreground">
                      {hasAnyFilter
                        ? "No matching transactions"
                        : "No transactions this month"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {hasAnyFilter
                        ? "Adjust search terms or clear active filters."
                        : "Use quick entry above to record your first entry."}
                    </p>
                    {hasAnyFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          onSearchChange("");
                          onResetFilters();
                        }}
                        className="mt-3 cursor-pointer text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Clear search and filters
                      </button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              displayRows.map((row) => {
                const isDraft = row.kind === "draft";
                const item = isDraft ? row.draft : row.transaction;
                const category = item.categoryId
                  ? categoryMap.get(item.categoryId)
                  : null;
                const method = item.paymentMethodId
                  ? methodMap.get(item.paymentMethodId)
                  : null;
                const typeBadge = getTypeBadge(item);
                const amountVal = Number.parseFloat(item.amount) || 0;
                const isIncome = item.flow === "income";
                const isInvest = item.flow === "invest";
                const isFailedDraft =
                  isDraft && row.draft.syncStatus === "failed";

                return (
                  <TableRow
                    key={row.key}
                    className={`group border-border/50 transition-colors hover:bg-muted/35 motion-reduce:transition-none ${
                      isFailedDraft
                        ? "bg-destructive/5"
                        : isDraft
                          ? "bg-amber-500/[0.04]"
                          : ""
                    }`}
                  >
                    <TableCell className="max-w-[260px] py-3 pl-4 sm:max-w-[300px] sm:pl-5">
                      <div className="flex items-center gap-2">
                        <p
                          className="truncate text-[13.5px] font-medium text-foreground"
                          style={
                            category?.color
                              ? { color: category.color }
                              : undefined
                          }
                        >
                          {item.description}
                        </p>
                        {isDraft && (
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              isFailedDraft
                                ? "bg-destructive/15 text-destructive"
                                : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            {isFailedDraft ? "Failed" : "Unsynced"}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        {category ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full"
                              style={{
                                backgroundColor:
                                  category.color || "var(--muted-foreground)",
                              }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{category.name}</span>
                          </span>
                        ) : (
                          <span>Uncategorized</span>
                        )}
                        <span className="sm:hidden">
                          {formatDateDisplay(item.date)}
                        </span>
                        {method && (
                          <span className="lg:hidden">{method.name}</span>
                        )}
                        {item.note && (
                          <span className="truncate text-muted-foreground/75">
                            {item.note}
                          </span>
                        )}
                      </div>
                      {isFailedDraft && row.draft.syncError && (
                        <p className="mt-1 text-[11px] text-destructive">
                          {row.draft.syncError}
                        </p>
                      )}
                    </TableCell>

                    <TableCell className="hidden whitespace-nowrap py-3 text-xs text-muted-foreground tabular-nums sm:table-cell">
                      {formatDateDisplay(item.date)}
                    </TableCell>

                    <TableCell className="hidden py-3 md:table-cell">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${typeBadge.className}`}
                      >
                        {typeBadge.label}
                      </span>
                    </TableCell>

                    <TableCell className="hidden whitespace-nowrap py-3 text-xs text-muted-foreground lg:table-cell">
                      {method ? (
                        <span className="text-foreground/90">
                          {method.name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/60">
                          Unassigned
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="whitespace-nowrap py-3 text-right text-[13.5px] font-semibold tabular-nums">
                      <span
                        className={
                          isIncome
                            ? "text-emerald-600 dark:text-emerald-400"
                            : isInvest
                              ? "text-primary"
                              : "text-foreground"
                        }
                      >
                        {isIncome ? "+" : isInvest ? "" : "-"}
                        {formatCurrency(amountVal)}
                      </span>
                    </TableCell>

                    <TableCell className="py-3 pr-3 text-right sm:pr-4">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              aria-label={`Actions for ${item.description}`}
                            />
                          }
                        >
                          <MoreHorizontal
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-36">
                          <DropdownMenuItem
                            onClick={() => {
                              if (isDraft) {
                                onEditDraft?.(row.draft);
                              } else {
                                onEditTransaction(row.transaction);
                              }
                            }}
                            className="cursor-pointer"
                          >
                            <Pencil
                              className="mr-2 h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Edit</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => {
                              if (isDraft) {
                                onDeleteDraft?.(row.draft);
                              } else {
                                onDeleteTransaction(row.transaction);
                              }
                            }}
                            className="cursor-pointer"
                          >
                            <Trash2
                              className="mr-2 h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Delete</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3 border-t border-border/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <p className="text-xs text-muted-foreground tabular-nums">
          {totalCount === 0
            ? "0 transactions"
            : `Showing ${rangeStart}–${rangeEnd} of ${totalCount} transaction${totalCount === 1 ? "" : "s"}`}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          <div className="flex items-center gap-2">
            <label
              htmlFor="tx-page-size"
              className="text-xs text-muted-foreground"
            >
              Rows
            </label>
            <div className="relative">
              <select
                id="tx-page-size"
                value={limit}
                onChange={(e) =>
                  onLimitChange(Number.parseInt(e.target.value, 10))
                }
                className="h-8 cursor-pointer appearance-none rounded-lg border border-input bg-background pl-2.5 pr-7 text-xs text-foreground tabular-nums focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="mr-1 text-xs text-muted-foreground tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => onPageChange(page - 1)}
              disabled={page <= 1 || isLoading}
              aria-label="Previous page"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onPageChange(page + 1)}
              disabled={page >= totalPages || isLoading}
              aria-label="Next page"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
