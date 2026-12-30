"use client";

import type * as React from "react";
import { cn } from "@/lib/utils";

export const dialogInputClass =
  "mt-1 min-h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:text-sm";

export const dialogDateInputClass = `${dialogInputClass} tabular-nums dark:[color-scheme:dark]`;

export const dialogSelectTriggerClass =
  "mt-1 h-11 min-h-11 rounded-xl bg-background text-base focus-visible:ring-3 focus-visible:ring-ring/40 sm:h-10 sm:min-h-10 sm:text-sm";

export const dialogTextareaClass = `${dialogInputClass} min-h-20 resize-none`;

interface CurrencyInputProps
  extends Omit<React.ComponentProps<"input">, "type" | "inputMode"> {
  currency?: string;
}

export function CurrencyInput({
  currency = "₹",
  className,
  ...props
}: CurrencyInputProps) {
  return (
    <div className="relative mt-1">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground"
      >
        {currency}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step="0.01"
        className={cn(
          dialogInputClass,
          "mt-0 pl-7 font-medium tabular-nums",
          className,
        )}
        {...props}
      />
    </div>
  );
}
