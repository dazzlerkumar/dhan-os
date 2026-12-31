"use client";

import { RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import TransactionDialog from "@/app/(main)/transactions/_components/transaction-dialog";
import pathsConfig from "@/app/config/route-paths";
import PageWrapper from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { getTodayIST } from "@/lib/dates";
import { getCurrentMonthIST } from "@/lib/net-worth";
import type { CardListItem } from "@/types/cards";
import type { NetWorthSnapshotItem, NetWorthSummary } from "@/types/net-worth";
import type {
  CashflowTrendResponse,
  CategoryBreakdownItem,
  RecurringTemplateItem,
  TransactionItem,
  TransactionSummary,
} from "@/types/transactions";
import ActionQueueCard from "./_components/action-queue-card";
import AttentionStrip from "./_components/attention-strip";
import CashflowTrendCard from "./_components/cashflow-trend-card";
import CategoryMixCard from "./_components/category-mix-card";
import DashboardHeader from "./_components/dashboard-header";
import DashboardHero from "./_components/dashboard-hero";
import RecentTransactionsCard from "./_components/recent-transactions-card";

interface CategoryMeta {
  id: number;
  name: string;
  defaultType?: "fixed" | "variable";
  color: string | null;
}

interface PaymentMethodMeta {
  id: number;
  name: string;
  kind: string;
  active?: boolean;
}

const HIDE_AMOUNTS_KEY = "dhan-os:hide-amounts";
const LEGACY_HIDE_AMOUNTS_KEY = "dhan-os:net-worth:hide-amounts";

export default function DashboardPage() {
  const currentMonth = useMemo(() => getCurrentMonthIST(), []);
  const currentDayIST = useMemo(() => {
    const dayStr = getTodayIST().split("-")[2] ?? "1";
    return Number.parseInt(dayStr, 10) || 1;
  }, []);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [availableMonths, setAvailableMonths] = useState<string[]>([
    currentMonth,
  ]);
  const [windowMonths, setWindowMonths] = useState<6 | 12>(6);
  const [hideAmounts, setHideAmounts] = useState(false);

  const [txSummary, setTxSummary] = useState<TransactionSummary | null>(null);
  const [trend, setTrend] = useState<CashflowTrendResponse | null>(null);
  const [categoryMix, setCategoryMix] = useState<CategoryBreakdownItem[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<
    TransactionItem[]
  >([]);
  const [recurringTemplates, setRecurringTemplates] = useState<
    RecurringTemplateItem[]
  >([]);
  const [cards, setCards] = useState<CardListItem[]>([]);
  const [nwSummary, setNwSummary] = useState<NetWorthSummary | null>(null);
  const [snapshots, setSnapshots] = useState<NetWorthSnapshotItem[]>([]);
  const [categories, setCategories] = useState<CategoryMeta[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodMeta[]>([]);

  const [isStaticLoading, setIsStaticLoading] = useState(true);
  const [isMonthLoading, setIsMonthLoading] = useState(true);
  const [isTrendLoading, setIsTrendLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [queueHighlighted, setQueueHighlighted] = useState(false);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(HIDE_AMOUNTS_KEY) ??
        window.localStorage.getItem(LEGACY_HIDE_AMOUNTS_KEY);
      if (saved === "true") setHideAmounts(true);
    } catch {}
  }, []);

  const toggleHideAmounts = () => {
    setHideAmounts((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(HIDE_AMOUNTS_KEY, String(next));
      } catch {}
      return next;
    });
  };

  const fetchStaticData = useCallback(async () => {
    setIsStaticLoading(true);
    try {
      const [monthsRes, catRes, pmRes, cardsRes, nwSumRes, snapRes] =
        await Promise.all([
          fetch("/api/transactions/months"),
          fetch("/api/categories"),
          fetch("/api/payment-methods"),
          fetch("/api/cards?active=true&all=true"),
          fetch("/api/net-worth/summary"),
          fetch("/api/net-worth/snapshots"),
        ]);

      if (
        monthsRes.status === 401 ||
        catRes.status === 401 ||
        pmRes.status === 401 ||
        cardsRes.status === 401 ||
        nwSumRes.status === 401 ||
        snapRes.status === 401
      ) {
        setIsUnauthorized(true);
        setLoadError("Session expired. Sign in again to view Dashboard.");
        return;
      }

      if (monthsRes.ok) {
        const json = (await monthsRes.json()) as { months?: string[] };
        const merged = new Set<string>(json.months ?? []);
        merged.add(currentMonth);
        setAvailableMonths(
          Array.from(merged).sort((a, b) => b.localeCompare(a)),
        );
      }
      if (catRes.ok) {
        setCategories((await catRes.json()) ?? []);
      }
      if (pmRes.ok) {
        setPaymentMethods((await pmRes.json()) ?? []);
      }
      if (cardsRes.ok) {
        setCards((await cardsRes.json()) ?? []);
      }
      if (nwSumRes.ok) {
        setNwSummary(await nwSumRes.json());
      }
      if (snapRes.ok) {
        setSnapshots((await snapRes.json()) ?? []);
      }
    } catch {
      setLoadError("Network error while loading dashboard data.");
    } finally {
      setIsStaticLoading(false);
    }
  }, [currentMonth]);

  const fetchMonthData = useCallback(async (month: string) => {
    setIsMonthLoading(true);
    setLoadError(null);
    setIsUnauthorized(false);
    try {
      const [sumRes, mixRes, recentRes, recRes] = await Promise.all([
        fetch(`/api/transactions/summary?month=${month}`),
        fetch(`/api/transactions/category-breakdown?month=${month}`),
        fetch(
          `/api/transactions?month=${month}&page=1&limit=6&sortBy=date&sortDir=desc`,
        ),
        fetch(`/api/recurring-templates?month=${month}`),
      ]);

      if (
        sumRes.status === 401 ||
        mixRes.status === 401 ||
        recentRes.status === 401 ||
        recRes.status === 401
      ) {
        setIsUnauthorized(true);
        setLoadError("Session expired. Sign in again to view Dashboard.");
        return;
      }

      if (!sumRes.ok || !mixRes.ok || !recentRes.ok || !recRes.ok) {
        setLoadError("Could not load monthly dashboard data. Try again.");
        return;
      }

      const [sumData, mixData, recentData, recData] = await Promise.all([
        sumRes.json(),
        mixRes.json(),
        recentRes.json(),
        recRes.json(),
      ]);

      setTxSummary(sumData);
      setCategoryMix(mixData ?? []);
      setRecentTransactions(recentData?.data ?? []);
      setRecurringTemplates(recData ?? []);
    } catch {
      setLoadError("Network error while loading monthly dashboard data.");
    } finally {
      setIsMonthLoading(false);
    }
  }, []);

  const fetchTrendData = useCallback(
    async (endMonth: string, months: 6 | 12) => {
      setIsTrendLoading(true);
      try {
        const res = await fetch(
          `/api/transactions/trend?months=${months}&endMonth=${endMonth}`,
        );
        if (res.status === 401) {
          setIsUnauthorized(true);
          setLoadError("Session expired. Sign in again to view Dashboard.");
          return;
        }
        if (res.ok) {
          setTrend(await res.json());
        }
      } catch {
        setLoadError("Network error while loading cashflow trend.");
      } finally {
        setIsTrendLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    fetchStaticData();
  }, [fetchStaticData]);

  useEffect(() => {
    fetchMonthData(selectedMonth);
  }, [selectedMonth, fetchMonthData]);

  useEffect(() => {
    fetchTrendData(selectedMonth, windowMonths);
  }, [selectedMonth, windowMonths, fetchTrendData]);

  const refreshAll = useCallback(() => {
    fetchStaticData();
    fetchMonthData(selectedMonth);
    fetchTrendData(selectedMonth, windowMonths);
  }, [
    fetchStaticData,
    fetchMonthData,
    fetchTrendData,
    selectedMonth,
    windowMonths,
  ]);

  const handleTransactionSaved = useCallback(
    (saved?: TransactionItem) => {
      if (saved?.ledgerMonth && !availableMonths.includes(saved.ledgerMonth)) {
        setAvailableMonths((prev) =>
          Array.from(new Set([...prev, saved.ledgerMonth])).sort((a, b) =>
            b.localeCompare(a),
          ),
        );
      }
      fetchMonthData(selectedMonth);
      fetchTrendData(selectedMonth, windowMonths);
    },
    [
      availableMonths,
      fetchMonthData,
      fetchTrendData,
      selectedMonth,
      windowMonths,
    ],
  );

  const pendingCards = useMemo(
    () => cards.filter((card) => card.active && card.pendingStatement),
    [cards],
  );

  const unloggedRecurringCount = useMemo(
    () =>
      recurringTemplates.filter((item) => item.loggedInMonth === false).length,
    [recurringTemplates],
  );

  const staleHoldingsCount = nwSummary?.staleHoldingsCount ?? 0;

  const showFreezeReminder =
    selectedMonth === currentMonth &&
    nwSummary !== null &&
    !nwSummary.hasCurrentMonthSnapshot &&
    (currentDayIST >= 25 || snapshots.length === 0);

  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((method) => method.active !== false),
    [paymentMethods],
  );

  const handleFocusActionQueue = () => {
    document
      .getElementById("dashboard-action-queue")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    setQueueHighlighted(true);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(
      () => setQueueHighlighted(false),
      1600,
    );
  };

  return (
    <PageWrapper className="space-y-6">
      <DashboardHeader
        selectedMonth={selectedMonth}
        availableMonths={availableMonths}
        onMonthChange={setSelectedMonth}
        hideAmounts={hideAmounts}
        onToggleHideAmounts={toggleHideAmounts}
        onOpenQuickAdd={() => setIsQuickAddOpen(true)}
      />

      {loadError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          <span>{loadError}</span>
          <div className="flex items-center gap-2">
            {isUnauthorized ? (
              <Link
                href={pathsConfig.auth.login}
                className="font-semibold underline underline-offset-2 hover:opacity-80"
              >
                Sign in
              </Link>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={refreshAll}
                className="border-destructive/30 bg-background/60 text-destructive hover:bg-destructive/10"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Retry
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => setLoadError(null)}
              aria-label="Dismiss error"
              className="text-destructive hover:bg-destructive/15"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}

      <DashboardHero
        selectedMonth={selectedMonth}
        txSummary={txSummary}
        nwSummary={nwSummary}
        isTxLoading={isMonthLoading && txSummary === null}
        isNwLoading={isStaticLoading && nwSummary === null}
        isRefreshing={isMonthLoading}
        hideAmounts={hideAmounts}
      />

      <AttentionStrip
        pendingStatementsCount={pendingCards.length}
        unloggedRecurringCount={unloggedRecurringCount}
        staleHoldingsCount={staleHoldingsCount}
        showFreezeReminder={showFreezeReminder}
        onFocusActionQueue={handleFocusActionQueue}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <CashflowTrendCard
            trend={trend}
            snapshots={snapshots}
            windowMonths={windowMonths}
            onWindowChange={setWindowMonths}
            isLoading={isTrendLoading && !trend}
            hideAmounts={hideAmounts}
          />
        </div>
        <div className="lg:col-span-4">
          <CategoryMixCard
            items={categoryMix}
            isLoading={isMonthLoading && txSummary === null}
            isRefreshing={isMonthLoading && txSummary !== null}
            hideAmounts={hideAmounts}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <RecentTransactionsCard
            transactions={recentTransactions}
            categories={categories}
            paymentMethods={paymentMethods}
            isLoading={isMonthLoading && txSummary === null}
            isRefreshing={isMonthLoading && txSummary !== null}
            hideAmounts={hideAmounts}
          />
        </div>
        <div className="lg:col-span-5">
          <ActionQueueCard
            selectedMonth={selectedMonth}
            recurringTemplates={recurringTemplates}
            pendingCards={pendingCards}
            isLoading={
              (isMonthLoading && txSummary === null) ||
              (isStaticLoading && nwSummary === null)
            }
            hideAmounts={hideAmounts}
            highlighted={queueHighlighted}
            onRecurringLogged={() => {
              fetchMonthData(selectedMonth);
              fetchTrendData(selectedMonth, windowMonths);
            }}
          />
        </div>
      </div>

      <p className="pb-4 text-[11px] text-muted-foreground">
        Analytical tracking only — not SEBI-registered investment or tax advice.
      </p>

      <TransactionDialog
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        transaction={null}
        defaultLedgerMonth={selectedMonth}
        categories={categories}
        paymentMethods={activePaymentMethods}
        onSuccess={handleTransactionSaved}
      />
    </PageWrapper>
  );
}
