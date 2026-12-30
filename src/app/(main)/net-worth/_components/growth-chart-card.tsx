"use client";

import { CalendarPlus, History } from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type {
  AssetClass,
  NetWorthSnapshotItem,
  NetWorthSummary,
} from "@/types/net-worth";

interface GrowthChartCardProps {
  snapshots: NetWorthSnapshotItem[];
  summary: NetWorthSummary | null;
  hideAmounts: boolean;
  isLoading: boolean;
  onFreeze: () => void;
  onBackfill: () => void;
}

type RangeKey = "6m" | "1y" | "all";

const RANGE_OPTIONS: Array<{ key: RangeKey; label: string }> = [
  { key: "6m", label: "6M" },
  { key: "1y", label: "1Y" },
  { key: "all", label: "All" },
];

const CHART_COLOR_MAP: Record<AssetClass, string> = {
  savings: "var(--chart-3)",
  fd_rd: "var(--chart-5)",
  mutual_fund: "var(--chart-1)",
  stock: "var(--chart-2)",
};

function formatCompactINR(val: number): string {
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${Math.round(abs / 1000)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: {
      label: string;
      netWorth: number;
      grossAssets: number;
      liabilities: number;
    };
  }>;
  hideAmounts: boolean;
}

function GrowthTooltip({ active, payload, hideAmounts }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="min-w-44 rounded-xl border border-border/80 bg-popover/95 p-3 text-xs text-popover-foreground shadow-lg backdrop-blur-sm">
      <p className="mb-2 font-semibold text-foreground">{point.label}</p>
      <div className="space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Net Worth</span>
          <span className="font-semibold text-foreground">
            {hideAmounts
              ? "₹••••••"
              : formatCurrency(point.netWorth, { showDecimals: false })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Gross Assets</span>
          <span className="text-foreground">
            {hideAmounts
              ? "₹••••••"
              : formatCurrency(point.grossAssets, { showDecimals: false })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-1.5">
          <span className="text-muted-foreground">Liabilities</span>
          <span
            className={
              point.liabilities > 0
                ? "text-destructive"
                : "text-muted-foreground"
            }
          >
            {hideAmounts
              ? "₹••••••"
              : formatCurrency(point.liabilities, { showDecimals: false })}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function GrowthChartCard({
  snapshots,
  summary,
  hideAmounts,
  isLoading,
  onFreeze,
  onBackfill,
}: GrowthChartCardProps) {
  const [range, setRange] = useState<RangeKey>("all");
  const [hoveredAsset, setHoveredAsset] = useState<AssetClass | null>(null);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="h-[22rem] animate-pulse rounded-3xl border border-border/70 bg-card lg:col-span-8" />
        <div className="h-[22rem] animate-pulse rounded-3xl border border-border/70 bg-card lg:col-span-4" />
      </div>
    );
  }

  const sortedSnapshots = [...snapshots].sort((a, b) =>
    a.month.localeCompare(b.month),
  );
  const sliced =
    range === "6m"
      ? sortedSnapshots.slice(-6)
      : range === "1y"
        ? sortedSnapshots.slice(-12)
        : sortedSnapshots;

  const chartData = sliced.map((s) => ({
    month: s.month,
    label: computeShortMonthLabel(s.month),
    netWorth: Number(s.netWorth),
    grossAssets: Number(s.total),
    liabilities: Number(s.liabilitiesTotal),
  }));

  const firstPoint = chartData[0];
  const lastPoint = chartData[chartData.length - 1];
  const rangeDelta =
    firstPoint && lastPoint && chartData.length >= 2
      ? lastPoint.netWorth - firstPoint.netWorth
      : null;

  const allocations = summary?.allocations ?? [];
  const totalGrossNum = Number(summary?.grossAssets ?? 0);

  return (
    <div
      className="animate-nw-rise grid grid-cols-1 gap-4 lg:grid-cols-12"
      style={{ animationDelay: "60ms" }}
    >
      <section className="flex flex-col rounded-3xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6 lg:col-span-8">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Net Worth Growth
              </h2>
              {rangeDelta !== null && !hideAmounts ? (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
                    rangeDelta >= 0
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "bg-destructive/12 text-destructive",
                  )}
                >
                  {rangeDelta >= 0 ? "+" : ""}
                  {formatCompactINR(rangeDelta)} in range
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Frozen snapshots — inflows + market moves combined (not XIRR)
            </p>
          </div>

          {sortedSnapshots.length >= 2 ? (
            <div className="inline-flex items-center rounded-full border border-border/80 bg-background/80 p-0.5">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={range === opt.key}
                  onClick={() => setRange(opt.key)}
                  className={cn(
                    "min-h-8 cursor-pointer rounded-full px-3 text-xs font-medium transition-colors",
                    range === opt.key
                      ? "bg-foreground text-background shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {chartData.length === 0 ? (
          <div className="flex min-h-60 flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-8 text-center">
            <div className="max-w-sm space-y-1">
              <p className="text-sm font-medium text-foreground">
                No snapshots frozen yet
              </p>
              <p className="text-xs text-muted-foreground">
                Freeze this month or backfill past months to plot your wealth
                trajectory.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" size="sm" onClick={onBackfill}>
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                Backfill Month
              </Button>
              <Button size="sm" onClick={onFreeze}>
                <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Freeze Month
              </Button>
            </div>
          </div>
        ) : chartData.length === 1 && firstPoint ? (
          <div className="flex min-h-60 flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-8 text-center">
            <span className="text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
              Baseline · {firstPoint.label}
            </span>
            <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
              {hideAmounts
                ? "₹••••••"
                : formatCurrency(firstPoint.netWorth, { showDecimals: false })}
            </p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Add one more snapshot (freeze next month or backfill history) to
              draw your growth curve.
            </p>
            <Button variant="outline" size="sm" onClick={onBackfill}>
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Backfill Previous Month
            </Button>
          </div>
        ) : (
          <div className="h-64 w-full min-w-0 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="nwGrowthGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0.01}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border)"
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  dy={6}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  width={hideAmounts ? 46 : 74}
                  tickFormatter={(val: number) =>
                    hideAmounts ? "•••" : formatCompactINR(val)
                  }
                />
                <Tooltip
                  cursor={{
                    stroke: "var(--muted-foreground)",
                    strokeDasharray: "4 4",
                    strokeWidth: 1,
                  }}
                  content={<GrowthTooltip hideAmounts={hideAmounts} />}
                />
                <Area
                  type="monotone"
                  dataKey="netWorth"
                  stroke="var(--chart-1)"
                  strokeWidth={2.5}
                  fill="url(#nwGrowthGradient)"
                  dot={{ r: 3, fill: "var(--chart-1)", strokeWidth: 0 }}
                  activeDot={{
                    r: 5.5,
                    fill: "var(--chart-1)",
                    stroke: "var(--card)",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="flex flex-col rounded-3xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6 lg:col-span-4">
        <div className="mb-4 flex items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Asset Mix
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Share of gross assets
            </p>
          </div>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {hideAmounts ? "₹••••••" : formatCompactINR(totalGrossNum)}
          </span>
        </div>

        <fieldset
          aria-label="Asset allocation breakdown"
          className="m-0 mb-5 flex h-3 w-full min-w-0 gap-0.5 overflow-hidden rounded-full border-0 bg-muted p-0.5"
        >
          {totalGrossNum > 0 ? (
            allocations.map((item) => {
              const pct = item.pct ?? 0;
              if (pct <= 0) return null;
              const isDimmed =
                hoveredAsset !== null && hoveredAsset !== item.assetClass;
              return (
                <button
                  key={item.assetClass}
                  type="button"
                  onMouseEnter={() => setHoveredAsset(item.assetClass)}
                  onMouseLeave={() => setHoveredAsset(null)}
                  onFocus={() => setHoveredAsset(item.assetClass)}
                  onBlur={() => setHoveredAsset(null)}
                  aria-label={`${item.label}: ${pct.toFixed(1)}%`}
                  className="h-full cursor-pointer border-0 p-0 first:rounded-l-full last:rounded-r-full transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: CHART_COLOR_MAP[item.assetClass],
                    opacity: isDimmed ? 0.25 : 1,
                  }}
                />
              );
            })
          ) : (
            <div className="h-full w-full rounded-full bg-muted" />
          )}
        </fieldset>

        <ul className="flex-1 divide-y divide-border/50">
          {allocations.map((item) => {
            const barColor = CHART_COLOR_MAP[item.assetClass];
            const isDimmed =
              hoveredAsset !== null && hoveredAsset !== item.assetClass;
            return (
              <li
                key={item.assetClass}
                onMouseEnter={() => setHoveredAsset(item.assetClass)}
                onMouseLeave={() => setHoveredAsset(null)}
                className={cn(
                  "flex items-center justify-between gap-2 py-2.5 text-sm transition-opacity duration-150",
                  isDimmed ? "opacity-40" : "opacity-100",
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: barColor }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium text-foreground">
                    {item.label}
                  </span>
                </div>
                <div className="flex shrink-0 items-baseline gap-2.5 tabular-nums">
                  <span className="text-xs font-semibold text-foreground sm:text-sm">
                    {hideAmounts
                      ? "₹••••"
                      : formatCurrency(item.total, { showDecimals: false })}
                  </span>
                  <span className="w-11 text-right text-xs text-muted-foreground">
                    {item.pct !== null ? `${item.pct.toFixed(1)}%` : "—"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3.5 text-xs text-muted-foreground tabular-nums">
          <span>After liabilities</span>
          <span className="text-sm font-semibold text-foreground">
            {hideAmounts
              ? "₹••••••"
              : formatCurrency(summary?.netWorth ?? "0", {
                  showDecimals: false,
                })}
          </span>
        </div>
      </section>
    </div>
  );
}
