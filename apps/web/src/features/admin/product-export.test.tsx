import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { AdminProduct } from "./types";
import {
  buildProductsCsv,
  DEFAULT_EXPORT_FILTERS,
  escapeCsvCell,
  filterProductsForExport,
} from "./components/products/export-products-csv";
import { ExportProductsDialog } from "./components/products/ExportProductsDialog";

const sampleProducts: AdminProduct[] = [
  {
    id: "prod_1",
    slug: "rose-gift-box",
    name: "Rose, Gold & Pearl Box",
    description: 'Includes "luxury" ribbon\nand card',
    priceKobo: 1500000,
    costPriceKobo: 1100000,
    category: "Wedding Gifts",
    occasions: ["WEDDING"],
    vendorName: "Gifts by Sisi",
    inStock: true,
    stock: 12,
    active: true,
    isCombo: true,
    rating: 4.9,
    reviewCount: 10,
    variants: [{ id: "v1", name: "Standard", priceKobo: 1500000 }],
  },
  {
    id: "prod_2",
    slug: "amber-candle",
    name: "Amber Soy Candle",
    description: "Warm vanilla scent",
    priceKobo: 850000,
    costPriceKobo: 600000,
    category: "Birthday",
    occasions: ["BIRTHDAY"],
    vendorName: "Scent Sanctuary",
    inStock: false,
    stock: 0,
    active: false,
    isCombo: false,
    rating: 4.8,
    reviewCount: 4,
    variants: [],
  },
];

describe("Admin Product CSV Export", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("filters products by status, stock, type, vendor, and keyword", () => {
    expect(
      filterProductsForExport(sampleProducts, {
        ...DEFAULT_EXPORT_FILTERS,
        status: "ACTIVE",
      }).map((p) => p.id)
    ).toEqual(["prod_1"]);

    expect(
      filterProductsForExport(sampleProducts, {
        ...DEFAULT_EXPORT_FILTERS,
        status: "INACTIVE",
      }).map((p) => p.id)
    ).toEqual(["prod_2"]);

    expect(
      filterProductsForExport(sampleProducts, {
        ...DEFAULT_EXPORT_FILTERS,
        stock: "OUT_OF_STOCK",
      }).map((p) => p.id)
    ).toEqual(["prod_2"]);

    expect(
      filterProductsForExport(sampleProducts, {
        ...DEFAULT_EXPORT_FILTERS,
        type: "COMBO",
      }).map((p) => p.id)
    ).toEqual(["prod_1"]);

    expect(
      filterProductsForExport(sampleProducts, {
        ...DEFAULT_EXPORT_FILTERS,
        vendorName: "Scent Sanctuary",
      }).map((p) => p.id)
    ).toEqual(["prod_2"]);

    expect(
      filterProductsForExport(sampleProducts, {
        ...DEFAULT_EXPORT_FILTERS,
        search: "candle",
      }).map((p) => p.id)
    ).toEqual(["prod_2"]);
  });

  it("escapes CSV cells and builds CSV with only selected fields", () => {
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");

    const csv = buildProductsCsv(sampleProducts, [
      "name",
      "priceNaira",
      "inStock",
      "active",
      "description",
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(
      "Product Name,Selling Price (₦),In Stock,Status (Active/Inactive),Description"
    );
    expect(csv).toContain(
      '"Rose, Gold & Pearl Box",15000,Yes,Active,"Includes ""luxury"" ribbon\nand card"'
    );
    expect(csv).toContain("Amber Soy Candle,8500,No,Inactive,Warm vanilla scent");
    expect(csv).not.toContain("Gifts by Sisi");
  });

  it("renders ExportProductsDialog, updates filter counts, and triggers download", () => {
    const createObjectURLSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue("blob:mock-url");
    const revokeObjectURLSpy = vi
      .spyOn(URL, "revokeObjectURL")
      .mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    render(<ExportProductsDialog products={sampleProducts} />);

    fireEvent.click(screen.getByRole("button", { name: /export csv/i }));
    expect(screen.getByText("2 of 2 products match")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
    fireEvent.click(screen.getByRole("option", { name: "Inactive Only" }));
    expect(screen.getByText("1 of 2 products match")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /export 1 csv/i }));

    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:mock-url");
  });
});
