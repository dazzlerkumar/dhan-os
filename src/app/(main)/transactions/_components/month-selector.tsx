"use client";

import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatMonthDisplay, getCurrentMonth } from "@/lib/formatters";

interface MonthSelectorProps {
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
}

function shiftMonth(month: string, delta: number): string {
  const [yearStr, monthStr] = month.split("-");
  const year = Number.parseInt(yearStr, 10);
  const monthIdx = Number.parseInt(monthStr, 10) - 1;
  const shifted = new Date(year, monthIdx + delta, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, "0")}`;
}

export default function MonthSelector({
  selectedMonth,
  onSelectMonth,
}: MonthSelectorProps) {
  const [months, setMonths] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const currentMonth = getCurrentMonth();

  useEffect(() => {
    async function loadMonths() {
      try {
        const res = await fetch("/api/transactions/months");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.months) && data.months.length > 0) {
            setMonths(data.months);
            return;
          }
        }
      } catch {}
      setMonths([currentMonth]);
    }
    loadMonths();
  }, [currentMonth]);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const monthOptions = months.includes(selectedMonth)
    ? months
    : [selectedMonth, ...months].sort((a, b) => b.localeCompare(a));

  return (
    <div
      className="relative inline-flex items-center rounded-xl border border-border/80 bg-card shadow-xs"
      ref={dropdownRef}
    >
      <button
        type="button"
        onClick={() => onSelectMonth(shiftMonth(selectedMonth, -1))}
        aria-label="Previous month"
        className="inline-flex h-9 w-8 cursor-pointer items-center justify-center rounded-l-xl text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex h-9 min-w-[152px] cursor-pointer items-center justify-center gap-1.5 border-x border-border/60 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <Calendar
          className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
        <span className="whitespace-nowrap">
          {formatMonthDisplay(selectedMonth)}
        </span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-muted-foreground transition-transform duration-150 motion-reduce:transition-none ${
            isOpen ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        onClick={() => onSelectMonth(shiftMonth(selectedMonth, 1))}
        aria-label="Next month"
        className="inline-flex h-9 w-8 cursor-pointer items-center justify-center rounded-r-xl text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Select month"
          className="absolute right-0 top-full z-50 mt-1.5 max-h-64 w-56 overflow-y-auto rounded-xl border border-border/80 bg-popover p-1 text-popover-foreground shadow-lg"
        >
          {monthOptions.map((m) => {
            const isSelected = m === selectedMonth;
            const isThisMonth = m === currentMonth;
            return (
              <button
                key={m}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onSelectMonth(m);
                  setIsOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                  isSelected
                    ? "bg-primary/15 text-foreground"
                    : "text-foreground hover:bg-muted/70"
                }`}
              >
                <span>{formatMonthDisplay(m)}</span>
                {isThisMonth && (
                  <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    Current
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
