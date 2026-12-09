"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BillSpotDataPlan } from "@/features/catalog";
import type { PlanDurationFilter, PlanGroupKey } from "./checkout-types";

interface VtuDataPlanSelectorProps {
  selectedProvider: string;
  filteredPlans: BillSpotDataPlan[];
  groupedPlans: Record<PlanGroupKey, BillSpotDataPlan[]>;
  selectedPlan: BillSpotDataPlan | undefined;
  setSelectedPlanId: (id: string) => void;
  planSearch: string;
  setPlanSearch: (q: string) => void;
  planDurationFilter: PlanDurationFilter;
  setPlanDurationFilter: (filter: PlanDurationFilter) => void;
  isLoading: boolean;
}

export function VtuDataPlanSelector({
  selectedProvider,
  filteredPlans,
  groupedPlans,
  selectedPlan,
  setSelectedPlanId,
  planSearch,
  setPlanSearch,
  planDurationFilter,
  setPlanDurationFilter,
  isLoading,
}: VtuDataPlanSelectorProps) {
  const durationTabs = [
    { key: "ALL" as const, label: "All", count: filteredPlans.length },
    { key: "DAILY" as const, label: "Daily", count: groupedPlans.DAILY.length },
    { key: "WEEKLY" as const, label: "Weekly", count: groupedPlans.WEEKLY.length },
    { key: "MONTHLY" as const, label: "Monthly", count: groupedPlans.MONTHLY.length },
    ...(groupedPlans.OTHER.length > 0
      ? [{ key: "OTHER" as const, label: "Other", count: groupedPlans.OTHER.length }]
      : []),
  ];

  const sections: Array<{ key: PlanGroupKey; label: string }> = [
    { key: "DAILY", label: "Daily Plans" },
    { key: "WEEKLY", label: "Weekly Plans" },
    { key: "MONTHLY", label: "Monthly Plans" },
    { key: "OTHER", label: "Other Plans" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          3. Select {selectedProvider.toUpperCase()} Data Plan (
          {filteredPlans.length} plans available)
        </Label>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-ink-muted" />
          <Input
            value={planSearch}
            onChange={(e) => setPlanSearch(e.target.value)}
            placeholder="Search e.g. Monthly, 10GB, Router..."
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="h-14 animate-pulse rounded-xl bg-surface-subtle" />
          <div className="h-14 animate-pulse rounded-xl bg-surface-subtle" />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {durationTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPlanDurationFilter(tab.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  planDurationFilter === tab.key
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-ink-muted hover:text-ink"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>

          <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
            {sections
              .filter(
                (sec) =>
                  (planDurationFilter === "ALL" ||
                    planDurationFilter === sec.key) &&
                  groupedPlans[sec.key].length > 0
              )
              .map((section) => (
                <div key={section.key} className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                    {section.label} ({groupedPlans[section.key].length})
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {groupedPlans[section.key].map((plan) => {
                      const isSelected =
                        selectedPlan?.bill_item_identifier ===
                        plan.bill_item_identifier;
                      return (
                        <button
                          key={plan.bill_item_identifier}
                          type="button"
                          onClick={() =>
                            setSelectedPlanId(plan.bill_item_identifier)
                          }
                          className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                            isSelected
                              ? "border-primary bg-primary/10 ring-1 ring-primary"
                              : "border-border bg-card hover:border-primary/40"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-ink">
                              {plan.name}
                            </p>
                            <p className="text-[10px] font-mono text-ink-muted">
                              {plan.bill_item_identifier}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-bold text-primary">
                              ₦{plan.amount.toLocaleString()}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
