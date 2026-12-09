"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Money } from "@/components/shared/Money";
import { DELIVERY_CHARGES_NOTE, type ShippingZone } from "@givvly/contracts";
import type { CatalogProduct } from "@/features/catalog";
import {
  WRAPPING_FEE_KOBO,
  type CheckoutFormHandle,
} from "./checkout-types";

interface PersonalTouchCardProps {
  form: CheckoutFormHandle;
  isVtuProduct: boolean;
  effectiveProduct: CatalogProduct;
  showPersonalTouch: boolean;
  setShowPersonalTouch: React.Dispatch<React.SetStateAction<boolean>>;
  watchedGiftNote: string | undefined;
  watchedRecipient: string | undefined;
  personalizationText: string;
  setPersonalizationText: (val: string) => void;
  shippingZones: ShippingZone[];
  selectedShippingZone: ShippingZone | undefined;
  setSelectedShippingZoneId: (id: string) => void;
  onWrappingToggled: (nextVal: boolean) => void;
}

export function PersonalTouchCard({
  form,
  isVtuProduct,
  effectiveProduct,
  showPersonalTouch,
  setShowPersonalTouch,
  watchedGiftNote,
  watchedRecipient,
  personalizationText,
  setPersonalizationText,
  shippingZones,
  selectedShippingZone,
  setSelectedShippingZoneId,
  onWrappingToggled,
}: PersonalTouchCardProps) {
  if (isVtuProduct) {
    return (
      <Card className="border-border/80 bg-card">
        <button
          type="button"
          onClick={() => setShowPersonalTouch((prev) => !prev)}
          aria-expanded={showPersonalTouch}
          className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left"
        >
          <div>
            <p className="font-display text-base font-semibold text-ink">
              Personal Touch{" "}
              <span className="text-xs font-normal text-ink-muted">
                (Optional)
              </span>
            </p>
            <p className="text-xs text-ink-muted">
              {watchedGiftNote?.trim() || watchedRecipient?.trim()
                ? [
                    watchedRecipient?.trim()
                      ? `To: ${watchedRecipient.trim()}`
                      : null,
                    watchedGiftNote?.trim()
                      ? `"${watchedGiftNote.trim().slice(0, 40)}${watchedGiftNote.trim().length > 40 ? "..." : ""}"`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" • ")
                : "Add a recipient name or gift message"}
            </p>
          </div>
          {showPersonalTouch ? (
            <ChevronUp className="h-4 w-4 text-ink-muted shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-ink-muted shrink-0" />
          )}
        </button>

        {showPersonalTouch && (
          <CardContent className="space-y-4 border-t border-border/60 pt-4">
            <div className="space-y-1.5">
              <Label htmlFor="recipientName">
                Recipient name / label{" "}
                <span className="font-normal text-ink-muted">(optional)</span>
              </Label>
              <Input
                id="recipientName"
                autoComplete="name"
                enterKeyHint="next"
                placeholder="e.g. Chidinma Eze (Optional)"
                {...form.register("recipientName")}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="giftNote">
                SMS / Notification gift message (optional)
              </Label>
              <Textarea
                id="giftNote"
                rows={3}
                maxLength={300}
                placeholder="Write a sweet message to accompany your airtime/data gift..."
                {...form.register("giftNote")}
              />
              {form.formState.errors.giftNote && (
                <p role="alert" className="text-xs text-danger">
                  {form.formState.errors.giftNote.message}
                </p>
              )}
            </div>
          </CardContent>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">Personal Touch</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {effectiveProduct?.allowPersonalization && (
          <div className="space-y-1.5 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
            <Label htmlFor="personalizationText">
              {effectiveProduct.personalizationLabel ||
                "Custom text / name to print or engrave"}{" "}
              (optional)
            </Label>
            <Input
              id="personalizationText"
              maxLength={200}
              placeholder="e.g. Happy Birthday Adaobi"
              value={personalizationText}
              onChange={(e) => setPersonalizationText(e.target.value)}
              className="bg-background"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="giftNote">Printed gift card note (optional)</Label>
          <Textarea
            id="giftNote"
            rows={3}
            maxLength={300}
            placeholder="Write a warm note to include inside the package..."
            {...form.register("giftNote")}
          />
          {form.formState.errors.giftNote && (
            <p role="alert" className="text-xs text-danger">
              {form.formState.errors.giftNote.message}
            </p>
          )}
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/30 p-3.5">
          <Checkbox
            id="isSurprise"
            checked={Boolean(form.watch("isSurprise"))}
            onCheckedChange={(checked) =>
              form.setValue("isSurprise", Boolean(checked))
            }
          />
          <div className="space-y-0.5">
            <Label htmlFor="isSurprise" className="cursor-pointer font-medium">
              Keep my identity hidden (Surprise / Mystery Gift)
            </Label>
            <p className="text-xs text-ink-muted">
              We won&apos;t reveal your name on the gift card, packaging, or delivery coordination call.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="preferredDeliveryDate">
              Preferred delivery date (optional)
            </Label>
            <Input
              id="preferredDeliveryDate"
              type="date"
              min={new Date().toISOString().split("T")[0]}
              {...form.register("preferredDeliveryDate")}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="deliveryTimingNote">
              Delivery timing note (optional)
            </Label>
            <Input
              id="deliveryTimingNote"
              maxLength={160}
              placeholder="e.g. Deliver between 2pm and 5pm"
              {...form.register("deliveryTimingNote")}
            />
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-border bg-surface-subtle p-3.5">
          <Checkbox
            id="wrapping"
            checked={Boolean(form.watch("wrapping"))}
            onCheckedChange={(checked) => onWrappingToggled(Boolean(checked))}
          />
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <Label htmlFor="wrapping" className="cursor-pointer font-medium">
                Add Blush &amp; Gold luxury gift wrapping (+
                <Money amountKobo={WRAPPING_FEE_KOBO} />)
              </Label>
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                Celebration Ready
              </span>
            </div>
            <p className="text-xs text-ink-muted">
              Hand-wrapped in Lagos with satin ribbon, gold wax seal, and your printed keepsake card.
            </p>
          </div>
        </div>

        {shippingZones.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <Label className="text-xs font-semibold text-ink">
              Delivery Zone &amp; Shipping
            </Label>
            <div className="space-y-2">
              {shippingZones.map((zone) => {
                const isSelected = selectedShippingZone?.id === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setSelectedShippingZoneId(zone.id)}
                    className={`w-full rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-ink">
                          {zone.name}
                          {zone.etaLabel ? ` (${zone.etaLabel})` : ""}
                        </p>
                        <p className="text-[11px] text-ink-muted">{zone.areas}</p>
                        {zone.deliveryNote && (
                          <p className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
                            {zone.deliveryNote}
                          </p>
                        )}
                      </div>
                      <Money
                        amountKobo={zone.priceKobo}
                        className="shrink-0 text-xs font-bold text-ink"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/40 p-3 space-y-1">
              <p className="text-[11px] font-bold text-ink">
                A note about delivery charges
              </p>
              <p className="text-[11px] leading-relaxed text-ink-muted">
                {DELIVERY_CHARGES_NOTE}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
