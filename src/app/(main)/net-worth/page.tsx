"use client";

import { ArrowUpRight, CalendarPlus, Eye, EyeOff, History } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import PageWrapper from "@/components/layout/page-wrapper";
import { computeShortMonthLabel } from "@/lib/net-worth";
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

export default function NetWorthPage() {
  const [summary, setSummary] = useState<NetWorthSummary | null>(null);
  const [holdings, setHoldings] = useState<HoldingItem[]>([]);
  const [liabilities, setLiabilities] = useState<LiabilityItem[]>([]);
  const [snapshots, setSnapshots] = useState<NetWorthSnapshotItem[]>([]);
  const [flows, setFlows] = useState<NetWorthFlowItem[]>([]);
  const [salaryHistory, setSalaryHistory] = useState<SalaryHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hideAmounts, setHideAmounts] = useState(false);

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

  const fetchAll = useCallback(async () => {
    setLoadError(null);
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

  const runDelete = async (url: string, label: string) => {
    setLoadError(null);
    try {
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setLoadError(data.error || `Could not delete ${label}.`);
        return;
      }
      await fetchAll();
    } catch {
      setLoadError(`Network error while deleting ${label}.`);
    }
  };

  const handleDeleteHolding = async (item: HoldingItem) => {
    if (
      !window.confirm(
        hideAmounts
          ? "Delete this holding?"
          : `Delete holding ${item.institution} · ${item.instrument}?`,
      )
    ) {
      return;
    }
    await runDelete(`/api/net-worth/holdings/${item.id}`, "holding");
  };

  const handleDeleteLiability = async (item: LiabilityItem) => {
    if (
      !window.confirm(
        hideAmounts
          ? "Delete this liability?"
          : `Delete liability ${item.institution} · ${item.label}?`,
      )
    ) {
      return;
    }
    await runDelete(`/api/net-worth/liabilities/${item.id}`, "liability");
  };

  const handleDeleteSnapshot = async (item: NetWorthSnapshotItem) => {
    if (
      !window.confirm(
        `Delete snapshot for ${computeShortMonthLabel(item.month)}?`,
      )
    ) {
      return;
    }
    await runDelete(
      `/api/net-worth/snapshots/${item.month.slice(0, 7)}`,
      "snapshot",
    );
  };

  const handleDeleteFlow = async (item: NetWorthFlowItem) => {
    if (!window.confirm(`Delete ${item.direction} "${item.purpose}"?`)) {
      return;
    }
    await runDelete(`/api/net-worth/flows/${item.id}`, item.direction);
  };

  const handleDeleteSalary = async (item: SalaryHistoryItem) => {
    if (
      !window.confirm(
        `Delete salary entry for ${computeShortMonthLabel(item.effectiveFrom)}?`,
      )
    ) {
      return;
    }
    await runDelete(`/api/net-worth/salary-history/${item.id}`, "salary entry");
  };

  return (
    <PageWrapper className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Net Worth
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Track balances, liabilities (excl. unpaid CC bills), salary history,
            monthly savings flow, and frozen snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHideAmounts((prev) => !prev)}
            aria-pressed={hideAmounts}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted sm:min-h-9"
          >
            {hideAmounts ? (
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{hideAmounts ? "Show Amounts" : "Hide Amounts"}</span>
          </button>

          <button
            type="button"
            onClick={() => openLogFlow("withdrawal")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted sm:min-h-9"
          >
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Flow</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingSnapshot(null);
              setSnapshotMode("backfill");
              setSnapshotDialogOpen(true);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border/80 bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted sm:min-h-9"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Backfill</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingSnapshot(null);
              setSnapshotMode("freeze");
              setSnapshotDialogOpen(true);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-2xs transition-opacity hover:opacity-95 sm:min-h-9"
          >
            <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Freeze Month</span>
          </button>
        </div>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          {loadError}
        </div>
      ) : null}

      <NetWorthMetrics
        summary={summary}
        isLoading={isLoading}
        hideAmounts={hideAmounts}
      />

      <MonthlyFlowCard
        summary={summary}
        isLoading={isLoading}
        hideAmounts={hideAmounts}
        onLogFlow={openLogFlow}
      />

      <GrowthChartCard
        snapshots={snapshots}
        summary={summary}
        hideAmounts={hideAmounts}
        isLoading={isLoading}
      />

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
        onDelete={handleDeleteSalary}
      />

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
        onDelete={handleDeleteHolding}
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
        onDelete={handleDeleteLiability}
      />

      <SnapshotsSection
        snapshots={snapshots}
        isLoading={isLoading}
        hideAmounts={hideAmounts}
        onFreeze={() => {
          setEditingSnapshot(null);
          setSnapshotMode("freeze");
          setSnapshotDialogOpen(true);
        }}
        onBackfill={() => {
          setEditingSnapshot(null);
          setSnapshotMode("backfill");
          setSnapshotDialogOpen(true);
        }}
        onEdit={(item) => {
          setEditingSnapshot(item);
          setSnapshotMode("edit");
          setSnapshotDialogOpen(true);
        }}
        onDelete={handleDeleteSnapshot}
      />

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
        onDelete={handleDeleteFlow}
      />

      <p className="pb-4 text-[11px] text-muted-foreground">
        Growth figures reflect inflows, withdrawals, and market moves combined.
        Analytical tracking only — not SEBI-registered investment or tax advice.
      </p>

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
