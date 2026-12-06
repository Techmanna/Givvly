"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronsUpDown,
  Copy,
  ExternalLink,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Money } from "@/components/shared/Money";
import {
  useAdminProducts,
  useAdminShippingZones,
  useCreateAdminOrder,
} from "../hooks/useAdmin";
import { useTaxSettings } from "@/features/orders/hooks/useOrders";

type OrderItemDraft = {
  mode: "CATALOG" | "CUSTOM";
  productId: string;
  title: string;
  unitPriceNaira: string;
  qty: number;
  personalizationText: string;
};

type CatalogProductOption = {
  id: string;
  name: string;
  priceKobo: number;
  category?: string;
};

function CatalogProductCombobox({
  products,
  value,
  onChange,
}: {
  products: CatalogProductOption[];
  value: string;
  onChange: (productId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selected = products.find((p) => p.id === value);
  const q = query.trim().toLowerCase();
  const filtered = q
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.category && p.category.toLowerCase().includes(q))
      )
    : products;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-9 w-full justify-between px-3 text-xs font-normal bg-background"
        >
          <span className="truncate">
            {selected
              ? `${selected.name} (₦${Math.round(selected.priceKobo / 100).toLocaleString()})`
              : "Search & select a product..."}
          </span>
          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[340px] sm:w-[400px] p-2" align="start">
        <div className="relative mb-2">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search products by name or category..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 pl-8 text-xs"
            autoFocus
          />
        </div>
        <div className="max-h-56 overflow-y-auto space-y-0.5">
          {filtered.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No matching products found.
            </p>
          ) : (
            filtered.map((p) => {
              const isSelected = p.id === value;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onChange(p.id);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted ${
                    isSelected ? "bg-primary/10 font-medium text-primary" : ""
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Check
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? "opacity-100 text-primary" : "opacity-0"
                      }`}
                    />
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    ₦{Math.round(p.priceKobo / 100).toLocaleString()}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function CreateAdminOrderDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const productsQuery = useAdminProducts({ enabled: open });
  const zonesQuery = useAdminShippingZones();
  const createOrderMutation = useCreateAdminOrder();
  const { data: taxSettings } = useTaxSettings();

  const products = productsQuery.data ?? [];
  const zones = (zonesQuery.data ?? []).filter((z) => z.enabled !== false);

  const [customerName, setCustomerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [street, setStreet] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("Lagos");
  const [state, setState] = useState("Lagos");
  const [shippingZoneId, setShippingZoneId] = useState<string>("NONE");
  const [customDeliveryNaira, setCustomDeliveryNaira] = useState("");
  const [discountNaira, setDiscountNaira] = useState("");
  const [giftNote, setGiftNote] = useState("");
  const [adminNote, setAdminNote] = useState("");

  const [items, setItems] = useState<OrderItemDraft[]>([
    {
      mode: "CATALOG",
      productId: "",
      title: "",
      unitPriceNaira: "",
      qty: 1,
      personalizationText: "",
    },
  ]);

  const [createdResult, setCreatedResult] = useState<{
    orderId: string;
    orderNumber: string;
    paymentUrl: string;
    totalKobo: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const resetForm = () => {
    setCustomerName("");
    setBuyerEmail("");
    setBuyerPhone("");
    setRecipientName("");
    setRecipientPhone("");
    setStreet("");
    setArea("");
    setCity("Lagos");
    setState("Lagos");
    setShippingZoneId("NONE");
    setCustomDeliveryNaira("");
    setDiscountNaira("");
    setGiftNote("");
    setAdminNote("");
    setItems([
      {
        mode: "CATALOG",
        productId: "",
        title: "",
        unitPriceNaira: "",
        qty: 1,
        personalizationText: "",
      },
    ]);
    setCreatedResult(null);
    setCopied(false);
  };

  const subtotalKobo = items.reduce((sum, item) => {
    const unitKobo =
      item.mode === "CATALOG"
        ? products.find((p) => p.id === item.productId)?.priceKobo ?? 0
        : Math.round((parseFloat(item.unitPriceNaira) || 0) * 100);
    return sum + unitKobo * Math.max(1, item.qty);
  }, 0);

  const discountKobo = Math.min(
    Math.round((parseFloat(discountNaira) || 0) * 100),
    subtotalKobo
  );
  const discountedSubtotalKobo = Math.max(0, subtotalKobo - discountKobo);
  const selectedZone = zones.find((z) => z.id === shippingZoneId);
  const deliveryFeeKobo = customDeliveryNaira.trim()
    ? Math.round((parseFloat(customDeliveryNaira) || 0) * 100)
    : selectedZone?.priceKobo ?? 0;
  const vatRate = taxSettings?.vatEnabled
    ? (taxSettings.vatRatePercent ?? 7.5) / 100
    : 0;
  const giftVatKobo = Math.round(discountedSubtotalKobo * vatRate);
  const totalKobo = discountedSubtotalKobo + giftVatKobo + deliveryFeeKobo;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerEmail.trim()) {
      toast.error("Customer email is required to generate receipt & payment link.");
      return;
    }
    if (!recipientName.trim() || !recipientPhone.trim()) {
      toast.error("Recipient name and phone are required.");
      return;
    }
    if (!street.trim() || !area.trim()) {
      toast.error("Delivery street and area are required.");
      return;
    }

    const payloadItems = [];
    for (const item of items) {
      if (item.mode === "CATALOG") {
        if (!item.productId) {
          toast.error("Please select a product for each catalog item row.");
          return;
        }
        payloadItems.push({
          productId: item.productId,
          qty: Math.max(1, item.qty),
          personalizationText: item.personalizationText.trim() || undefined,
        });
      } else {
        const priceNum = parseFloat(item.unitPriceNaira);
        if (!item.title.trim() || isNaN(priceNum) || priceNum < 1) {
          toast.error("Custom items require a title and valid unit price (₦1+).");
          return;
        }
        payloadItems.push({
          title: item.title.trim(),
          unitPriceKobo: Math.round(priceNum * 100),
          qty: Math.max(1, item.qty),
          personalizationText: item.personalizationText.trim() || undefined,
        });
      }
    }

    try {
      const res = await createOrderMutation.mutateAsync({
        customerName: customerName.trim() || undefined,
        buyerEmail: buyerEmail.trim(),
        buyerPhone: buyerPhone.trim() || undefined,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        address: {
          street: street.trim(),
          area: area.trim(),
          city: city.trim() || "Lagos",
          state: state.trim() || "Lagos",
        },
        shippingZoneId: shippingZoneId !== "NONE" ? shippingZoneId : undefined,
        customDeliveryFeeKobo: customDeliveryNaira.trim()
          ? Math.round((parseFloat(customDeliveryNaira) || 0) * 100)
          : undefined,
        discountKobo,
        giftNote: giftNote.trim() || undefined,
        adminNote: adminNote.trim() || undefined,
        items: payloadItems,
      });

      const origin =
        typeof window !== "undefined" ? window.location.origin : "";
      setCreatedResult({
        orderId: res.order.id,
        orderNumber: res.order.number,
        paymentUrl: `${origin}${res.paymentPath}`,
        totalKobo: res.order.totalKobo,
      });
      toast.success(`Order #${res.order.number} created!`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not create order"
      );
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) resetForm();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Order on Behalf of Customer</DialogTitle>
          <DialogDescription>
            Record an offline/social-media order and generate a shareable payment link (Gateway or Official Bank Transfer).
          </DialogDescription>
        </DialogHeader>

        {createdResult ? (
          <div className="space-y-4 py-2">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-2">
              <p className="text-sm font-semibold text-foreground">
                Order #{createdResult.orderNumber} Created
              </p>
              <p className="text-xs text-muted-foreground">
                Total Due: <Money amountKobo={createdResult.totalKobo} className="font-bold text-foreground" />
              </p>
              <div className="space-y-1.5 pt-1">
                <Label className="text-xs">Shareable Customer Payment Link</Label>
                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={createdResult.paymentUrl}
                    className="text-xs font-mono bg-background"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(createdResult.paymentUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                      toast.success("Payment link copied!");
                    }}
                  >
                    {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/admin/orders/${createdResult.orderId}`}>
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Open Order Details
                </Link>
              </Button>
              <Button type="button" size="sm" onClick={resetForm}>
                Create Another Order
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Order Items
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setItems((prev) => [
                      ...prev,
                      {
                        mode: "CATALOG",
                        productId: "",
                        title: "",
                        unitPriceNaira: "",
                        qty: 1,
                        personalizationText: "",
                      },
                    ])
                  }
                  className="h-7 text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Item
                </Button>
              </div>

              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border/80 bg-muted/20 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Select
                      value={item.mode}
                      onValueChange={(val: "CATALOG" | "CUSTOM") =>
                        setItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, mode: val } : row
                          )
                        )
                      }
                    >
                      <SelectTrigger className="h-8 w-44 text-xs bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="CATALOG" className="text-xs">
                          Catalog Product
                        </SelectItem>
                        <SelectItem value="CUSTOM" className="text-xs">
                          Custom / Bespoke Item
                        </SelectItem>
                      </SelectContent>
                    </Select>

                    {items.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setItems((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="h-7 px-2 text-xs text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>

                  {item.mode === "CATALOG" ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <div className="sm:col-span-3">
                        <CatalogProductCombobox
                          products={products}
                          value={item.productId}
                          onChange={(val) =>
                            setItems((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, productId: val } : row
                              )
                            )
                          }
                        />
                      </div>
                      <Input
                        type="number"
                        min={1}
                        value={item.qty}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, qty: Math.max(1, Number(e.target.value) || 1) }
                                : row
                            )
                          )
                        }
                        className="h-9 text-xs bg-background"
                        placeholder="Qty"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <Input
                        placeholder="Item title (e.g. Custom Birthday Jotter)"
                        value={item.title}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, title: e.target.value } : row
                            )
                          )
                        }
                        className="h-9 text-xs bg-background sm:col-span-2"
                      />
                      <Input
                        type="number"
                        min={1}
                        placeholder="Unit Price (₦)"
                        value={item.unitPriceNaira}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, unitPriceNaira: e.target.value } : row
                            )
                          )
                        }
                        className="h-9 text-xs bg-background"
                      />
                      <Input
                        type="number"
                        min={1}
                        placeholder="Qty"
                        value={item.qty}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, qty: Math.max(1, Number(e.target.value) || 1) }
                                : row
                            )
                          )
                        }
                        className="h-9 text-xs bg-background"
                      />
                    </div>
                  )}

                  <Input
                    placeholder="Personalization / custom print text (optional)"
                    value={item.personalizationText}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((row, i) =>
                          i === idx
                            ? { ...row, personalizationText: e.target.value }
                            : row
                        )
                      )
                    }
                    className="h-8 text-xs bg-background"
                  />
                </div>
              ))}
            </div>

            {/* Customer & Recipient */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Customer Email *</Label>
                <Input
                  type="email"
                  required
                  placeholder="customer@example.com"
                  value={buyerEmail}
                  onChange={(e) => setBuyerEmail(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Customer Name</Label>
                <Input
                  placeholder="Adaobi Okafor"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Customer Phone</Label>
                <Input
                  placeholder="08012345678"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Recipient Name *</Label>
                <Input
                  required
                  placeholder="Tolu Adeyemi"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Recipient Phone *</Label>
                <Input
                  required
                  placeholder="08098765432"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Delivery Address */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Street Address *</Label>
                <Input
                  required
                  placeholder="14 Admiralty Way"
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Area / Neighbourhood *</Label>
                <Input
                  required
                  placeholder="Lekki Phase 1"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">City *</Label>
                <Input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">State *</Label>
                <Input
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Shipping, Discount & Notes */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs">Shipping Zone</Label>
                <Select value={shippingZoneId} onValueChange={setShippingZoneId}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="No shipping zone" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE" className="text-xs">
                      None / Custom Fee
                    </SelectItem>
                    {zones.map((z) => (
                      <SelectItem key={z.id} value={z.id} className="text-xs">
                        {z.name} (₦{Math.round(z.priceKobo / 100).toLocaleString()})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Delivery Fee Override (₦)</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="Leave blank for zone fee"
                  value={customDeliveryNaira}
                  onChange={(e) => setCustomDeliveryNaira(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Discount (₦, Optional)</Label>
                <Input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={discountNaira}
                  onChange={(e) => setDiscountNaira(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Gift Card Note (Optional)</Label>
                <Textarea
                  rows={2}
                  placeholder="Message for recipient..."
                  value={giftNote}
                  onChange={(e) => setGiftNote(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Admin Internal Note (Optional)</Label>
                <Textarea
                  rows={2}
                  placeholder="e.g. Ordered via Instagram DM"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/80 bg-muted/30 px-4 py-3 text-xs">
              <span className="text-muted-foreground">
                {taxSettings?.vatEnabled
                  ? `Estimated Total (incl. ${taxSettings.vatRatePercent ?? 7.5}% VAT & delivery):`
                  : "Estimated Total (incl. delivery):"}
              </span>
              <Money amountKobo={totalKobo} className="text-base font-bold text-primary" />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createOrderMutation.isPending}>
                {createOrderMutation.isPending ? "Creating..." : "Create Order & Generate Link"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
