"use client";

import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface CategoryOption {
  id: number;
  name: string;
  color: string | null;
}

interface PaymentMethodOption {
  id: number;
  name: string;
  kind: string;
}

interface TransactionFiltersProps {
  categories: CategoryOption[];
  paymentMethods: PaymentMethodOption[];
  selectedCategory: number | null;
  onSelectCategory: (id: number | null) => void;
  selectedMethod: number | null;
  onSelectMethod: (id: number | null) => void;
  selectedType: "all" | "fixed" | "variable";
  onSelectType: (type: "all" | "fixed" | "variable") => void;
  onResetFilters: () => void;
  activePopoverFiltersCount: number;
}

export default function TransactionFilters({
  categories,
  paymentMethods,
  selectedCategory,
  onSelectCategory,
  selectedMethod,
  onSelectMethod,
  selectedType,
  onSelectType,
  onResetFilters,
  activePopoverFiltersCount,
}: TransactionFiltersProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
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

  return (
    <div className="relative inline-block" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
          activePopoverFiltersCount > 0
            ? "border-primary/40 bg-primary/10 text-foreground"
            : "border-border/80 bg-background text-foreground hover:bg-muted/60"
        }`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <SlidersHorizontal
          className="h-3.5 w-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <span>Filters</span>
        {activePopoverFiltersCount > 0 && (
          <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
            {activePopoverFiltersCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-border/80 bg-popover p-4 text-popover-foreground shadow-xl">
          <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
            <span className="text-xs font-semibold text-foreground">
              Filters
            </span>
            {activePopoverFiltersCount > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                className="cursor-pointer text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="mt-3.5 space-y-4">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Expense type
              </span>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                {(["all", "fixed", "variable"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onSelectType(type)}
                    className={`cursor-pointer rounded-lg py-1.5 text-center text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                      selectedType === type
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-category-select"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Category
              </label>
              <div className="relative">
                <select
                  id="filter-category-select"
                  value={selectedCategory ?? ""}
                  onChange={(e) =>
                    onSelectCategory(
                      e.target.value
                        ? Number.parseInt(e.target.value, 10)
                        : null,
                    )
                  }
                  className="h-9 w-full cursor-pointer appearance-none rounded-xl border border-input bg-background pl-3 pr-8 text-xs text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-payment-method-select"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Payment method
              </label>
              <div className="relative">
                <select
                  id="filter-payment-method-select"
                  value={selectedMethod ?? ""}
                  onChange={(e) =>
                    onSelectMethod(
                      e.target.value
                        ? Number.parseInt(e.target.value, 10)
                        : null,
                    )
                  }
                  className="h-9 w-full cursor-pointer appearance-none rounded-xl border border-input bg-background pl-3 pr-8 text-xs text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
                >
                  <option value="">All payment methods</option>
                  {paymentMethods.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.kind.toUpperCase()})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
