export interface TransactionItem {
  id: number;
  date: string;
  ledgerMonth: string;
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
  basePartition: string;
  extraIncome: string;
  available: string;
  expensePartitionName: string | null;
  fixedExpenses: string;
  variableExpenses: string;
  creditSpend: string;
  debitSpend: string;
  cashbacks: string;
  savings: string;
  remaining: string;
}

export type SalaryPartitionKind = "expense" | "emi" | "invest" | "savings";

export interface SalaryPartitionItem {
  id: number;
  name: string;
  amount: string;
  kind: SalaryPartitionKind;
  isExpensePartition: boolean;
  color: string | null;
  sortOrder: number;
  active: boolean;
}

export interface SalarySettingsResponse {
  monthlySalary: string;
  salarySource?: "salary_history" | "settings" | "none";
  effectiveFrom?: string | null;
  partitions: SalaryPartitionItem[];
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
  ledgerMonth: string;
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

export interface CashflowTrendPoint {
  month: string;
  label: string;
  basePartition: string;
  extraIncome: string;
  available: string;
  fixedExpenses: string;
  variableExpenses: string;
  totalExpenses: string;
  investTotal: string;
  cashbacks: string;
  remaining: string;
}

export interface CashflowTrendResponse {
  endMonth: string;
  months: number;
  points: CashflowTrendPoint[];
}

export interface RecurringTemplateItem {
  id: number;
  description: string;
  amount: string | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  paymentMethodId: number | null;
  paymentMethodName: string | null;
  isFixed: boolean;
  dayOfMonth: number | null;
  active: boolean;
  loggedInMonth?: boolean;
}
