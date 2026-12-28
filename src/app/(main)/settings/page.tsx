"use client";

import { useState } from "react";
import PageWrapper from "@/components/layout/page-wrapper";
import ApiTokensManager from "./_components/api-tokens-manager";
import CategoriesManager from "./_components/categories-manager";
import PaymentMethodsManager from "./_components/payment-methods-manager";

type SettingsTab = "categories" | "payment-methods" | "api-tokens";

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: "categories", label: "Categories" },
  { id: "payment-methods", label: "Payment Methods" },
  { id: "api-tokens", label: "API Tokens" },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("categories");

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
                onClick={() => setActiveTab(tab.id)}
                className={`relative min-h-11 whitespace-nowrap pb-3 text-sm font-semibold transition-colors ${
                  isActive
                    ? "text-foreground after:absolute after:bottom-0 after:left-0 after:h-0.5 after:w-full after:bg-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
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
      ) : (
        <ApiTokensManager />
      )}
    </PageWrapper>
  );
}
