"use client";

import * as React from "react";
import {
  Check,
  Pencil,
  Percent,
  Plus,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import type {
  DiscountRule,
  DiscountRuleType,
  DiscountScope,
  DiscountTriggerType,
} from "@givvly/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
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
} from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { formatNaira } from "@/lib/format";
import {
  useAdminDiscounts,
  useAdminProducts,
  useCreateAdminDiscount,
  useDeleteAdminDiscount,
  useUpdateAdminDiscount,
} from "../hooks/useAdmin";
import { useAdminPermissions } from "../permissions";

export function DiscountManagementView() {
  const { can } = useAdminPermissions();
  const canWrite = can("discounts:write");
  const canReadProducts = can("products:read");

  const discountsQuery = useAdminDiscounts();
  const productsQuery = useAdminProducts({ enabled: canWrite && canReadProducts });

  const createMutation = useCreateAdminDiscount();
  const updateMutation = useUpdateAdminDiscount();
  const deleteMutation = useDeleteAdminDiscount();

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingRule, setEditingRule] = React.useState<DiscountRule | null>(null);
  const [deletingRule, setDeletingRule] = React.useState<DiscountRule | null>(
    null
  );

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [discountType, setDiscountType] =
    React.useState<DiscountRuleType>("PERCENTAGE");
  const [percentInput, setPercentInput] = React.useState("5");
  const [amountNairaInput, setAmountNairaInput] = React.useState("3000");
  const [maxDiscountNairaInput, setMaxDiscountNairaInput] = React.useState("");
  const [triggerType, setTriggerType] =
    React.useState<DiscountTriggerType>("MIN_ITEMS");
  const [minItemsInput, setMinItemsInput] = React.useState("3");
  const [minAmountNairaInput, setMinAmountNairaInput] = React.useState("100000");
  const [scope, setScope] = React.useState<DiscountScope>("ALL_PHYSICAL");
  const [selectedProductIds, setSelectedProductIds] = React.useState<string[]>(
    []
  );
  const [productSearch, setProductSearch] = React.useState("");
  const [excludeSaleItems, setExcludeSaleItems] = React.useState(true);
  const [protectMargin, setProtectMargin] = React.useState(true);

  const rules = discountsQuery.data ?? [];
  const allProducts = productsQuery.data ?? [];

  const filteredProducts = React.useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    return allProducts
      .filter((p) => p.boxRole !== "EXCLUDED")
      .filter((p) => {
        if (!term) return true;
        return p.name.toLowerCase().includes(term);
      })
      .slice(0, 30);
  }, [allProducts, productSearch]);

  const openCreate = () => {
    setEditingRule(null);
    setName("");
    setDescription("");
    setIsActive(true);
    setDiscountType("PERCENTAGE");
    setPercentInput("5");
    setAmountNairaInput("3000");
    setMaxDiscountNairaInput("10000");
    setTriggerType("MIN_ITEMS");
    setMinItemsInput("3");
    setMinAmountNairaInput("100000");
    setScope("ALL_PHYSICAL");
    setSelectedProductIds([]);
    setProductSearch("");
    setExcludeSaleItems(true);
    setProtectMargin(true);
    setDialogOpen(true);
  };

  const openEdit = (rule: DiscountRule) => {
    setEditingRule(rule);
    setName(rule.name);
    setDescription(rule.description ?? "");
    setIsActive(rule.isActive);
    setDiscountType(rule.discountType);
    setPercentInput(String((rule.discountBps || 0) / 100));
    setAmountNairaInput(String(Math.round((rule.discountAmountKobo || 0) / 100)));
    setMaxDiscountNairaInput(
      rule.maxDiscountKobo ? String(Math.round(rule.maxDiscountKobo / 100)) : ""
    );
    setTriggerType(rule.triggerType);
    setMinItemsInput(String(rule.minItems ?? 3));
    setMinAmountNairaInput(
      String(Math.round((rule.minAmountKobo ?? 10_000_000) / 100))
    );
    setScope(rule.scope);
    setSelectedProductIds(rule.productIds ?? []);
    setProductSearch("");
    setExcludeSaleItems(rule.excludeSaleItems);
    setProtectMargin(rule.protectMargin);
    setDialogOpen(true);
  };

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      toast.error("Rule name must be at least 2 characters.");
      return;
    }

    const discountBps =
      discountType === "PERCENTAGE"
        ? Math.round((parseFloat(percentInput) || 0) * 100)
        : 0;
    const discountAmountKobo =
      discountType === "FIXED_AMOUNT"
        ? Math.round((parseFloat(amountNairaInput) || 0) * 100)
        : 0;
    const maxDiscountKobo = maxDiscountNairaInput.trim()
      ? Math.round((parseFloat(maxDiscountNairaInput) || 0) * 100)
      : null;

    if (discountType === "PERCENTAGE" && (discountBps <= 0 || discountBps > 5000)) {
      toast.error("Percentage must be between 0.5% and 50%.");
      return;
    }
    if (discountType === "FIXED_AMOUNT" && discountAmountKobo < 100) {
      toast.error("Fixed discount must be at least ₦1.");
      return;
    }
    if (scope === "SPECIFIC_PRODUCTS" && selectedProductIds.length === 0) {
      toast.error("Select at least one product for this rule.");
      return;
    }

    const payload = {
      name: trimmedName,
      description: description.trim() || null,
      isActive,
      discountType,
      discountBps,
      discountAmountKobo,
      maxDiscountKobo,
      triggerType,
      minItems:
        triggerType === "MIN_ITEMS"
          ? Math.max(1, parseInt(minItemsInput, 10) || 3)
          : null,
      minAmountKobo:
        triggerType === "MIN_AMOUNT"
          ? Math.max(100, Math.round((parseFloat(minAmountNairaInput) || 0) * 100))
          : null,
      scope,
      productIds: scope === "SPECIFIC_PRODUCTS" ? selectedProductIds : [],
      excludeSaleItems,
      protectMargin,
    };

    try {
      if (editingRule) {
        await updateMutation.mutateAsync({ id: editingRule.id, payload });
        toast.success(`Updated "${trimmedName}"`);
      } else {
        await createMutation.mutateAsync(payload);
        toast.success(`Created "${trimmedName}"`);
      }
      setDialogOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save discount rule"
      );
    }
  };

  const handleToggleActive = async (rule: DiscountRule, nextActive: boolean) => {
    try {
      await updateMutation.mutateAsync({
        id: rule.id,
        payload: { isActive: nextActive },
      });
      toast.success(
        `${rule.name} ${nextActive ? "enabled" : "paused"}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not toggle discount rule"
      );
    }
  };

  const handleDelete = async () => {
    if (!deletingRule) return;
    try {
      await deleteMutation.mutateAsync(deletingRule.id);
      toast.success(`Deleted "${deletingRule.name}"`);
      setDeletingRule(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete discount rule"
      );
    }
  };

  const percentNum = parseFloat(percentInput) || 0;
  const showMarginWarning =
    discountType === "PERCENTAGE" && percentNum >= 8 && !protectMargin;

  if (discountsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
            <Percent className="h-4 w-4 text-primary" />
            Active &amp; Scheduled Discount Rules ({rules.length})
          </h2>
          <p className="text-xs text-muted-foreground">
            Automatically reward multi-item orders, high-value carts, or specific
            products. Rules never stack — checkout applies the single best safe
            discount.
          </p>
        </div>

        {canWrite && (
          <Button size="sm" onClick={openCreate} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            Create Discount Rule
          </Button>
        )}
      </div>

      {rules.length === 0 ? (
        <Card className="border-dashed border-border bg-card">
          <CardContent className="flex flex-col items-center py-12 text-center space-y-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Tag className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-sm text-foreground">
                No discount rules configured yet
              </p>
              <p className="max-w-md text-xs text-muted-foreground">
                Create a rule like &quot;5% off 3+ items&quot; or &quot;₦3,000 off orders above ₦100,000&quot; with automatic margin protection.
              </p>
            </div>
            {canWrite && (
              <Button size="sm" onClick={openCreate} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" />
                Create First Rule
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {rules.map((rule) => {
            const discountSummary =
              rule.discountType === "PERCENTAGE"
                ? `${(rule.discountBps / 100).toFixed(rule.discountBps % 100 === 0 ? 0 : 1)}% OFF`
                : `${formatNaira(rule.discountAmountKobo)} OFF`;

            const triggerSummary =
              rule.triggerType === "MIN_ITEMS"
                ? `Orders with ${rule.minItems ?? 1}+ physical items`
                : `Subtotal ≥ ${formatNaira(rule.minAmountKobo ?? 0)}`;

            const scopeSummary =
              rule.scope === "CURATED_BOX"
                ? "Curated Boxes Only"
                : rule.scope === "SPECIFIC_PRODUCTS"
                  ? `${rule.productIds.length} Specific Product(s)`
                  : "All Physical Gifts";

            return (
              <Card
                key={rule.id}
                className={cn(
                  "border bg-card transition-all",
                  rule.isActive ? "border-primary/30" : "border-border/70 opacity-75"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="font-heading text-base font-bold">
                          {rule.name}
                        </CardTitle>
                        <Badge
                          variant={rule.isActive ? "default" : "secondary"}
                          className="text-[10px]"
                        >
                          {rule.isActive ? "Active" : "Paused"}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold"
                        >
                          {discountSummary}
                        </Badge>
                      </div>
                      {rule.description && (
                        <p className="text-xs text-muted-foreground">
                          {rule.description}
                        </p>
                      )}
                    </div>

                    {canWrite && (
                      <div className="flex items-center gap-1.5">
                        <Switch
                          checked={rule.isActive}
                          onCheckedChange={(val) =>
                            void handleToggleActive(rule, val)
                          }
                          aria-label={`Toggle ${rule.name}`}
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          onClick={() => openEdit(rule)}
                          title="Edit rule"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setDeletingRule(rule)}
                          title="Delete rule"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-2.5 text-xs">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                    <span>
                      <strong className="text-foreground">Trigger:</strong>{" "}
                      {triggerSummary}
                    </span>
                    <span>
                      <strong className="text-foreground">Scope:</strong>{" "}
                      {scopeSummary}
                    </span>
                    {rule.maxDiscountKobo && rule.discountType === "PERCENTAGE" && (
                      <span>
                        <strong className="text-foreground">Cap:</strong>{" "}
                        {formatNaira(rule.maxDiscountKobo)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {rule.protectMargin && (
                      <Badge
                        variant="outline"
                        className="text-[10px] gap-1 border-emerald-500/30 text-emerald-700 dark:text-emerald-300"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        Margin Protected
                      </Badge>
                    )}
                    {rule.excludeSaleItems && (
                      <Badge variant="outline" className="text-[10px]">
                        Excludes Sale Items
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px]">
                      Excludes VTU/Digital
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Rule Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <form onSubmit={handleSave} className="space-y-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Percent className="h-4 w-4 text-primary" />
                {editingRule ? `Edit: ${editingRule.name}` : "Create Discount Rule"}
              </DialogTitle>
              <DialogDescription>
                Configure item-count or cart-amount thresholds, scope, and profit
                protection.
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Rule Name *</label>
                <Input
                  placeholder="e.g. Bundle & Save 5% (3+ Items)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold">Description</label>
                <Input
                  placeholder="Optional customer-facing note"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            {/* Trigger & Threshold */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border/80 bg-muted/30 p-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Trigger Condition</label>
                <Select
                  value={triggerType}
                  onValueChange={(val: DiscountTriggerType) =>
                    setTriggerType(val)
                  }
                >
                  <SelectTrigger className="h-9 text-xs bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MIN_ITEMS" className="text-xs">
                      Minimum Number of Items
                    </SelectItem>
                    <SelectItem value="MIN_AMOUNT" className="text-xs">
                      Minimum Order Subtotal (₦)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {triggerType === "MIN_ITEMS" ? (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Minimum Physical Items *
                  </label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={minItemsInput}
                    onChange={(e) => setMinItemsInput(e.target.value)}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Minimum Subtotal (₦) *
                  </label>
                  <Input
                    type="number"
                    min="100"
                    step="1"
                    value={minAmountNairaInput}
                    onChange={(e) => setMinAmountNairaInput(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Discount Type & Value */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border/80 bg-muted/30 p-3.5 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Discount Type</label>
                <Select
                  value={discountType}
                  onValueChange={(val: DiscountRuleType) =>
                    setDiscountType(val)
                  }
                >
                  <SelectTrigger className="h-9 text-xs bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENTAGE" className="text-xs">
                      Percentage (%)
                    </SelectItem>
                    <SelectItem value="FIXED_AMOUNT" className="text-xs">
                      Fixed Naira (₦)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {discountType === "PERCENTAGE" ? (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">
                      Percentage Off (%) *
                    </label>
                    <Input
                      type="number"
                      min="0.5"
                      max="50"
                      step="0.5"
                      value={percentInput}
                      onChange={(e) => setPercentInput(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">
                      Max Cap (₦, Optional)
                    </label>
                    <Input
                      type="number"
                      min="100"
                      step="1"
                      placeholder="e.g. 10000"
                      value={maxDiscountNairaInput}
                      onChange={(e) => setMaxDiscountNairaInput(e.target.value)}
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-semibold">
                    Discount Amount (₦) *
                  </label>
                  <Input
                    type="number"
                    min="100"
                    step="1"
                    value={amountNairaInput}
                    onChange={(e) => setAmountNairaInput(e.target.value)}
                  />
                </div>
              )}
            </div>

            {showMarginWarning && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  <strong>Margin Warning:</strong> On standard 12%–18% markup
                  items, a {percentNum}% discount without{" "}
                  <strong>Protect Margin Floor</strong> enabled can result in a
                  loss after payment gateway fees.
                </p>
              </div>
            )}

            {/* Scope */}
            <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/30 p-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Applies To</label>
                <Select
                  value={scope}
                  onValueChange={(val: DiscountScope) => setScope(val)}
                >
                  <SelectTrigger className="h-9 text-xs bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL_PHYSICAL" className="text-xs">
                      All Physical Products (Excludes VTU/Digital)
                    </SelectItem>
                    <SelectItem value="CURATED_BOX" className="text-xs">
                      Curated Boxes Only
                    </SelectItem>
                    <SelectItem value="SPECIFIC_PRODUCTS" className="text-xs">
                      Specific Selected Products
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {scope === "SPECIFIC_PRODUCTS" && (
                <div className="space-y-2 pt-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search products..."
                      className="h-8 bg-card pl-8 text-xs"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-border bg-card divide-y divide-border/60">
                    {filteredProducts.map((p) => {
                      const checked = selectedProductIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleProduct(p.id)}
                          className={cn(
                            "flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors",
                            checked
                              ? "bg-primary/10 text-primary font-semibold"
                              : "hover:bg-muted/40"
                          )}
                        >
                          <span className="truncate">{p.name}</span>
                          {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {selectedProductIds.length} product(s) selected
                  </p>
                </div>
              )}
            </div>

            {/* Guardrails */}
            <div className="space-y-2.5 rounded-xl border border-border/80 bg-muted/20 p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Protect Margin Floor (Prevent Loss)
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Automatically caps the discount so net revenue never drops
                    below vendor cost + payment gateway fee.
                  </p>
                </div>
                <Switch
                  checked={protectMargin}
                  onCheckedChange={setProtectMargin}
                />
              </div>

              <div className="flex items-center justify-between border-t border-border/50 pt-2.5">
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Exclude Already-Discounted Products
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Prevents stacking order discounts on items that already have a
                    Compare-At sale price.
                  </p>
                </div>
                <Switch
                  checked={excludeSaleItems}
                  onCheckedChange={setExcludeSaleItems}
                />
              </div>

              <div className="flex items-center justify-between border-t border-border/50 pt-2.5">
                <p className="text-xs font-semibold text-foreground">
                  Rule Active Immediately
                </p>
                <Switch checked={isActive} onCheckedChange={setIsActive} />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {editingRule ? "Save Changes" : "Create Discount Rule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog
        open={Boolean(deletingRule)}
        onOpenChange={(open) => {
          if (!open) setDeletingRule(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive">
              Delete &quot;{deletingRule?.name}&quot;?
            </DialogTitle>
            <DialogDescription>
              This discount rule will be permanently removed and no longer apply
              at checkout.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingRule(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => void handleDelete()}
            >
              Delete Rule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
