"use client";

import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAIN_COLLECTIONS } from "@/features/catalog";

export type AdminProductStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
export type AdminProductStockFilter = "ALL" | "IN_STOCK" | "OUT_OF_STOCK";

interface ProductFiltersBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  combosOnly: boolean;
  onCombosToggle: (value: boolean) => void;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  statusFilter: AdminProductStatusFilter;
  onStatusChange: (status: AdminProductStatusFilter) => void;
  stockFilter: AdminProductStockFilter;
  onStockChange: (stock: AdminProductStockFilter) => void;
  onClearFilters?: () => void;
}

export function ProductFiltersBar({
  search,
  onSearchChange,
  combosOnly,
  onCombosToggle,
  selectedCategory,
  onCategoryChange,
  statusFilter,
  onStatusChange,
  stockFilter,
  onStockChange,
  onClearFilters,
}: ProductFiltersBarProps) {
  const hasActiveFilters = Boolean(
    search.trim() ||
      combosOnly ||
      selectedCategory !== "ALL" ||
      statusFilter !== "ALL" ||
      stockFilter !== "ALL"
  );

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by product name, slug, description, or vendor..."
            className="h-9 pl-9 text-xs"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={statusFilter}
            onValueChange={(val) =>
              onStatusChange(val as AdminProductStatusFilter)
            }
          >
            <SelectTrigger
              aria-label="Filter by product status"
              className="h-9 w-[135px] text-xs"
            >
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Statuses</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
              <SelectItem value="INACTIVE">Inactive</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={stockFilter}
            onValueChange={(val) =>
              onStockChange(val as AdminProductStockFilter)
            }
          >
            <SelectTrigger
              aria-label="Filter by stock status"
              className="h-9 w-[135px] text-xs"
            >
              <SelectValue placeholder="All Stock" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Stock</SelectItem>
              <SelectItem value="IN_STOCK">In Stock</SelectItem>
              <SelectItem value="OUT_OF_STOCK">Out of Stock</SelectItem>
            </SelectContent>
          </Select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border/70 px-2.5 py-1.5 text-xs font-medium text-foreground">
            <Switch
              checked={combosOnly}
              onCheckedChange={onCombosToggle}
            />
            <span>Combos Only</span>
          </label>

          {hasActiveFilters && onClearFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearFilters}
              className="h-8 gap-1 px-2 text-xs text-muted-foreground"
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1.5 border-t border-border/40 pt-2">
        {MAIN_COLLECTIONS.map((col) => (
          <button
            key={col.value}
            type="button"
            onClick={() => onCategoryChange(col.value)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              selectedCategory === col.value
                ? "bg-primary text-primary-foreground shadow-sm"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
          >
            {col.label}
          </button>
        ))}
      </div>
    </div>
  );
}
