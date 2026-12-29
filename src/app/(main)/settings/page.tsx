"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import PageWrapper from "@/components/layout/page-wrapper";
import { cn } from "@/lib/utils";
import ApiTokensManager from "./_components/api-tokens-manager";
import CategoriesManager from "./_components/categories-manager";
import PaymentMethodsManager from "./_components/payment-methods-manager";
import SalaryPartitionsManager from "./_components/salary-partitions-manager";

type SettingsTab =
  | "categories"
  | "payment-methods"
  | "salary-partitions"
  | "api-tokens";

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "categories", label: "Categories" },
  { id: "payment-methods", label: "Payment Methods" },
  { id: "salary-partitions", label: "Salary Partitions" },
  { id: "api-tokens", label: "API Tokens" },
];

function isSettingsTab(value: string | null): value is SettingsTab {
  return (
    value === "categories" ||
    value === "payment-methods" ||
    value === "salary-partitions" ||
    value === "api-tokens"
  );
}

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: SettingsTab = isSettingsTab(tabParam)
    ? tabParam
    : "categories";

  const handleSelectTab = (tab: SettingsTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "categories") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const query = params.toString();
    router.replace(query ? `/settings?${query}` : "/settings", {
      scroll: false,
    });
  };

  return (
    <PageWrapper>
      <div className="mb-6 flex items-center overflow-x-auto border-b border-border/80">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="inline-flex gap-4"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.id)}
                className={cn(
                  "relative min-h-11 whitespace-nowrap pb-3 text-sm font-semibold transition-colors",
                  isActive
                    ? "text-foreground after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === "categories" ? (
        <CategoriesManager />
      ) : activeTab === "payment-methods" ? (
        <PaymentMethodsManager />
      ) : activeTab === "salary-partitions" ? (
        <SalaryPartitionsManager />
      ) : (
        <ApiTokensManager />
      )}
    </PageWrapper>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <PageWrapper>
          <div className="h-11 w-full animate-pulse rounded-lg bg-muted" />
          <div className="mt-6 h-64 animate-pulse rounded-2xl bg-muted" />
        </PageWrapper>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
