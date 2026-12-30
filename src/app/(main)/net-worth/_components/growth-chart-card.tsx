"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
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
}

const CHART_COLOR_MAP: Record<AssetClass, string> = {
  savings: "var(--chart-3)",
  fd_rd: "var(--chart-5)",
  mutual_fund: "var(--chart-1)",
  stock: "var(--chart-2)",
};

export default function GrowthChartCard({
  snapshots,
  summary,
  hideAmounts,
  isLoading,
}: GrowthChartCardProps) {
  const chartData = [...snapshots]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((s) => ({
      month: s.month,
      label: computeShortMonthLabel(s.month),
      netWorth: Number(s.netWorth),
      grossAssets: Number(s.total),
      liabilities: Number(s.liabilitiesTotal),
    }));

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="h-80 animate-pulse rounded-2xl border border-border/70 bg-card lg:col-span-2" />
        <div className="h-80 animate-pulse rounded-2xl border border-border/70 bg-card" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <section className="flex flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-2xs lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Net Worth Growth
            </h2>
            <p className="text-xs text-muted-foreground">
              Frozen monthly snapshots (inflows + market moves, not XIRR)
            </p>
          </div>
          {chartData.length > 0 ? (
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {chartData.length} {chartData.length === 1 ? "month" : "months"}
            </span>
          ) : null}
        </div>

        {chartData.length === 0 ? (
          <div className="flex flex-1 min-h-56 items-center justify-center rounded-xl border border-dashed border-border/80 bg-muted/20 px-4 text-center">
            <p className="max-w-sm text-xs text-muted-foreground">
              No monthly snapshots yet. Use <strong>Freeze Month</strong> or{" "}
              <strong>Backfill Month</strong> to plot your growth curve.
            </p>
          </div>
        ) : (
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="nwGrowthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0.28}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--chart-1)"
                      stopOpacity={0.02}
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
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  width={hideAmounts ? 48 : 74}
                  tickFormatter={(val: number) =>
                    hideAmounts
                      ? "•••"
                      : Math.abs(val) >= 100000
                        ? `₹${(val / 100000).toFixed(1)}L`
                        : `₹${Math.round(val / 1000)}k`
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--popover)",
                    borderColor: "var(--border)",
                    borderRadius: "12px",
                    color: "var(--popover-foreground)",
                    fontSize: "12px",
                  }}
                  formatter={(value) => {
                    if (hideAmounts) return ["₹••••••", "Net Worth"];
                    const num = Number(value ?? 0);
                    return [
                      formatCurrency(num, { showDecimals: false }),
                      "Net Worth",
                    ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="netWorth"
                  stroke="var(--chart-1)"
                  strokeWidth={2.5}
                  fill="url(#nwGrowthFill)"
                  dot={{ r: 3.5, fill: "var(--chart-1)", strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: "var(--chart-1)" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <section className="flex flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-2xs">
        <div className="mb-4">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Asset Breakdown
          </h2>
          <p className="text-xs text-muted-foreground">
            Live allocation across gross assets
          </p>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-4">
          <div className="space-y-3.5">
            {(summary?.allocations ?? []).map((item) => {
              const barColor = CHART_COLOR_MAP[item.assetClass];
              const pct = item.pct ?? 0;
              return (
                <div key={item.assetClass} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: barColor }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-foreground">
                        {item.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                      <span className="font-semibold text-foreground">
                        {hideAmounts
                          ? "₹••••••"
                          : formatCurrency(item.total, { showDecimals: false })}
                      </span>
                      <span className="w-11 text-right text-muted-foreground">
                        {item.pct !== null ? `${item.pct.toFixed(1)}%` : "—"}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, pct))}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Gross Assets</span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {hideAmounts
                  ? "₹••••••"
                  : formatCurrency(summary?.grossAssets ?? "0", {
                      showDecimals: false,
                    })}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-muted-foreground">
              <span>Liabilities</span>
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {hideAmounts
                  ? "₹••••••"
                  : `-${formatCurrency(summary?.liabilitiesTotal ?? "0", { showDecimals: false })}`}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-border/70 pt-2 text-sm font-semibold text-foreground">
              <span>Net Worth</span>
              <span className="font-mono tabular-nums">
                {hideAmounts
                  ? "₹••••••"
                  : formatCurrency(summary?.netWorth ?? "0", {
                      showDecimals: false,
                    })}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
