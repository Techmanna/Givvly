"use client";

import * as React from "react";
import { Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CatalogFilters } from "../types";
import { MAIN_COLLECTIONS } from "../categories";

export type FilterBarProps = {
  filters: CatalogFilters;
  onChange: (next: CatalogFilters) => void;
};

const OCCASIONS = [
  { value: "ALL", label: "All Occasions" },
  { value: "BIRTHDAY", label: "Birthday" },
  { value: "WEDDING", label: "Wedding" },
  { value: "ANNIVERSARY", label: "Anniversary" },
  { value: "CORPORATE", label: "Corporate" },
  { value: "BRIDAL_SHOWER", label: "Bridal Shower" },
  { value: "BABY_SHOWER", label: "Baby Shower" },
  { value: "GRADUATION", label: "Graduation" },
  { value: "HOUSEWARMING", label: "Housewarming" },
  { value: "PROMOTION", label: "Promotion" },
  { value: "CONGRATULATIONS", label: "Congratulations" },
  { value: "APPRECIATION", label: "Appreciation" },
  { value: "VALENTINE", label: "Valentine's Day" },
  { value: "CHRISTMAS", label: "Christmas" },
  { value: "JUST_BECAUSE", label: "Just Because" },
];

const RELATIONSHIPS = [
  { value: "ALL", label: "For Anyone" },
  { value: "PARTNER", label: "Partner / Spouse" },
  { value: "HUSBAND", label: "Husband" },
  { value: "WIFE", label: "Wife" },
  { value: "BOYFRIEND", label: "Boyfriend" },
  { value: "GIRLFRIEND", label: "Girlfriend" },
  { value: "COUPLE", label: "Couple / Newlyweds" },
  { value: "FRIEND", label: "Friend" },
  { value: "MOTHER", label: "Mother" },
  { value: "FATHER", label: "Father" },
  { value: "SISTER", label: "Sister" },
  { value: "BROTHER", label: "Brother" },
  { value: "COLLEAGUE", label: "Colleague / Client" },
];

const BUDGET_OPTIONS = [
  { value: "0", label: "Any Budget" },
  { value: "2500000", label: "Under ₦25,000" },
  { value: "5000000", label: "Under ₦50,000" },
  { value: "15000000", label: "Under ₦150,000" },
  { value: "30000000", label: "Under ₦300,000" },
  { value: "50000000", label: "Under ₦500,000" },
];

