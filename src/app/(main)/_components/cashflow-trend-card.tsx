"use client";

import { EyeOff, TrendingUp } from "lucide-react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import pathsConfig from "@/app/config/route-paths";
import { formatCurrency } from "@/lib/formatters";
import { computeShortMonthLabel } from "@/lib/net-worth";
import { cn } from "@/lib/utils";
import type { NetWorthSnapshotItem } from "@/types/net-worth";
import type { CashflowTrendResponse } from "@/types/transactions";

interface CashflowTrendCardProps {
  trend: CashflowTrendResponse | null;
  snapshots: NetWorthSnapshotItem[];
  windowMonths: 6 | 12;
  onWindowChange: (months: 6 | 12) => void;
  isLoading: boolean;
  hideAmounts: boolean;
}

interface TrendDatum {
  month: string;
  label: string;
  fixed: number;
  variable: number;
  total: number;
  available: number;
  cashbacks: number;
  investTotal: number;
  remaining: number;
}

function formatCompactINR(val: number): string {
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${Math.round(abs / 1000)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

interface CashflowTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TrendDatum }>;
  hideAmounts: boolean;
}

function CashflowTooltip({
  active,
  payload,
  hideAmounts,
}: CashflowTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  const mask = "₹••••••";

  return (
    <div className="min-w-52 rounded-xl border border-border/80 bg-popover/95 p-3 text-xs text-popover-foreground shadow-lg backdrop-blur-sm">
      <p className="mb-2 font-semibold text-foreground">{point.label}</p>
      <div className="space-y-1.5 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans text-muted-foreground">
            <span className="h-2 w-2 rounded-xs bg-chart-1" />
            Fixed
          </span>
          <span>
            {hideAmounts
              ? mask
              : formatCurrency(point.fixed, { showDecimals: false })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans text-muted-foreground">
            <span className="h-2 w-2 rounded-xs bg-chart-2" />
            Variable
          </span>
          <span>
            {hideAmounts
              ? mask
              : formatCurrency(point.variable, { showDecimals: false })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-1.5">
          <span className="font-sans text-muted-foreground">Total spent</span>
          <span className="font-semibold">
            {hideAmounts
              ? mask
              : formatCurrency(point.total, { showDecimals: false })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="font-sans text-muted-foreground">
            Envelope (current base)
          </span>
          <span>
            {hideAmounts
              ? mask
              : formatCurrency(point.available, { showDecimals: false })}
          </span>
        </div>
        {point.cashbacks > 0 ? (
          <div className="flex items-center justify-between gap-4">
            <span className="font-sans text-muted-foreground">Cashbacks</span>
            <span className="text-emerald-700 dark:text-chart-3">
              +
              {hideAmounts
                ? mask
                : formatCurrency(point.cashbacks, { showDecimals: false })}
            </span>
          </div>
        ) : null}
        <div className="flex items-center justify-between gap-4 border-t border-border/60 pt-1.5">
          <span className="font-sans text-muted-foreground">Remaining</span>
          <span
            className={cn(
              "font-semibold",
              hideAmounts
                ? "text-foreground"
                : point.remaining >= 0
                  ? "text-emerald-700 dark:text-chart-3"
                  : "text-destructive",
            )}
          >
            {hideAmounts
              ? mask
              : `${point.remaining > 0 ? "+" : ""}${formatCurrency(point.remaining, { showDecimals: false })}`}
          </span>
        </div>
        {point.investTotal > 0 ? (
          <p className="pt-1 font-sans text-[11px] text-muted-foreground">
            Invest logged separately:{" "}
            <span className="font-mono">
              {hideAmounts
                ? mask
                : formatCurrency(point.investTotal, { showDecimals: false })}
            </span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

interface RoundedBarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  payload?: TrendDatum;
}

function FixedBarShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill = "var(--chart-1)",
  payload,
}: RoundedBarShapeProps) {
  if (height <= 0 || width <= 0) return null;
  const roundTop = (payload?.variable ?? 0) <= 0;
  const r = roundTop ? Math.min(5, width / 2, height) : 0;
  if (r === 0) {
    return (
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill={fill}
        stroke="var(--card)"
        strokeWidth={1.5}
      />
    );
  }
  const d = `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
  return <path d={d} fill={fill} stroke="var(--card)" strokeWidth={1.5} />;
}

function VariableBarShape({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill = "var(--chart-2)",
}: RoundedBarShapeProps) {
  if (height <= 0 || width <= 0) return null;
  const r = Math.min(5, width / 2, height);
  const d = `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
  return <path d={d} fill={fill} stroke="var(--card)" strokeWidth={1.5} />;
}

export default function CashflowTrendCard({
  trend,
  snapshots,
  windowMonths,
  onWindowChange,
  isLoading,
  hideAmounts,
}: CashflowTrendCardProps) {
  if (isLoading) {
    return (
      <section className="h-[26rem] animate-pulse rounded-2xl border border-border/80 bg-card p-6" />
    );
  }

  const points: TrendDatum[] = (trend?.points ?? []).map((p) => ({
    month: p.month,
    label: p.label.replace(/\s20(\d{2})$/, " '$1"),
    fixed: Number.parseFloat(p.fixedExpenses) || 0,
    variable: Number.parseFloat(p.variableExpenses) || 0,
    total: Number.parseFloat(p.totalExpenses) || 0,
    available: Number.parseFloat(p.available) || 0,
    cashbacks: Number.parseFloat(p.cashbacks) || 0,
    investTotal: Number.parseFloat(p.investTotal) || 0,
    remaining: Number.parseFloat(p.remaining) || 0,
  }));

  const hasAnySpend = points.some((p) => p.total > 0);
  const windowMonthKeys = new Set(points.map((p) => p.month));

  const sparklineData = [...snapshots]
    .filter((s) => windowMonthKeys.has(s.month.slice(0, 7)))
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((s) => ({
      month: s.month.slice(0, 7),
      label: computeShortMonthLabel(s.month),
      netWorth: Number.parseFloat(s.netWorth) || 0,
    }));

  const firstNw = sparklineData[0];
  const lastNw = sparklineData[sparklineData.length - 1];
  const nwDelta =
    firstNw && lastNw && sparklineData.length >= 2
      ? lastNw.netWorth - firstNw.netWorth
      : null;

  return (
    <section className="flex h-full flex-col rounded-2xl border border-border/80 bg-card p-5 shadow-2xs sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Cashflow Trend
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Fixed &amp; variable spend vs current expense envelope
          </p>
        </div>

        <div className="inline-flex items-center rounded-full border border-border/80 bg-background/80 p-0.5">
          {([6, 12] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={windowMonths === option}
              onClick={() => onWindowChange(option)}
              className={cn(
                "min-h-9 cursor-pointer rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-8",
                windowMonths === option
                  ? "bg-foreground text-background shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option}M
            </button>
          ))}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-foreground/70">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-chart-1" />
          Fixed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-xs bg-chart-2" />
          Variable
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-3.5 border-t-2 border-dashed border-muted-foreground" />
          Envelope
        </span>
      </div>

      {!hasAnySpend ? (
        <div className="flex min-h-56 flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-8 text-center">
          <p className="text-sm font-medium text-foreground">
            No expenses logged in this window
          </p>
          <p className="max-w-xs text-xs text-muted-foreground">
            Log transactions to compare fixed and variable burn against your
            expense envelope.
          </p>
        </div>
      ) : hideAmounts ? (
        <div className="flex min-h-56 flex-1 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/70 bg-muted/15 px-6 py-8 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <p className="text-sm font-medium text-foreground">Amounts hidden</p>
          <p className="text-xs text-muted-foreground">
            Chart bars and envelope curve masked for privacy.
          </p>
        </div>
      ) : (
        <div className="h-56 w-full min-w-0 sm:h-60">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={points}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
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
                width={62}
                tickFormatter={(val: number) => formatCompactINR(val)}
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.35 }}
                content={<CashflowTooltip hideAmounts={hideAmounts} />}
              />
              <Bar
                dataKey="fixed"
                stackId="spend"
                fill="var(--chart-1)"
                shape={<FixedBarShape />}
                maxBarSize={32}
              />
              <Bar
                dataKey="variable"
                stackId="spend"
                fill="var(--chart-2)"
                shape={<VariableBarShape />}
                maxBarSize={32}
              />
              <Line
                type="monotone"
                dataKey="available"
                stroke="var(--muted-foreground)"
                strokeWidth={1.75}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{
                  r: 4,
                  fill: "var(--foreground)",
                  stroke: "var(--card)",
                  strokeWidth: 2,
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <TrendingUp
              className="h-3.5 w-3.5 text-chart-3"
              aria-hidden="true"
            />
            <span className="text-xs font-medium text-foreground">
              Net Worth Snapshots ({windowMonths}M)
            </span>
            {nwDelta !== null && !hideAmounts ? (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums",
                  nwDelta >= 0
                    ? "bg-chart-3/14 text-emerald-700 dark:text-chart-3"
                    : "bg-destructive/12 text-destructive",
                )}
              >
                {nwDelta >= 0 ? "+" : ""}
                {formatCompactINR(nwDelta)}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {sparklineData.length >= 2 && lastNw
              ? hideAmounts
                ? "Frozen monthly trajectory masked"
                : `Latest frozen: ${formatCurrency(lastNw.netWorth, { showDecimals: false })} (${lastNw.label})`
              : "Freeze 2+ monthly snapshots to plot wealth trajectory"}
          </p>
        </div>

        {sparklineData.length >= 2 && !hideAmounts ? (
          <Link
            href={pathsConfig.main.netWorth}
            aria-label="View full net worth growth chart"
            className="h-12 w-full shrink-0 sm:w-44"
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={sparklineData}
                margin={{ top: 4, right: 2, left: 2, bottom: 2 }}
              >
                <defs>
                  <linearGradient
                    id="dashNwSparkGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="5%"
                      stopColor="var(--chart-3)"
                      stopOpacity={0.32}
                    />
                    <stop
                      offset="95%"
                      stopColor="var(--chart-3)"
                      stopOpacity={0.0}
                    />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="netWorth"
                  stroke="var(--chart-3)"
                  strokeWidth={2}
                  fill="url(#dashNwSparkGrad)"
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Link>
        ) : sparklineData.length >= 2 && hideAmounts ? (
          <Link
            href={pathsConfig.main.netWorth}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-dashed border-border/70 px-4 text-xs text-muted-foreground hover:text-foreground sm:w-44"
          >
            Sparkline hidden
          </Link>
        ) : (
          <Link
            href={pathsConfig.main.netWorth}
            className="text-xs font-medium text-primary hover:underline"
          >
            Open Net Worth
          </Link>
        )}
      </div>
    </section>
  );
}
