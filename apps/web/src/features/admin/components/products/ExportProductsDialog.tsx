"use client";

import { useMemo, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MAIN_COLLECTIONS } from "@/features/catalog";
import type { AdminProduct } from "../../types";
import {
  buildProductsCsv,
  DEFAULT_EXPORT_FILTERS,
  DEFAULT_SELECTED_FIELD_KEYS,
  downloadProductsCsv,
  filterProductsForExport,
  PRODUCT_EXPORT_FIELDS,
  type ProductExportFilters,
  type ProductExportStatusFilter,
  type ProductExportStockFilter,
  type ProductExportTypeFilter,
} from "./export-products-csv";

interface ExportProductsDialogProps {
  products: AdminProduct[];
  disabled?: boolean;
}

export function ExportProductsDialog({
  products,
  disabled = false,
}: ExportProductsDialogProps) {
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<ProductExportFilters>(DEFAULT_EXPORT_FILTERS);
  const [selectedFields, setSelectedFields] = useState<string[]>(
    DEFAULT_SELECTED_FIELD_KEYS
  );

  const vendorOptions = useMemo(() => {
    const names = new Set<string>();
    products.forEach((p) => {
      if (p.vendorName) names.add(p.vendorName);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const matchingProducts = useMemo(
    () => filterProductsForExport(products, filters),
    [products, filters]
  );

  const toggleField = (key: string) => {
    setSelectedFields((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_EXPORT_FILTERS);
  };

  const handleExport = () => {
    if (matchingProducts.length === 0) {
      toast.error("No products match the selected filters.");
      return;
    }
    if (selectedFields.length === 0) {
      toast.error("Select at least one field to export.");
      return;
    }

    const csv = buildProductsCsv(matchingProducts, selectedFields);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadProductsCsv(csv, `givvly-products-${dateStamp}.csv`);
    toast.success(
      `Exported ${matchingProducts.length} ${
        matchingProducts.length === 1 ? "product" : "products"
      } (${selectedFields.length} fields) to CSV.`
    );
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || products.length === 0}
          className="gap-1.5"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">
            Export Products to CSV
          </DialogTitle>
          <DialogDescription className="text-xs">
            Filter which products to include and choose the columns for your CSV export.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Filter Measures */}
          <div className="space-y-3 rounded-xl border border-border/70 bg-muted/20 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Filter Measures
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="export-status" className="text-xs">
                  Status
                </Label>
                <Select
                  value={filters.status}
                  onValueChange={(val) =>
                    setFilters((prev) => ({
                      ...prev,
                      status: val as ProductExportStatusFilter,
                    }))
                  }
                >
                  <SelectTrigger
                    id="export-status"
                    aria-label="Status"
                    className="h-9 text-xs"
                  >
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="ACTIVE">Active Only</SelectItem>
                    <SelectItem value="INACTIVE">Inactive Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="export-stock" className="text-xs">
                  Stock Availability
                </Label>
                <Select
                  value={filters.stock}
                  onValueChange={(val) =>
                    setFilters((prev) => ({
                      ...prev,
                      stock: val as ProductExportStockFilter,
                    }))
                  }
                >
                  <SelectTrigger
                    id="export-stock"
                    aria-label="Stock Availability"
                    className="h-9 text-xs"
                  >
                    <SelectValue placeholder="All Stock" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Stock</SelectItem>
                    <SelectItem value="IN_STOCK">In Stock Only</SelectItem>
                    <SelectItem value="OUT_OF_STOCK">Out of Stock Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="export-type" className="text-xs">
                  Product Type
                </Label>
                <Select
                  value={filters.type}
                  onValueChange={(val) =>
                    setFilters((prev) => ({
                      ...prev,
                      type: val as ProductExportTypeFilter,
                    }))
                  }
                >
                  <SelectTrigger
                    id="export-type"
                    aria-label="Product Type"
                    className="h-9 text-xs"
                  >
                    <SelectValue placeholder="All Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Types</SelectItem>
                    <SelectItem value="SINGLE">Single Gifts Only</SelectItem>
                    <SelectItem value="COMBO">Combos & Hampers Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="export-category" className="text-xs">
                  Category
                </Label>
                <Select
                  value={filters.category}
                  onValueChange={(val) =>
                    setFilters((prev) => ({ ...prev, category: val }))
                  }
                >
                  <SelectTrigger
                    id="export-category"
                    aria-label="Category"
                    className="h-9 text-xs"
                  >
                    <SelectValue placeholder="All Curated Gifts" />
                  </SelectTrigger>
                  <SelectContent>
                    {MAIN_COLLECTIONS.map((col) => (
                      <SelectItem key={col.value} value={col.value}>
                        {col.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="export-vendor" className="text-xs">
                  Vendor
                </Label>
                <Select
                  value={filters.vendorName}
                  onValueChange={(val) =>
                    setFilters((prev) => ({ ...prev, vendorName: val }))
                  }
                >
                  <SelectTrigger
                    id="export-vendor"
                    aria-label="Vendor"
                    className="h-9 text-xs"
                  >
                    <SelectValue placeholder="All Vendors" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Vendors</SelectItem>
                    {vendorOptions.map((vendor) => (
                      <SelectItem key={vendor} value={vendor}>
                        {vendor}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="export-search" className="text-xs">
                  Keyword
                </Label>
                <Input
                  id="export-search"
                  placeholder="Name, slug, vendor..."
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, search: e.target.value }))
                  }
                  className="h-9 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Fields Selection */}
          <div className="space-y-3 rounded-xl border border-border/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Fields to Export ({selectedFields.length}/{PRODUCT_EXPORT_FIELDS.length})
              </h3>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setSelectedFields(PRODUCT_EXPORT_FIELDS.map((f) => f.key))
                  }
                  className="h-7 px-2 text-xs"
                >
                  Select All
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedFields(DEFAULT_SELECTED_FIELD_KEYS)}
                  className="h-7 px-2 text-xs"
                >
                  Defaults
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedFields([])}
                  className="h-7 px-2 text-xs text-muted-foreground"
                >
                  Clear
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {PRODUCT_EXPORT_FIELDS.map((field) => {
                const checked = selectedFields.includes(field.key);
                const checkboxId = `export-field-${field.key}`;
                return (
                  <label
                    key={field.key}
                    htmlFor={checkboxId}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-border/50 px-2.5 py-2 text-xs hover:bg-muted/40"
                  >
                    <Checkbox
                      id={checkboxId}
                      checked={checked}
                      onCheckedChange={() => toggleField(field.key)}
                    />
                    <span className="truncate">{field.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Badge variant="secondary" className="w-fit text-xs font-medium">
            {matchingProducts.length} of {products.length} products match
          </Badge>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleExport}
              disabled={matchingProducts.length === 0 || selectedFields.length === 0}
              className="gap-1.5"
            >
              <Download className="h-4 w-4" />
              Export {matchingProducts.length} CSV
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
