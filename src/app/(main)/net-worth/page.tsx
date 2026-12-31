"use client";

import { Tabs } from "@base-ui/react/tabs";
import {
  ArrowUpRight,
  CalendarPlus,
  Eye,
  EyeOff,
  RotateCcw,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import pathsConfig from "@/app/config/route-paths";
import PageWrapper from "@/components/layout/page-wrapper";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type {
  AssetClass,
  HoldingItem,
  LiabilityItem,
  NetWorthFlowDirection,
  NetWorthFlowItem,
  NetWorthSnapshotItem,
  NetWorthSummary,
  SalaryHistoryItem,
} from "@/types/net-worth";
import FlowsSection from "./_components/flows-section";
import GrowthChartCard from "./_components/growth-chart-card";
import HoldingsSection from "./_components/holdings-section";
import LiabilitiesSection from "./_components/liabilities-section";
import MonthlyFlowCard from "./_components/monthly-flow-card";
import {
  FlowDialog,
  HoldingDialog,
  LiabilityDialog,
  SalaryHistoryDialog,
  SnapshotDialog,
} from "./_components/net-worth-dialogs";
import NetWorthMetrics from "./_components/net-worth-metrics";
import SalaryHistorySection from "./_components/salary-history-section";
import SnapshotsSection from "./_components/snapshots-section";

type WorkspaceTab = "holdings" | "snapshots" | "flows" | "salary";

interface PendingDelete {
  url: string;
  label: string;
  title: string;
  description: string;
}

const HIDE_AMOUNTS_KEY = "dhan-os:hide-amounts";
const LEGACY_HIDE_AMOUNTS_KEY = "dhan-os:net-worth:hide-amounts";

export default function NetWorthPage() {
  const [summary, setSummary] = useState<NetWorthSummary | null>(null);
  const [holdings, setHoldings] = useState<HoldingItem[]>([]);
  const [liabilities, setLiabilities] = useState<LiabilityItem[]>([]);
  const [snapshots, setSnapshots] = useState<NetWorthSnapshotItem[]>([]);
  const [flows, setFlows] = useState<NetWorthFlowItem[]>([]);
  const [salaryHistory, setSalaryHistory] = useState<SalaryHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUnauthorized, setIsUnauthorized] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("holdings");

  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const [holdingDialogOpen, setHoldingDialogOpen] = useState(false);
  const [defaultAssetClass, setDefaultAssetClass] =
    useState<AssetClass>("savings");
  const [editingHolding, setEditingHolding] = useState<HoldingItem | null>(
    null,
  );

  const [liabilityDialogOpen, setLiabilityDialogOpen] = useState(false);
  const [editingLiability, setEditingLiability] =
    useState<LiabilityItem | null>(null);

  const [snapshotDialogOpen, setSnapshotDialogOpen] = useState(false);
  const [snapshotMode, setSnapshotMode] = useState<
    "freeze" | "backfill" | "edit"
  >("freeze");
  const [editingSnapshot, setEditingSnapshot] =
    useState<NetWorthSnapshotItem | null>(null);

  const [flowDialogOpen, setFlowDialogOpen] = useState(false);
  const [defaultFlowDirection, setDefaultFlowDirection] =
    useState<NetWorthFlowDirection>("withdrawal");
  const [editingFlow, setEditingFlow] = useState<NetWorthFlowItem | null>(null);

  const [salaryDialogOpen, setSalaryDialogOpen] = useState(false);
  const [editingSalary, setEditingSalary] = useState<SalaryHistoryItem | null>(
    null,
  );

  useEffect(() => {
    try {
      const saved =
        window.localStorage.getItem(HIDE_AMOUNTS_KEY) ??
        window.localStorage.getItem(LEGACY_HIDE_AMOUNTS_KEY);
      if (saved === "true") setHideAmounts(true);
    } catch {}
    if (window.location.hash === "#salary-history") {
      setActiveTab("salary");
    }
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

  const fetchAll = useCallback(async () => {
    setLoadError(null);
    setIsUnauthorized(false);
    try {
      const [sumRes, holdRes, liabRes, snapRes, flowRes, salRes] =
        await Promise.all([
          fetch("/api/net-worth/summary"),
          fetch("/api/net-worth/holdings"),
          fetch("/api/net-worth/liabilities"),
          fetch("/api/net-worth/snapshots"),
          fetch("/api/net-worth/flows"),
          fetch("/api/net-worth/salary-history"),
        ]);

      if (
        sumRes.status === 401 ||
        holdRes.status === 401 ||
        liabRes.status === 401 ||
        snapRes.status === 401 ||
        flowRes.status === 401 ||
        salRes.status === 401
      ) {
        setIsUnauthorized(true);
        setLoadError("Session expired. Sign in again to view Net Worth.");
        return;
      }

      if (
        !sumRes.ok ||
        !holdRes.ok ||
        !liabRes.ok ||
        !snapRes.ok ||
        !flowRes.ok ||
        !salRes.ok
      ) {
        setLoadError("Could not load Net Worth data. Please try again.");
        return;
      }

      const [sumData, holdData, liabData, snapData, flowData, salData] =
        await Promise.all([
          sumRes.json(),
          holdRes.json(),
          liabRes.json(),
          snapRes.json(),
          flowRes.json(),
          salRes.json(),
        ]);

      setSummary(sumData);
      setHoldings(holdData);
      setLiabilities(liabData);
      setSnapshots(snapData);
      setFlows(flowData);
      setSalaryHistory(salData);
    } catch {
      setLoadError("Network error while loading Net Worth data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openLogFlow = (direction: NetWorthFlowDirection) => {
    setEditingFlow(null);
    setDefaultFlowDirection(direction);
    setFlowDialogOpen(true);
  };

  const openFreeze = () => {
    setEditingSnapshot(null);
    setSnapshotMode("freeze");
    setSnapshotDialogOpen(true);
  };

  const openBackfill = () => {
    setEditingSnapshot(null);
    setSnapshotMode("backfill");
    setSnapshotDialogOpen(true);
  };

  const executeDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    setLoadError(null);
    try {
      const res = await fetch(pendingDelete.url, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLoadError(data.error || `Could not delete ${pendingDelete.label}.`);
        return;
      }
      setPendingDelete(null);
      await fetchAll();
    } catch {
      setLoadError(`Network error while deleting ${pendingDelete.label}.`);
    } finally {
      setIsDeleting(false);
    }
  };

  const tabItems: Array<{
    id: WorkspaceTab;
    label: string;
    count: number;
    hasAlert?: boolean;
  }> = [
    {
      id: "holdings",
      label: "Balance Sheet",
      count: holdings.length + liabilities.length,
      hasAlert: (summary?.staleHoldingsCount ?? 0) > 0,
    },
    { id: "snapshots", label: "Snapshots", count: snapshots.length },
    { id: "flows", label: "Cash Flow", count: flows.length },
    { id: "salary", label: "Salary", count: salaryHistory.length },
  ];

  return (
    <PageWrapper className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            Net Worth
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Balance sheet, monthly savings flow, salary history, and frozen
            snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={toggleHideAmounts}
            aria-pressed={hideAmounts}
            className="min-h-11 rounded-full px-3.5 text-xs font-semibold sm:min-h-9"
          >
            {hideAmounts ? (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{hideAmounts ? "Show" : "Hide"}</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => openLogFlow("withdrawal")}
            className="min-h-11 rounded-full px-3.5 text-xs font-semibold sm:min-h-9"
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Flow</span>
          </Button>

          <Button
            onClick={openFreeze}
            className="min-h-11 rounded-full px-4 text-xs font-semibold sm:min-h-9"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Freeze Month</span>
          </Button>
        </div>
      </div>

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
                onClick={fetchAll}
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

      <NetWorthMetrics
        summary={summary}
        isLoading={isLoading}
        hideAmounts={hideAmounts}
        onInspectStale={() => setActiveTab("holdings")}
      />

      <GrowthChartCard
        snapshots={snapshots}
        summary={summary}
        hideAmounts={hideAmounts}
        isLoading={isLoading}
        onFreeze={openFreeze}
        onBackfill={openBackfill}
      />

      <MonthlyFlowCard
        summary={summary}
        isLoading={isLoading}
        hideAmounts={hideAmounts}
        onLogFlow={openLogFlow}
      />

      <Tabs.Root
        value={activeTab}
        onValueChange={(val) => {
          if (val) setActiveTab(val as WorkspaceTab);
        }}
        className="space-y-5 pt-1"
      >
        <div className="overflow-x-auto border-b border-border/70">
          <Tabs.List
            aria-label="Net worth ledger sections"
            className="inline-flex min-w-full gap-5 sm:min-w-0 sm:gap-6"
          >
            {tabItems.map((tab) => (
              <Tabs.Tab
                key={tab.id}
                value={tab.id}
                className={cn(
                  "relative inline-flex min-h-11 cursor-pointer items-center gap-2 whitespace-nowrap pb-3 text-sm font-medium outline-none transition-colors focus-visible:text-foreground",
                  activeTab === tab.id
                    ? "text-foreground after:absolute after:right-0 after:bottom-0 after:left-0 after:h-0.5 after:rounded-full after:bg-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{tab.label}</span>
                {tab.hasAlert ? (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-amber-500"
                    title="Contains stale holdings"
                  />
                ) : null}
                {!isLoading ? (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                      activeTab === tab.id
                        ? "bg-primary/14 text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {tab.count}
                  </span>
                ) : null}
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </div>

        <Tabs.Panel value="holdings" className="animate-fade-in space-y-5">
          <HoldingsSection
            holdings={holdings}
            isLoading={isLoading}
            hideAmounts={hideAmounts}
            onAdd={(assetClass) => {
              setEditingHolding(null);
              setDefaultAssetClass(assetClass);
              setHoldingDialogOpen(true);
            }}
            onEdit={(item) => {
              setEditingHolding(item);
              setDefaultAssetClass(item.assetClass);
              setHoldingDialogOpen(true);
            }}
            onDelete={(item) =>
              setPendingDelete({
                url: `/api/net-worth/holdings/${item.id}`,
                label: "holding",
                title: "Delete holding?",
                description: hideAmounts
                  ? "This holding will be removed permanently. Frozen snapshots stay unchanged."
                  : `Remove ${item.institution} · ${item.instrument}? Frozen snapshots stay unchanged.`,
              })
            }
          />

          <LiabilitiesSection
            liabilities={liabilities}
            isLoading={isLoading}
            hideAmounts={hideAmounts}
            onAdd={() => {
              setEditingLiability(null);
              setLiabilityDialogOpen(true);
            }}
            onEdit={(item) => {
              setEditingLiability(item);
              setLiabilityDialogOpen(true);
            }}
            onDelete={(item) =>
              setPendingDelete({
                url: `/api/net-worth/liabilities/${item.id}`,
                label: "liability",
                title: "Delete liability?",
                description: hideAmounts
                  ? "This liability will be removed permanently. Frozen snapshots stay unchanged."
                  : `Remove ${item.institution} · ${item.label}? Frozen snapshots stay unchanged.`,
              })
            }
          />
        </Tabs.Panel>

        <Tabs.Panel value="snapshots" className="animate-fade-in">
          <SnapshotsSection
            snapshots={snapshots}
            isLoading={isLoading}
            hideAmounts={hideAmounts}
            onFreeze={openFreeze}
            onBackfill={openBackfill}
            onEdit={(item) => {
              setEditingSnapshot(item);
              setSnapshotMode("edit");
              setSnapshotDialogOpen(true);
            }}
            onDelete={(item) =>
              setPendingDelete({
                url: `/api/net-worth/snapshots/${item.month.slice(0, 7)}`,
                label: "snapshot",
                title: "Delete snapshot?",
                description: `Delete frozen snapshot for ${computeShortMonthLabel(item.month)}? Adjacent diffs will recalculate.`,
              })
            }
          />
        </Tabs.Panel>

        <Tabs.Panel value="flows" className="animate-fade-in">
          <FlowsSection
            flows={flows}
            isLoading={isLoading}
            hideAmounts={hideAmounts}
            onAdd={openLogFlow}
            onEdit={(item) => {
              setEditingFlow(item);
              setDefaultFlowDirection(item.direction);
              setFlowDialogOpen(true);
            }}
            onDelete={(item) =>
              setPendingDelete({
                url: `/api/net-worth/flows/${item.id}`,
                label: item.direction,
                title: `Delete ${item.direction}?`,
                description: hideAmounts
                  ? `Remove this ${item.direction} entry from the log?`
                  : `Remove ${item.direction} "${item.purpose}" from the log?`,
              })
            }
          />
        </Tabs.Panel>

        <Tabs.Panel value="salary" className="animate-fade-in">
          <SalaryHistorySection
            entries={salaryHistory}
            isLoading={isLoading}
            hideAmounts={hideAmounts}
            onAdd={() => {
              setEditingSalary(null);
              setSalaryDialogOpen(true);
            }}
            onEdit={(item) => {
              setEditingSalary(item);
              setSalaryDialogOpen(true);
            }}
            onDelete={(item) =>
              setPendingDelete({
                url: `/api/net-worth/salary-history/${item.id}`,
                label: "salary entry",
                title: "Delete salary entry?",
                description: `Delete salary entry effective ${computeShortMonthLabel(item.effectiveFrom)}?`,
              })
            }
          />
        </Tabs.Panel>
      </Tabs.Root>

      <p className="pb-4 text-[11px] text-muted-foreground">
        Growth figures reflect inflows, withdrawals, and market moves combined.
        Analytical tracking only — not SEBI-registered investment or tax advice.
      </p>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.title ?? ""}
        description={pendingDelete?.description ?? ""}
        isBusy={isDeleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={executeDelete}
      />

      <HoldingDialog
        open={holdingDialogOpen}
        onClose={() => {
          setHoldingDialogOpen(false);
          setEditingHolding(null);
        }}
        defaultAssetClass={defaultAssetClass}
        editing={editingHolding}
        onSaved={fetchAll}
      />

      <LiabilityDialog
        open={liabilityDialogOpen}
        onClose={() => {
          setLiabilityDialogOpen(false);
          setEditingLiability(null);
        }}
        editing={editingLiability}
        onSaved={fetchAll}
      />

      <SnapshotDialog
        open={snapshotDialogOpen}
        onClose={() => {
          setSnapshotDialogOpen(false);
          setEditingSnapshot(null);
        }}
        mode={snapshotMode}
        editing={editingSnapshot}
        summary={summary}
        hideAmounts={hideAmounts}
        onSaved={fetchAll}
      />

      <FlowDialog
        open={flowDialogOpen}
        onClose={() => {
          setFlowDialogOpen(false);
          setEditingFlow(null);
        }}
        defaultDirection={defaultFlowDirection}
        holdings={holdings}
        editing={editingFlow}
        onSaved={fetchAll}
      />

      <SalaryHistoryDialog
        open={salaryDialogOpen}
        onClose={() => {
          setSalaryDialogOpen(false);
          setEditingSalary(null);
        }}
        editing={editingSalary}
        onSaved={fetchAll}
      />
    </PageWrapper>
  );
}
