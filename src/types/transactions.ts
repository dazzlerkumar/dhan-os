export interface TransactionItem {
  id: number;
  date: string;
  description: string;
  amount: string;
  flow: "income" | "expense" | "invest";
  isFixed: boolean;
  categoryId: number | null;
  paymentMethodId: number | null;
  recurringTemplateId: number | null;
  note: string | null;
  source: "web" | "shortcut";
  createdAt: string;
  updatedAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TransactionsResponse {
  data: TransactionItem[];
  pagination: PaginationMeta;
}

export interface TransactionSummary {
  income: string;
  fixedExpenses: string;
  variableExpenses: string;
  creditSpend: string;
  debitSpend: string;
  cashbacks: string;
  savings: string;
}

export interface CategoryBreakdownItem {
  categoryId: number | null;
  name: string;
  color: string | null;
  total: string;
}

export interface TransactionFilters {
  month: string;
  categoryId?: number | null;
  paymentMethodId?: number | null;
  flow?: "income" | "expense" | "invest" | "all";
  isFixed?: boolean | "all";
  search?: string;
  page?: number;
  limit?: number;
}

export interface MonthsResponse {
  months: string[];
}

export type DraftSyncStatus = "pending" | "failed";

export interface DraftTransaction {
  clientId: string;
  date: string;
  description: string;
  amount: string;
  flow: "income" | "expense" | "invest";
  isFixed: boolean;
  categoryId: number | null;
  paymentMethodId: number | null;
  note: string | null;
  syncStatus: DraftSyncStatus;
  syncError: string | null;
  createdAt: string;
  updatedAt: string;
}

export type TransactionRow =
  | { kind: "draft"; key: string; draft: DraftTransaction }
  | { kind: "committed"; key: string; transaction: TransactionItem };

export type BatchTransactionErrorCode =
  | "VALIDATION_ERROR"
  | "DUPLICATE_IN_BATCH"
  | "INVALID_CATEGORY"
  | "INVALID_PAYMENT_METHOD"
  | "DB_ERROR";

export interface BatchCreatedItem {
  clientId: string;
  transaction: TransactionItem;
  deduplicated: boolean;
}

export interface BatchTransactionError {
  clientId: string;
  code: BatchTransactionErrorCode;
  message: string;
  field?: string;
}

export interface BatchTransactionsResponse {
  created: BatchCreatedItem[];
  errors: BatchTransactionError[];
}
