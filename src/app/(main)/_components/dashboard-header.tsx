"use client";

import { Eye, EyeOff, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getTodayIST } from "@/lib/dates";
import { formatMonthDisplay } from "@/lib/formatters";

interface DashboardHeaderProps {
  selectedMonth: string;
  availableMonths: string[];
  onMonthChange: (month: string) => void;
  hideAmounts: boolean;
  onToggleHideAmounts: () => void;
  onOpenQuickAdd: () => void;
}

function getSubtitle(selectedMonth: string): string {
  const today = getTodayIST();
  if (today.slice(0, 7) !== selectedMonth) {
    return "Operating envelope & wealth pulse";
  }
  const [yearStr, monthStr, dayStr] = today.split("-");
  const year = Number.parseInt(yearStr, 10);
  const monthNum = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const daysLeft = Math.max(0, daysInMonth - day);
  if (daysLeft === 0) {
    return "Last day of cycle · Operating envelope & wealth pulse";
  }
  return `${daysLeft} ${daysLeft === 1 ? "day" : "days"} left in cycle · Operating envelope & wealth pulse`;
}

export default function DashboardHeader({
  selectedMonth,
  availableMonths,
  onMonthChange,
  hideAmounts,
  onToggleHideAmounts,
  onOpenQuickAdd,
}: DashboardHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Dashboard
        </h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          {getSubtitle(selectedMonth)}
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          variant="outline"
          onClick={onToggleHideAmounts}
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

        <Select
          value={selectedMonth}
          onValueChange={(val) => {
            if (val) onMonthChange(val);
          }}
        >
          <SelectTrigger
            aria-label="Select budget month"
            className="min-h-11 min-w-40 rounded-full border-border/80 bg-card px-3.5 text-xs font-semibold text-foreground sm:min-h-9"
          >
            <SelectValue>{() => formatMonthDisplay(selectedMonth)}</SelectValue>
          </SelectTrigger>
          <SelectContent align="end">
            {availableMonths.map((month) => (
              <SelectItem key={month} value={month}>
                {formatMonthDisplay(month)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button
          onClick={onOpenQuickAdd}
          className="min-h-11 rounded-full px-4 text-xs font-semibold sm:min-h-9"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Log</span>
        </Button>
      </div>
    </div>
  );
}
