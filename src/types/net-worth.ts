export type AssetClass = "savings" | "fd_rd" | "mutual_fund" | "stock";
export type LiabilityKind = "loan" | "other";
export type SnapshotSource = "live_freeze" | "backfill" | "manual_edit";
export type NetWorthFlowDirection = "addition" | "withdrawal";

export interface HoldingItem {
  id: number;
  assetClass: AssetClass;
  institution: string;
  instrument: string;
  amount: string;
  monthlySip: string | null;
  updatedAt: string;
  isStale: boolean;
}

export interface LiabilityItem {
  id: number;
  kind: LiabilityKind;
  institution: string;
  label: string;
  amount: string;
  updatedAt: string;
  isStale: boolean;
}

export interface NetWorthSnapshotItem {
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
  source: SnapshotSource;
  createdAt: string;
  updatedAt: string;
  diff: string | null;
  diffPct: number | null;
  comparedMonth: string | null;
  monthGap: number | null;
}

export interface NetWorthFlowItem {
  id: number;
  date: string;
  direction: NetWorthFlowDirection;
  amount: string;
  purpose: string;
  holdingId: number | null;
  sourceLabel: string;
  assetClass: AssetClass | null;
  note: string | null;
  createdAt: string;
}

export interface SalaryHistoryItem {
  id: number;
  effectiveFrom: string;
  monthlySalary: string;
  label: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  diff: string | null;
  diffPct: number | null;
  previousSalary: string | null;
}

export interface NetWorthSummary {
  currentMonth: string;
  savingsTotal: string;
  fdRdTotal: string;
  mfTotal: string;
  stocksTotal: string;
  grossAssets: string;
  liabilitiesTotal: string;
  netWorth: string;
  totalMonthlySip: string;
  autoSipAmount: string;
  sipSourceMismatch: string | null;
  currentSalary: string;
  previousSalary: string | null;
  latestSalaryEffectiveFrom: string | null;
  salarySource: "salary_history" | "settings" | "none";
  salaryPartitionsTotal: string;
  investPartitionsTotal: string;
  savingsPartitionsTotal: string;
  unallocatedSalary: string;
  salaryAccountLeftover: string;
  expectedMonthlyAddition: string;
  holdingsCount: number;
  staleHoldingsCount: number;
  liabilitiesCount: number;
  currentMonthAdditionsTotal: string;
  currentMonthAdditionsCount: number;
  currentMonthWithdrawalsTotal: string;
  currentMonthWithdrawalsCount: number;
  netMonthlyFlow: string;
  allocations: Array<{
    assetClass: AssetClass;
    label: string;
    total: string;
    pct: number | null;
  }>;
  latestSnapshot: NetWorthSnapshotItem | null;
  cagrPct: number | null;
  cumulativeGrowthPct: number | null;
  snapshotSpanMonths: number;
  hasCurrentMonthSnapshot: boolean;
}
