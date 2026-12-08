import { matchesProductCategory } from "@/features/catalog";
import type { AdminProduct } from "../../types";

export type ProductExportStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";
export type ProductExportStockFilter = "ALL" | "IN_STOCK" | "OUT_OF_STOCK";
export type ProductExportTypeFilter = "ALL" | "SINGLE" | "COMBO";

export interface ProductExportFilters {
  status: ProductExportStatusFilter;
  stock: ProductExportStockFilter;
  type: ProductExportTypeFilter;
  category: string;
  vendorName: string;
  search: string;
}

export const DEFAULT_EXPORT_FILTERS: ProductExportFilters = {
  status: "ALL",
  stock: "ALL",
  type: "ALL",
  category: "ALL",
  vendorName: "ALL",
  search: "",
};

export interface ProductExportField {
  key: string;
  label: string;
  defaultSelected: boolean;
  getValue: (product: AdminProduct) => string;
}

function formatKoboAsNaira(kobo: number | null | undefined): string {
  if (kobo === null || kobo === undefined || Number.isNaN(kobo)) return "";
  const naira = kobo / 100;
  return Number.isInteger(naira) ? String(naira) : naira.toFixed(2);
}

export const PRODUCT_EXPORT_FIELDS: ProductExportField[] = [
  {
    key: "id",
    label: "Product ID",
    defaultSelected: false,
    getValue: (p) => p.id,
  },
  {
    key: "name",
    label: "Product Name",
    defaultSelected: true,
    getValue: (p) => p.name,
  },
  {
    key: "slug",
    label: "Slug",
    defaultSelected: true,
    getValue: (p) => p.slug,
  },
  {
    key: "category",
    label: "Category",
    defaultSelected: true,
    getValue: (p) => p.category,
  },
  {
    key: "vendorName",
    label: "Vendor",
    defaultSelected: true,
    getValue: (p) => p.vendorName,
  },
  {
    key: "priceNaira",
    label: "Selling Price (₦)",
    defaultSelected: true,
    getValue: (p) => formatKoboAsNaira(p.priceKobo),
  },
  {
    key: "costPriceNaira",
    label: "Buying Cost (₦)",
    defaultSelected: true,
    getValue: (p) => formatKoboAsNaira(p.costPriceKobo),
  },
  {
    key: "compareAtPriceNaira",
    label: "Compare-At Price (₦)",
    defaultSelected: false,
    getValue: (p) => formatKoboAsNaira(p.compareAtPriceKobo),
  },
  {
    key: "inStock",
    label: "In Stock",
    defaultSelected: true,
    getValue: (p) => (p.inStock ? "Yes" : "No"),
  },
  {
    key: "stock",
    label: "Stock Qty",
    defaultSelected: true,
    getValue: (p) =>
      p.stock === null || p.stock === undefined ? "Unlimited" : String(p.stock),
  },
  {
    key: "active",
    label: "Status (Active/Inactive)",
    defaultSelected: true,
    getValue: (p) => (p.active === false ? "Inactive" : "Active"),
  },
  {
    key: "isCombo",
    label: "Is Combo / Hamper",
    defaultSelected: false,
    getValue: (p) => (p.isCombo ? "Yes" : "No"),
  },
  {
    key: "variantsCount",
    label: "Variants Count",
    defaultSelected: false,
    getValue: (p) => String(p.variants?.length ?? 0),
  },
  {
    key: "variantsSummary",
    label: "Variants Summary",
    defaultSelected: false,
    getValue: (p) =>
      (p.variants ?? [])
        .map((v) => `${v.name}: ₦${formatKoboAsNaira(v.priceKobo)}`)
        .join(" | "),
  },
  {
    key: "occasions",
    label: "Occasions",
    defaultSelected: false,
    getValue: (p) => (p.occasions ?? []).join(", "),
  },
  {
    key: "relationships",
    label: "Relationships",
    defaultSelected: false,
    getValue: (p) => (p.relationships ?? []).join(", "),
  },
  {
    key: "boxRole",
    label: "Curated Box Role",
    defaultSelected: false,
    getValue: (p) => p.boxRole ?? "",
  },
  {
    key: "rating",
    label: "Rating",
    defaultSelected: false,
    getValue: (p) => String(p.rating ?? ""),
  },
  {
    key: "reviewCount",
    label: "Review Count",
    defaultSelected: false,
    getValue: (p) => String(p.reviewCount ?? 0),
  },
  {
    key: "imageUrl",
    label: "Primary Image URL",
    defaultSelected: false,
    getValue: (p) => p.imageUrl ?? "",
  },
  {
    key: "description",
    label: "Description",
    defaultSelected: false,
    getValue: (p) => p.description ?? "",
  },
];

export const DEFAULT_SELECTED_FIELD_KEYS = PRODUCT_EXPORT_FIELDS.filter(
  (f) => f.defaultSelected
).map((f) => f.key);

/**
 * Filter admin products according to export modal filter criteria.
 */
export function filterProductsForExport(
  products: AdminProduct[],
  filters: ProductExportFilters
): AdminProduct[] {
  const q = filters.search.trim().toLowerCase();

  return products.filter((p) => {
    const isActive = p.active !== false;
    if (filters.status === "ACTIVE" && !isActive) return false;
    if (filters.status === "INACTIVE" && isActive) return false;

    if (filters.stock === "IN_STOCK" && !p.inStock) return false;
    if (filters.stock === "OUT_OF_STOCK" && p.inStock) return false;

    if (filters.type === "COMBO" && !p.isCombo) return false;
    if (filters.type === "SINGLE" && p.isCombo) return false;

    if (filters.category !== "ALL" && !matchesProductCategory(p, filters.category)) {
      return false;
    }

    if (filters.vendorName !== "ALL" && p.vendorName !== filters.vendorName) {
      return false;
    }

    if (q) {
      const matchesQuery =
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.vendorName.toLowerCase().includes(q);
      if (!matchesQuery) return false;
    }

    return true;
  });
}

/**
 * Escape a single CSV cell per RFC 4180 and neutralize spreadsheet formula prefixes.
 */
export function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Build a UTF-8 BOM CSV string for the given products and selected field keys.
 */
export function buildProductsCsv(
  products: AdminProduct[],
  selectedFieldKeys: string[]
): string {
  const selectedSet = new Set(selectedFieldKeys);
  const fields = PRODUCT_EXPORT_FIELDS.filter((f) => selectedSet.has(f.key));
  if (fields.length === 0) return "";

  const header = fields.map((f) => escapeCsvCell(f.label)).join(",");
  const rows = products.map((product) =>
    fields.map((f) => escapeCsvCell(f.getValue(product))).join(",")
  );

  return `\uFEFF${[header, ...rows].join("\r\n")}`;
}

/**
 * Trigger browser file download for a CSV string.
 */
export function downloadProductsCsv(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
