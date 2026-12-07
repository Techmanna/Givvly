"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { deleteMediaFile, uploadMediaFile } from "@/features/events/api";
import {
  MAIN_COLLECTIONS,
  PRODUCT_DEPARTMENTS,
  RECIPIENT_GENDER_OPTIONS,
} from "@/features/catalog";
import { useAdminVendors, useCreateAdminProduct } from "../../hooks/useAdmin";
import type { CreateProductInput } from "../../types";
import { Textarea } from "@/components/ui/textarea";
import { calculateVendorSellingPrice } from "@givvly/contracts";
import { VendorPricingPreview } from "./VendorPricingPreview";

interface AddProductDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function AddProductDialog({
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: AddProductDialogProps = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const setIsOpen = isControlled ? (controlledOnOpenChange || (() => { })) : setInternalOpen;

  const createProductMutation = useCreateAdminProduct();
  const vendorsQuery = useAdminVendors();
  const vendors = vendorsQuery.data ?? [];

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    priceNaira: "",
    compareAtPriceNaira: "",
    costPriceNaira: "",
    priceOverridden: false,
    mainCategory: "WEDDING",
    category: "Curated Combos & Boxes",
    giftType: "LUXURY",
    gender: "UNISEX" as "UNISEX" | "MALE" | "FEMALE",
    vendorId: "",
    imageUrl: "",
    inStock: true,
    isCombo: false,
    comboItems: "",
    boxRole: "ITEM" as "GIFT_BOX" | "ITEM" | "EXCLUDED",
    boxMaxItems: "6",
    boxSizeTier: "" as "" | "SMALL" | "MEDIUM" | "LARGE",
    allowPersonalization: false,
    personalizationLabel: "",
    variants: [] as Array<{
      id: string;
      name: string;
      priceNaira: string;
      costPriceNaira: string;
      stock: number;
      sku: string;
      active: boolean;
    }>,
  });

  const [variantInput, setVariantInput] = useState({
    name: "",
    priceNaira: "",
    compareAtPriceNaira: "",
    costPriceNaira: "",
    stock: 20,
    sku: "",
  });

  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string>("");
  const [uploadedMediaId, setUploadedMediaId] = useState<string | undefined>(undefined);
  const [mediaKind, setMediaKind] = useState<"IMAGE" | "VIDEO">("IMAGE");
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      priceNaira: "",
      compareAtPriceNaira: "",
      costPriceNaira: "",
      priceOverridden: false,
      mainCategory: "WEDDING",
      category: "Curated Combos & Boxes",
      giftType: "LUXURY",
      gender: "UNISEX",
      vendorId: "",
      imageUrl: "",
      inStock: true,
      isCombo: false,
      comboItems: "",
      boxRole: "ITEM",
      boxMaxItems: "6",
      boxSizeTier: "",
      allowPersonalization: false,
      personalizationLabel: "",
      variants: [],
    });
    setVariantInput({
      name: "",
      priceNaira: "",
      compareAtPriceNaira: "",
      costPriceNaira: "",
      stock: 20,
      sku: "",
    });
    setMediaPreviewUrl("");
    setUploadedMediaId(undefined);
    setUploadProgress(0);
  };

  const handleAddVariant = () => {
    const name = variantInput.name.trim();
    const fallbackBasePrice = parseFloat(formData.priceNaira);
    const parsedVariantPrice = parseFloat(variantInput.priceNaira);
    const priceNum =
      !isNaN(parsedVariantPrice) && parsedVariantPrice > 0
        ? parsedVariantPrice
        : fallbackBasePrice;

    if (!name) {
      toast.error(
        formData.boxRole === "GIFT_BOX"
          ? "Enter a box variant name (e.g. 'Ivory & Gold — Medium' or 'Crimson Velvet')"
          : "Enter a variant name (e.g. 'Large', 'Midnight Blue', '500g')"
      );
      return;
    }
    if (isNaN(priceNum) || priceNum <= 0) {
      toast.error("Enter a valid variant price (or base price) in Naira");
      return;
    }

    setFormData((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: `var_${Math.random().toString(36).substring(2, 9)}`,
          name,
          priceNaira: String(Math.round(priceNum)),
          costPriceNaira: variantInput.costPriceNaira.trim(),
          stock: Math.max(0, Number(variantInput.stock) || 0),
          sku: variantInput.sku.trim(),
          active: true,
        },
      ],
    }));

    setVariantInput({
      name: "",
      priceNaira: "",
      compareAtPriceNaira: "",
      costPriceNaira: "",
      stock: 20,
      sku: "",
    });
  };

  const handleRemoveVariant = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, idx) => idx !== index),
    }));
  };

  const computeSuggestedPriceNaira = (
    vendorId: string,
    costPriceNaira: string
  ): string | null => {
    const vendor = vendors.find((v) => v.id === vendorId);
    const costNum = parseFloat(costPriceNaira);
    if (!vendor || isNaN(costNum) || costNum <= 0) return null;
    const calc = calculateVendorSellingPrice(Math.round(costNum * 100), vendor);
    return String(Math.round(calc.sellingPriceKobo / 100));
  };

  const selectedVendor = vendors.find((v) => v.id === formData.vendorId) ?? null;

  const handleSelectProductMedia = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setMediaPreviewUrl(objectUrl);
    setMediaKind(file.type.startsWith("video/") ? "VIDEO" : "IMAGE");
    setIsUploadingMedia(true);
    setUploadProgress(5);
    try {
      const uploaded = await uploadMediaFile(file, "PRODUCT", (pct) =>
        setUploadProgress(pct)
      );
      setFormData((prev) => ({
        ...prev,
        imageUrl: uploaded.url,
      }));
      setUploadedMediaId(uploaded.mediaId);
      setMediaKind(uploaded.kind);
      toast.success(
        uploaded.kind === "VIDEO"
          ? "Product video uploaded"
          : "Product image uploaded"
      );
    } catch (err) {
      setMediaPreviewUrl("");
      setFormData((prev) => ({ ...prev, imageUrl: "" }));
      toast.error(
        err instanceof Error ? err.message : "Could not upload product media"
      );
    } finally {
      setIsUploadingMedia(false);
    }
  };

  const handleRemoveProductMedia = () => {
    if (uploadedMediaId) {
      void deleteMediaFile(uploadedMediaId).catch(() => {});
    }
    setUploadedMediaId(undefined);
    setMediaPreviewUrl("");
    setFormData((prev) => ({ ...prev, imageUrl: "" }));
    setUploadProgress(0);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = parseFloat(formData.priceNaira);
    if (isNaN(priceNum) || priceNum <= 0) {
      toast.error("Please enter a valid price in Naira");
      return;
    }

    if (!formData.name.trim()) {
      toast.error("Product name is required");
      return;
    }

    try {
      const isGiftBox = formData.boxRole === "GIFT_BOX";
      const dept = PRODUCT_DEPARTMENTS.find((d) => d.label === formData.category);
      const mainCats = isGiftBox ? ["BIRTHDAY", "ANNIVERSARY", "WEDDING"] : [formData.mainCategory];
      if (!isGiftBox && formData.isCombo && !mainCats.includes("COMBOS")) {
        mainCats.push("COMBOS");
      }
      if (!isGiftBox && formData.gender === "MALE" && !mainCats.includes("FOR_HIM")) {
        mainCats.push("FOR_HIM");
      }
      if (!isGiftBox && formData.gender === "FEMALE" && !mainCats.includes("FOR_HER")) {
        mainCats.push("FOR_HER");
      }

      const occasions: string[] = [];
      if (isGiftBox) occasions.push("BIRTHDAY", "ANNIVERSARY", "WEDDING");
      else if (formData.mainCategory === "WEDDING") occasions.push("WEDDING", "ANNIVERSARY");
      else if (formData.mainCategory === "BIRTHDAY") occasions.push("BIRTHDAY");
      else if (formData.mainCategory === "CORPORATE") occasions.push("CORPORATE", "PROMOTION", "CONGRATULATIONS");
      else occasions.push("JUST_BECAUSE", "APPRECIATION");

      const relationships: string[] = [];
      if (isGiftBox) relationships.push("FRIEND", "PARTNER", "COUPLE", "FAMILY");
      else if (formData.gender === "MALE") relationships.push("HUSBAND", "BOYFRIEND", "FRIEND", "BROTHER");
      else if (formData.gender === "FEMALE") relationships.push("WIFE", "GIRLFRIEND", "FRIEND", "SISTER");
      else relationships.push("COUPLE", "FRIEND", "COLLEAGUE");

      const costPriceNum = formData.costPriceNaira.trim()
        ? parseFloat(formData.costPriceNaira)
        : null;
      const compareAtPriceNum = formData.compareAtPriceNaira.trim()
        ? parseFloat(formData.compareAtPriceNaira)
        : null;

      const input: CreateProductInput = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        priceKobo: Math.round(priceNum * 100),
        compareAtPriceKobo:
          compareAtPriceNum !== null &&
          !isNaN(compareAtPriceNum) &&
          compareAtPriceNum > priceNum
            ? Math.round(compareAtPriceNum * 100)
            : null,
        costPriceKobo:
          costPriceNum !== null && !isNaN(costPriceNum) && costPriceNum >= 0
            ? Math.round(costPriceNum * 100)
            : null,
        priceOverridden: formData.priceOverridden,
        category: isGiftBox ? "Gift Boxes" : formData.category,
        mainCategories: mainCats,
        giftType: isGiftBox ? "PACKAGING" : dept?.giftType || formData.giftType || "LUXURY",
        gender: isGiftBox ? "UNISEX" : formData.gender,
        vendorId: formData.vendorId || null,
        occasions,
        relationships,
        imageUrl: formData.imageUrl.trim() || "/images/gifts/box-luxury.jpg",
        inStock: formData.inStock,
        isCombo: isGiftBox ? false : formData.isCombo,
        comboItems:
          !isGiftBox && formData.isCombo
            ? formData.comboItems
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
              .map((name) => ({ name, qty: 1 }))
            : undefined,
        variants:
          formData.variants.length > 0
            ? formData.variants.map((v) => {
                const vCostNum = v.costPriceNaira.trim()
                  ? parseFloat(v.costPriceNaira)
                  : null;
                return {
                  id: v.id,
                  name: v.name.trim(),
                  priceKobo: Math.round((parseFloat(v.priceNaira) || priceNum) * 100),
                  costPriceKobo:
                    vCostNum !== null && !isNaN(vCostNum) && vCostNum >= 0
                      ? Math.round(vCostNum * 100)
                      : null,
                  stock: v.stock,
                  sku: v.sku.trim() || undefined,
                  active: v.active,
                };
              })
            : undefined,
        boxRole: formData.boxRole,
        boxMaxItems:
          formData.boxRole === "GIFT_BOX" && formData.boxMaxItems
            ? Math.max(3, Number(formData.boxMaxItems) || 6)
            : null,
        boxSizeTier: formData.boxSizeTier || null,
        allowPersonalization: formData.allowPersonalization,
        personalizationLabel: formData.allowPersonalization
          ? formData.personalizationLabel.trim() || null
          : null,
      };

      await createProductMutation.mutateAsync(input);
      toast.success("Product added to catalog successfully");
      setIsOpen(false);
      resetForm();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to add product"
      );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className="shadow-sm">
          <Plus className="mr-1.5 h-4 w-4" />
          <span>Add New Product</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading text-lg">
            Add Catalog Gift Item / Box
          </DialogTitle>
          <DialogDescription className="text-xs">
            Create a single gift item, curated combo, or packaging box for Curate Your Box.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleCreateProduct} className="space-y-4 pt-2">
          {/* Curate Your Box Role (at top so Gift Box mode hides unnecessary categorization) */}
          <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Product Role
                </label>
                <Select
                  value={formData.boxRole}
                  onValueChange={(val: "GIFT_BOX" | "ITEM" | "EXCLUDED") =>
                    setFormData((prev) => ({
                      ...prev,
                      boxRole: val,
                      boxSizeTier:
                        val === "GIFT_BOX" && !prev.boxSizeTier
                          ? "MEDIUM"
                          : prev.boxSizeTier,
                    }))
                  }
                >
                  <SelectTrigger className="h-9 text-xs bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ITEM">Standard Gift Item (Selectable in Step 2)</SelectItem>
                    <SelectItem value="GIFT_BOX">Gift Box / Packaging (Selectable in Step 1)</SelectItem>
                    <SelectItem value="EXCLUDED">Exclude from Box Builder</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.boxRole === "ITEM" && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Minimum Box Size Required (Optional)
                  </label>
                  <Select
                    value={formData.boxSizeTier || "ANY"}
                    onValueChange={(val) =>
                      setFormData((prev) => ({
                        ...prev,
                        boxSizeTier: val === "ANY" ? "" : (val as "SMALL" | "MEDIUM" | "LARGE"),
                      }))
                    }
                  >
                    <SelectTrigger className="h-9 text-xs bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ANY">Fits in Any Box</SelectItem>
                      <SelectItem value="MEDIUM">Requires Medium or Large Box</SelectItem>
                      <SelectItem value="LARGE">Requires Large Box Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {formData.boxRole === "GIFT_BOX" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Max Items Capacity
                    </label>
                    <Input
                      type="number"
                      min={3}
                      max={50}
                      className="h-9"
                      value={formData.boxMaxItems}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, boxMaxItems: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Box Size Tier
                    </label>
                    <Select
                      value={formData.boxSizeTier || "MEDIUM"}
                      onValueChange={(val: "SMALL" | "MEDIUM" | "LARGE") =>
                        setFormData((prev) => ({ ...prev, boxSizeTier: val }))
                      }
                    >
                      <SelectTrigger className="h-9 text-xs bg-card">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SMALL">Small (Petite)</SelectItem>
                        <SelectItem value="MEDIUM">Medium (Signature)</SelectItem>
                        <SelectItem value="LARGE">Large (Grand Trunk)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Core Details Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  {formData.boxRole === "GIFT_BOX" ? "Box Name *" : "Product Name *"}
                </label>
                <Input
                  required
                  placeholder={
                    formData.boxRole === "GIFT_BOX"
                      ? "e.g. Signature Velvet Atelier Box"
                      : "e.g. Royal Champagne & Gourmet Hamper"
                  }
                  value={formData.name}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Source / Vendor (Optional)
                  </label>
                  <Select
                    value={formData.vendorId || "__NONE__"}
                    onValueChange={(val) => {
                      const nextVendorId = val === "__NONE__" ? "" : val;
                      setFormData((prev) => {
                        const suggested =
                          nextVendorId && !prev.priceOverridden
                            ? computeSuggestedPriceNaira(
                                nextVendorId,
                                prev.costPriceNaira
                              )
                            : null;
                        return {
                          ...prev,
                          vendorId: nextVendorId,
                          ...(suggested !== null && { priceNaira: suggested }),
                        };
                      });
                    }}
                  >
                    <SelectTrigger className="text-xs bg-card">
                      <SelectValue placeholder="Givvly Curated (No specific vendor)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__NONE__">
                        Givvly Curated (No specific vendor)
                      </SelectItem>
                      {vendors.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.name}
                          {v.location ? ` (${v.location})` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Vendor / Buying Price (₦, Admin Only)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Optional (e.g. 35000)"
                    value={formData.costPriceNaira}
                    onChange={(e) => {
                      const nextCost = e.target.value;
                      setFormData((prev) => {
                        const suggested =
                          prev.vendorId && !prev.priceOverridden
                            ? computeSuggestedPriceNaira(prev.vendorId, nextCost)
                            : null;
                        return {
                          ...prev,
                          costPriceNaira: nextCost,
                          ...(suggested !== null && { priceNaira: suggested }),
                        };
                      });
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Selling Price in Naira (₦) *
                  </label>
                  <Input
                    required
                    type="number"
                    min="100"
                    placeholder="45000"
                    value={formData.priceNaira}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        priceNaira: e.target.value,
                        priceOverridden: Boolean(prev.vendorId),
                      }))
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Compare-At / Was Price (₦, Optional Sale)
                  </label>
                  <Input
                    type="number"
                    min="100"
                    placeholder="e.g. 52000 (shows strikethrough)"
                    value={formData.compareAtPriceNaira}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        compareAtPriceNaira: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <VendorPricingPreview
                vendor={selectedVendor}
                costPriceNaira={formData.costPriceNaira}
                priceNaira={formData.priceNaira}
                isOverridden={formData.priceOverridden}
                onReapplyRule={() => {
                  const suggested = computeSuggestedPriceNaira(
                    formData.vendorId,
                    formData.costPriceNaira
                  );
                  if (suggested !== null) {
                    setFormData((prev) => ({
                      ...prev,
                      priceNaira: suggested,
                      priceOverridden: false,
                    }));
                  }
                }}
              />

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Description
                </label>
                <Textarea
                  rows={3}
                  placeholder={
                    formData.boxRole === "GIFT_BOX"
                      ? "e.g. Luxury velvet keepsake box with silk ribbon and wax seal"
                      : "e.g. Moët & Chandon Imperial, assorted Belgian truffles"
                  }
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                />
              </div>

              {formData.boxRole !== "GIFT_BOX" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Primary Collection / Occasion *
                    </label>
                    <Select
                      value={formData.mainCategory}
                      onValueChange={(val) =>
                        setFormData((prev) => ({
                          ...prev,
                          mainCategory: val,
                          isCombo: val === "COMBOS" ? true : prev.isCombo,
                          gender:
                            val === "FOR_HIM"
                              ? "MALE"
                              : val === "FOR_HER"
                                ? "FEMALE"
                                : prev.gender,
                        }))
                      }
                    >
                      <SelectTrigger className="h-10 text-xs">
                        <SelectValue placeholder="Select primary collection" />
                      </SelectTrigger>
                      <SelectContent>
                        {MAIN_COLLECTIONS.filter((c) => c.value !== "ALL").map(
                          (col) => (
                            <SelectItem
                              key={col.value}
                              value={col.value}
                              className="text-xs"
                            >
                              {col.label}
                            </SelectItem>
                          )
                        )}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Gift Department *
                    </label>
                    <Select
                      value={formData.category}
                      onValueChange={(val) => {
                        const dept = PRODUCT_DEPARTMENTS.find(
                          (d) => d.value === val || d.label === val
                        );
                        const isCombo = dept?.giftType === "COMBOS" || dept?.value.includes("Combo");
                        setFormData((prev) => ({
                          ...prev,
                          category: val,
                          giftType: dept?.giftType || prev.giftType,
                          isCombo: isCombo ? true : prev.isCombo,
                        }));
                      }}
                    >
                      <SelectTrigger className="h-10 text-xs">
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {PRODUCT_DEPARTMENTS.map((dept) => (
                          <SelectItem
                            key={dept.value}
                            value={dept.value}
                            className="text-xs"
                          >
                            {dept.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-xs font-semibold text-foreground">
                      Target Recipient
                    </label>
                    <Select
                      value={formData.gender}
                      onValueChange={(val: "UNISEX" | "MALE" | "FEMALE") =>
                        setFormData((prev) => ({
                          ...prev,
                          gender: val,
                        }))
                      }
                    >
                      <SelectTrigger className="h-10 text-xs">
                        <SelectValue placeholder="Select target recipient" />
                      </SelectTrigger>
                      <SelectContent>
                        {RECIPIENT_GENDER_OPTIONS.map((g) => (
                          <SelectItem
                            key={g.value}
                            value={g.value}
                            className="text-xs"
                          >
                            {g.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Product Image or Video
                </label>
                <FileDropzone
                  allowVideo={true}
                  previewUrl={mediaPreviewUrl || formData.imageUrl || undefined}
                  previewKind={mediaKind}
                  label="Tap or drag to upload product image or video"
                  isUploading={isUploadingMedia}
                  uploadProgress={uploadProgress}
                  onSelectFile={handleSelectProductMedia}
                  onRemove={handleRemoveProductMedia}
                />
              </div>

              {formData.boxRole !== "GIFT_BOX" && (
                <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-xs font-semibold text-foreground">
                        Curated Combo Box?
                      </span>
                      <p className="text-[11px] text-muted-foreground">
                        Enable if this gift contains multiple bundled items.
                      </p>
                    </div>
                    <Switch
                      checked={formData.isCombo}
                      onCheckedChange={(val) =>
                        setFormData((prev) => ({ ...prev, isCombo: val }))
                      }
                    />
                  </div>

                  {formData.isCombo && (
                    <div className="space-y-1 pt-1">
                      <label className="text-xs font-semibold text-foreground">
                        Combo Items (comma-separated)
                      </label>
                      <Input
                        placeholder="Vintage Wine, Chocolates, Scented Candle"
                        value={formData.comboItems}
                        onChange={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            comboItems: e.target.value,
                          }))
                        }
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-foreground">
                      Allow Custom Text / Engraving
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      Customers can enter custom text (e.g. name on jotter, mug, or plaque).
                    </p>
                  </div>
                  <Switch
                    checked={formData.allowPersonalization}
                    onCheckedChange={(val) =>
                      setFormData((prev) => ({ ...prev, allowPersonalization: val }))
                    }
                  />
                </div>
                {formData.allowPersonalization && (
                  <div className="space-y-1 pt-1">
                    <label className="text-xs font-semibold text-foreground">
                      Personalization Prompt (Optional)
                    </label>
                    <Input
                      placeholder="e.g. Name or text to print on jotter"
                      value={formData.personalizationLabel}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          personalizationLabel: e.target.value,
                        }))
                      }
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border/80 bg-muted/30 p-3">
                <span className="text-xs font-semibold text-foreground">
                  In Stock Immediately?
                </span>
                <Switch
                  checked={formData.inStock}
                  onCheckedChange={(val) =>
                    setFormData((prev) => ({ ...prev, inStock: val }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Variants Builder (Available for both Gift Boxes & Standard Items) */}
          <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-semibold text-foreground">
                  {formData.boxRole === "GIFT_BOX"
                    ? "Gift Box Variants (Sizes, Colors, Finishes)"
                    : "Product Variants (Optional)"}
                </h4>
                <p className="text-[11px] text-muted-foreground">
                  {formData.boxRole === "GIFT_BOX"
                    ? "Let shoppers pick a box color, size, or finish in Step 1 of Curate Your Box (with optional per-variant pricing)."
                    : "Add size, color, scent, or weight options with individual prices and stock."}
                </p>
              </div>
              {formData.variants.length > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  {formData.variants.length} option
                  {formData.variants.length === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {formData.variants.length > 0 && (
              <div className="space-y-1.5">
                {formData.variants.map((v, idx) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-card px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-semibold text-foreground">
                        {v.name}
                      </span>
                      <span className="font-mono text-primary">
                        ₦{Number(v.priceNaira || 0).toLocaleString()}
                      </span>
                      {v.costPriceNaira && (
                        <span className="font-mono text-[11px] text-muted-foreground">
                          (Cost ₦{Number(v.costPriceNaira).toLocaleString()})
                        </span>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        Stock: {v.stock}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => handleRemoveVariant(idx)}
                      aria-label={`Remove variant ${v.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <Input
                  placeholder={
                    formData.boxRole === "GIFT_BOX"
                      ? "e.g. Ivory & Gold (Medium)"
                      : "e.g. Midnight Blue / 500g"
                  }
                  value={variantInput.name}
                  onChange={(e) =>
                    setVariantInput((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  className="h-8 bg-card text-xs"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddVariant();
                    }
                  }}
                />
              </div>
              <div className="sm:col-span-3">
                <Input
                  type="number"
                  min={0}
                  step="any"
                  placeholder="Cost ₦ (opt)"
                  value={variantInput.costPriceNaira}
                  onChange={(e) => {
                    const nextCost = e.target.value;
                    const suggested = computeSuggestedPriceNaira(
                      formData.vendorId,
                      nextCost
                    );
                    setVariantInput((prev) => ({
                      ...prev,
                      costPriceNaira: nextCost,
                      priceNaira: suggested ?? prev.priceNaira,
                    }));
                  }}
                  className="h-8 bg-card font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <Input
                  type="number"
                  min={100}
                  step="any"
                  placeholder={
                    formData.priceNaira
                      ? `Sell ₦ (def: ${formData.priceNaira})`
                      : "Sell Price ₦ *"
                  }
                  value={variantInput.priceNaira}
                  onChange={(e) =>
                    setVariantInput((prev) => ({
                      ...prev,
                      priceNaira: e.target.value,
                    }))
                  }
                  className="h-8 bg-card font-mono text-xs"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddVariant();
                    }
                  }}
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddVariant}
                  className="h-8 w-full text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createProductMutation.isPending || isUploadingMedia}
            >
              {isUploadingMedia
                ? "Uploading Media..."
                : createProductMutation.isPending
                  ? "Creating..."
                  : "Save Product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