const SORT_OPTIONS: Array<{
  value: NonNullable<CatalogFilters["sortBy"]>;
  label: string;
}> = [
  { value: "newest", label: "Sort: Newest" },
  { value: "popularity", label: "Sort: Most Popular" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

export function FilterBar({ filters, onChange }: FilterBarProps) {
  const activeMainCategory = filters.mainCategory || "ALL";
  const activeSort = filters.sortBy || "newest";

  const hasActiveFilters = Boolean(
    (filters.mainCategory && filters.mainCategory !== "ALL") ||
      (filters.occasion && filters.occasion !== "ALL") ||
      (filters.relationship && filters.relationship !== "ALL") ||
      (filters.maxPriceKobo && filters.maxPriceKobo > 0) ||
      filters.isCombo ||
      (filters.q && filters.q.trim()) ||
      (filters.sortBy && filters.sortBy !== "newest")
  );

  const clearAllFilters = () => {
    onChange({
      mainCategory: "ALL",
      occasion: "ALL",
      relationship: "ALL",
      maxPriceKobo: undefined,
      isCombo: undefined,
      q: "",
      sortBy: undefined,
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. Category Navigation Pills */}
      <div
        role="tablist"
        aria-label="Gift categories"
        className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none"
      >
        {MAIN_COLLECTIONS.map((cat) => {
          const isSelected = activeMainCategory === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                onChange({
                  ...filters,
                  mainCategory: cat.value,
                  isCombo: cat.value === "COMBOS" ? true : undefined,
                });
              }}
              className={`rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-all duration-200 sm:text-sm ${
                isSelected
                  ? "bg-primary text-white shadow-xs scale-[1.02]"
                  : "border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* 2. Clean Search + Product-Backed Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border bg-card p-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-center">
        {/* Search */}
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search gifts"
            placeholder="Search gifts, hampers, candles..."
            value={filters.q ?? ""}
            onChange={(e) => onChange({ ...filters, q: e.target.value })}
            className="h-10 pl-9 pr-3 text-xs sm:text-sm"
          />
        </div>

        {/* Occasion */}
        <div className="lg:col-span-2">
          <Select
            value={filters.occasion ?? "ALL"}
            onValueChange={(val) => onChange({ ...filters, occasion: val })}
          >
            <SelectTrigger
              aria-label="Filter by occasion"
              className="h-10 text-xs sm:text-sm"
            >
              <SelectValue placeholder="All Occasions" />
            </SelectTrigger>
            <SelectContent>
              {OCCASIONS.map((occ) => (
                <SelectItem key={occ.value} value={occ.value}>
                  {occ.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Recipient / Relationship */}
        <div className="lg:col-span-2">
          <Select
            value={filters.relationship ?? "ALL"}
            onValueChange={(val) =>
              onChange({ ...filters, relationship: val })
            }
          >
            <SelectTrigger
              aria-label="Filter by recipient"
              className="h-10 text-xs sm:text-sm"
            >
              <SelectValue placeholder="For Anyone" />
            </SelectTrigger>
            <SelectContent>
              {RELATIONSHIPS.map((rel) => (
                <SelectItem key={rel.value} value={rel.value}>
                  {rel.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Budget */}
        <div className="lg:col-span-2">
          <Select
            value={String(filters.maxPriceKobo ?? 0)}
            onValueChange={(val) =>
              onChange({
                ...filters,
                maxPriceKobo: Number(val) > 0 ? Number(val) : undefined,
              })
            }
          >
            <SelectTrigger
              aria-label="Filter by budget"
              className="h-10 text-xs sm:text-sm"
            >
              <SelectValue placeholder="Any Budget" />
            </SelectTrigger>
            <SelectContent>
              {BUDGET_OPTIONS.map((b) => (
                <SelectItem key={b.value} value={b.value}>
                  {b.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Sort */}
        <div className="lg:col-span-2">
          <Select
            value={activeSort}
            onValueChange={(val) =>
              onChange({
                ...filters,
                sortBy:
                  val === "newest"
                    ? undefined
                    : (val as CatalogFilters["sortBy"]),
              })
            }
          >
            <SelectTrigger
              aria-label="Sort gifts"
              className="h-10 text-xs sm:text-sm"
            >
              <SelectValue placeholder="Sort: Newest" />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 3. Active Filter Chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs text-muted-foreground">Active:</span>

          {filters.q && filters.q.trim() && (
            <Badge
              variant="secondary"
              className="gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            >
              &ldquo;{filters.q.trim()}&rdquo;
              <button
                type="button"
                onClick={() => onChange({ ...filters, q: "" })}
                className="hover:opacity-75"
                aria-label="Remove search query"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.mainCategory && filters.mainCategory !== "ALL" && (
            <Badge
              variant="secondary"
              className="gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            >
              {MAIN_COLLECTIONS.find((c) => c.value === filters.mainCategory)?.label ??
                filters.mainCategory}
              <button
                type="button"
                onClick={() =>
                  onChange({ ...filters, mainCategory: "ALL", isCombo: undefined })
                }
                className="hover:opacity-75"
                aria-label="Remove category filter"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.occasion && filters.occasion !== "ALL" && (
            <Badge
              variant="secondary"
              className="gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            >
              {OCCASIONS.find((o) => o.value === filters.occasion)?.label ??
                filters.occasion.replace(/_/g, " ")}
              <button
                type="button"
                onClick={() => onChange({ ...filters, occasion: "ALL" })}
                className="hover:opacity-75"
                aria-label="Remove occasion filter"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.relationship && filters.relationship !== "ALL" && (
            <Badge
              variant="secondary"
              className="gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            >
              {RELATIONSHIPS.find((r) => r.value === filters.relationship)?.label ??
                filters.relationship}
              <button
                type="button"
                onClick={() => onChange({ ...filters, relationship: "ALL" })}
                className="hover:opacity-75"
                aria-label="Remove recipient filter"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.maxPriceKobo && filters.maxPriceKobo > 0 && (
            <Badge
              variant="secondary"
              className="gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            >
              {BUDGET_OPTIONS.find(
                (b) => b.value === String(filters.maxPriceKobo)
              )?.label ?? `Under ₦${(filters.maxPriceKobo / 100).toLocaleString()}`}
              <button
                type="button"
                onClick={() => onChange({ ...filters, maxPriceKobo: undefined })}
                className="hover:opacity-75"
                aria-label="Remove budget filter"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          {filters.sortBy && filters.sortBy !== "newest" && (
            <Badge
              variant="secondary"
              className="gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            >
              {SORT_OPTIONS.find((s) => s.value === filters.sortBy)?.label}
              <button
                type="button"
                onClick={() => onChange({ ...filters, sortBy: undefined })}
                className="hover:opacity-75"
                aria-label="Remove sort filter"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}

          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-1 text-xs font-medium text-muted-foreground underline hover:text-foreground"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
