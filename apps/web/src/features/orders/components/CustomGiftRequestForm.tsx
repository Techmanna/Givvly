"use client";

import * as React from "react";
import Link from "next/link";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  Gift,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  bespokeWishCategoryEnum,
  bespokeWrapStyleEnum,
  createBespokeWishPackageSchema,
  type CreateBespokeWishPackageInput,
} from "@givvly/contracts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthStore } from "@/stores/auth-store";
import { useCreateBespokeWishPackage } from "../hooks/useOrders";

const CATEGORY_LABELS: Record<
  (typeof bespokeWishCategoryEnum.options)[number],
  string
> = {
  LIFESTYLE: "Lifestyle & Everyday",
  BEAUTY_PERFUME: "Beauty & Fragrance",
  TECH_GADGETS: "Tech & Gadgets",
  FASHION_JEWELRY: "Fashion & Jewelry",
  HOME_LIVING: "Home & Living",
  GOURMET_DRINKS: "Gourmet & Drinks",
  BABY_KIDS: "Baby & Kids",
  BOOKS_KEEPSAKES: "Books, Jotters & Keepsakes",
  EXPERIENTIAL: "Experiences & Vouchers",
  OTHER: "Other / Custom",
};

const WRAP_STYLE_LABELS: Record<
  (typeof bespokeWrapStyleEnum.options)[number],
  string
> = {
  SIGNATURE_VELVET_BOX: "Signature Velvet Box",
  WOODEN_KEEPSAKE_CRATE: "Wooden Keepsake Crate",
  MINIMALIST_SATIN_WRAP: "Minimalist Satin Wrap",
  STANDARD_GIFT_BAG: "Standard Gift Bag",
};

const OCCASIONS = [
  "Birthday",
  "Anniversary",
  "Wedding",
  "Corporate / Appreciation",
  "Graduation",
  "Baby Shower",
  "Just Because",
  "Other",
];

const NIGERIAN_STATES = [
  "Lagos",
  "Abuja (FCT)",
  "Rivers",
  "Oyo",
  "Ogun",
  "Enugu",
  "Kano",
  "Kaduna",
  "Delta",
  "Edo",
  "Anambra",
  "Other",
];

export function CustomGiftRequestForm() {
  const user = useAuthStore((s) => s.user);
  const createMutation = useCreateBespokeWishPackage();
  const [submittedOrder, setSubmittedOrder] = React.useState<{
    orderNumber: string;
    trackingToken: string;
  } | null>(null);

  const form = useForm<CreateBespokeWishPackageInput>({
    resolver: zodResolver(createBespokeWishPackageSchema) as any,
    defaultValues: {
      buyerName: user?.name || "",
      buyerEmail: user?.email || "",
      buyerPhone: "",
      occasion: "Birthday",
      recipientName: "",
      recipientPhone: "",
      recipientEmail: "",
      street: "",
      area: "",
      city: "Lagos",
      state: "Lagos",
      wrapStyle: "SIGNATURE_VELVET_BOX",
      giftNote: "",
      targetBudgetHint: "",
      items: [
        {
          title: "",
          category: "BOOKS_KEEPSAKES",
          inspirationUrl: "",
          specs: "",
          targetBudgetHint: "",
          qty: 1,
        },
      ],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items",
  });

  React.useEffect(() => {
    if (user?.name && !form.getValues("buyerName")) {
      form.setValue("buyerName", user.name);
    }
    if (user?.email && !form.getValues("buyerEmail")) {
      form.setValue("buyerEmail", user.email);
    }
  }, [user, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const result = await createMutation.mutateAsync(values);
      setSubmittedOrder({
        orderNumber: result.number,
        trackingToken: result.trackingToken,
      });
      toast.success("Custom gift request submitted! Our concierge will quote it shortly.");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not submit your custom gift request. Please check the fields and try again."
      );
    }
  });

  if (submittedOrder) {
    return (
      <Card className="border-primary/25 bg-card">
        <CardContent className="flex flex-col items-center space-y-4 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-heading text-2xl font-bold text-foreground">
              Custom Gift Request Received
            </h2>
            <p className="text-sm text-muted-foreground">
              Reference <span className="font-semibold text-foreground">{submittedOrder.orderNumber}</span>.
              Our gifting concierge will review your specifications and email you a tailored quote shortly.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button asChild className="rounded-full">
              <Link href={`/orders/bespoke/${encodeURIComponent(submittedOrder.trackingToken)}`}>
                View Request Status
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => {
                setSubmittedOrder(null);
                form.reset();
              }}
            >
              Submit Another Request
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Items to Source / Customize */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle className="font-display text-xl flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              What would you like us to customize or source?
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Tell us the item (e.g. customized birthday jotter, engraved mug, branded hoodie), print text, colors, or inspiration link.
            </p>
          </div>
          {fields.length < 10 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full gap-1.5"
              onClick={() =>
                append({
                  title: "",
                  category: "BOOKS_KEEPSAKES",
                  inspirationUrl: "",
                  specs: "",
                  targetBudgetHint: "",
                  qty: 1,
                })
              }
            >
              <Plus className="h-3.5 w-3.5" />
              Add Item
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="rounded-2xl border border-border/80 bg-muted/20 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Item {index + 1}
                </span>
                {fields.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(index)}
                    className="h-7 px-2 text-xs text-danger hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Remove
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="space-y-1.5 sm:col-span-6">
                  <Label htmlFor={`items.${index}.title`}>Item Name *</Label>
                  <Input
                    id={`items.${index}.title`}
                    placeholder="e.g. Customized Hardcover Birthday Jotter"
                    {...form.register(`items.${index}.title`)}
                  />
                  {form.formState.errors.items?.[index]?.title && (
                    <p role="alert" className="text-xs text-danger">
                      {form.formState.errors.items[index]?.title?.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-4">
                  <Label>Category</Label>
                  <Select
                    value={form.watch(`items.${index}.category`)}
                    onValueChange={(val) =>
                      form.setValue(
                        `items.${index}.category`,
                        val as (typeof bespokeWishCategoryEnum.options)[number]
                      )
                    }
                  >
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {bespokeWishCategoryEnum.options.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor={`items.${index}.qty`}>Qty *</Label>
                  <Input
                    id={`items.${index}.qty`}
                    type="number"
                    min={1}
                    {...form.register(`items.${index}.qty`, { valueAsNumber: true })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`items.${index}.specs`}>
                  Customization Text, Color, Size & Details
                </Label>
                <Textarea
                  id={`items.${index}.specs`}
                  rows={2}
                  maxLength={300}
                  placeholder="e.g. Print 'Happy 25th Birthday Tolu' in gold foil on navy blue cover, A5 size"
                  {...form.register(`items.${index}.specs`)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`items.${index}.inspirationUrl`}>
                    Inspiration Link (Optional)
                  </Label>
                  <Input
                    id={`items.${index}.inspirationUrl`}
                    placeholder="https://instagram.com/..."
                    {...form.register(`items.${index}.inspirationUrl`)}
                  />
                  {form.formState.errors.items?.[index]?.inspirationUrl && (
                    <p role="alert" className="text-xs text-danger">
                      {form.formState.errors.items[index]?.inspirationUrl?.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`items.${index}.targetBudgetHint`}>
                    Item Budget Hint (Optional)
                  </Label>
                  <Input
                    id={`items.${index}.targetBudgetHint`}
                    placeholder="e.g. ₦10,000 - ₦15,000"
                    {...form.register(`items.${index}.targetBudgetHint`)}
                  />
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Occasion, Packaging & Budget */}
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-xl flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            Occasion & Packaging
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Occasion *</Label>
              <Select
                value={form.watch("occasion")}
                onValueChange={(val) => form.setValue("occasion", val)}
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OCCASIONS.map((occ) => (
                    <SelectItem key={occ} value={occ}>
                      {occ}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Preferred Wrapping</Label>
              <Select
                value={form.watch("wrapStyle")}
                onValueChange={(val) =>
                  form.setValue(
                    "wrapStyle",
                    val as (typeof bespokeWrapStyleEnum.options)[number]
                  )
                }
              >
                <SelectTrigger className="bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {bespokeWrapStyleEnum.options.map((ws) => (
                    <SelectItem key={ws} value={ws}>
                      {WRAP_STYLE_LABELS[ws]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="targetBudgetHint">Overall Budget Hint (Optional)</Label>
              <Input
                id="targetBudgetHint"
                placeholder="e.g. Under ₦50,000"
                {...form.register("targetBudgetHint")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="giftNote">Gift Card Note (Optional)</Label>
            <Textarea
              id="giftNote"
              rows={2}
              maxLength={500}
              placeholder="Write a heartfelt note to include with the gift..."
              {...form.register("giftNote")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Buyer & Recipient Details */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-lg">Your Contact Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="buyerName">Your Full Name *</Label>
              <Input id="buyerName" placeholder="Adaobi Okafor" {...form.register("buyerName")} />
              {form.formState.errors.buyerName && (
                <p role="alert" className="text-xs text-danger">
                  {form.formState.errors.buyerName.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="buyerEmail">Your Email (for quote) *</Label>
              <Input
                id="buyerEmail"
                type="email"
                placeholder="you@example.com"
                {...form.register("buyerEmail")}
              />
              {form.formState.errors.buyerEmail && (
                <p role="alert" className="text-xs text-danger">
                  {form.formState.errors.buyerEmail.message}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="buyerPhone">Your Phone / WhatsApp *</Label>
              <Input
                id="buyerPhone"
                placeholder="08012345678"
                {...form.register("buyerPhone")}
              />
              {form.formState.errors.buyerPhone && (
                <p role="alert" className="text-xs text-danger">
                  {form.formState.errors.buyerPhone.message}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-lg">Recipient & Delivery</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="recipientName">Recipient Name *</Label>
                <Input
                  id="recipientName"
                  placeholder="Tolu Adeyemi"
                  {...form.register("recipientName")}
                />
                {form.formState.errors.recipientName && (
                  <p role="alert" className="text-xs text-danger">
                    {form.formState.errors.recipientName.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recipientPhone">Recipient Phone *</Label>
                <Input
                  id="recipientPhone"
                  placeholder="08098765432"
                  {...form.register("recipientPhone")}
                />
                {form.formState.errors.recipientPhone && (
                  <p role="alert" className="text-xs text-danger">
                    {form.formState.errors.recipientPhone.message}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="street">Delivery Street Address *</Label>
              <Input
                id="street"
                placeholder="14 Admiralty Way"
                {...form.register("street")}
              />
              {form.formState.errors.street && (
                <p role="alert" className="text-xs text-danger">
                  {form.formState.errors.street.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="area">Area *</Label>
                <Input id="area" placeholder="Lekki Phase 1" {...form.register("area")} />
                {form.formState.errors.area && (
                  <p role="alert" className="text-xs text-danger">
                    {form.formState.errors.area.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="city">City *</Label>
                <Input id="city" placeholder="Lagos" {...form.register("city")} />
                {form.formState.errors.city && (
                  <p role="alert" className="text-xs text-danger">
                    {form.formState.errors.city.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>State *</Label>
                <Select
                  value={form.watch("state")}
                  onValueChange={(val) => form.setValue("state", val)}
                >
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NIGERIAN_STATES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {st}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card p-4">
        <p className="text-xs text-muted-foreground">
          No upfront payment required. We&apos;ll send a transparent quote to your email for approval first.
        </p>
        <Button
          type="submit"
          size="lg"
          disabled={createMutation.isPending}
          className="w-full sm:w-auto rounded-full px-8"
        >
          {createMutation.isPending ? "Submitting..." : "Request Custom Gift Quote"}
        </Button>
      </div>
    </form>
  );
}
