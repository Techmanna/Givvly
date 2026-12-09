"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Order, SavedAddress } from "../../types";
import {
  SavedAddressSelector,
  SaveAddressToggle,
} from "../SavedAddressSelector";
import type { CheckoutFormHandle, RecentPhoneEntry } from "./checkout-types";

interface RecipientDeliveryCardProps {
  form: CheckoutFormHandle;
  selectedAddressId: string | null;
  onSelectAddress: (addr: SavedAddress) => void;
  onClearSelection: () => void;
  pastOrders: Order[];
  watchedPhone: string | undefined;
  recentPhoneHistory: RecentPhoneEntry[];
  saveAddressEnabled: boolean;
  onToggleSaveAddress: (enabled: boolean) => void;
  addressLabel: string;
  onLabelChange: (label: string) => void;
  onSaveNow: () => void;
  canSaveNow: boolean;
}

export function RecipientDeliveryCard({
  form,
  selectedAddressId,
  onSelectAddress,
  onClearSelection,
  pastOrders,
  watchedPhone,
  recentPhoneHistory,
  saveAddressEnabled,
  onToggleSaveAddress,
  addressLabel,
  onLabelChange,
  onSaveNow,
  canSaveNow,
}: RecipientDeliveryCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-display text-xl">
          Recipient &amp; Delivery Details
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <SavedAddressSelector
          selectedAddressId={selectedAddressId}
          onSelectAddress={onSelectAddress}
          onClearSelection={onClearSelection}
          pastOrders={pastOrders}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="recipientPhone">Recipient phone (NG) *</Label>
            <Input
              id="recipientPhone"
              placeholder="08031234567"
              {...form.register("recipientPhone")}
            />
            {form.formState.errors.recipientPhone && (
              <p role="alert" className="text-xs text-danger">
                {form.formState.errors.recipientPhone.message}
              </p>
            )}

            {recentPhoneHistory.length > 0 && (
              <div className="pt-1.5">
                <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                  <Clock className="h-3 w-3 text-primary" />
                  <span>Sent to in the past (click to use):</span>
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recentPhoneHistory.map((item) => {
                    const isSelected = watchedPhone === item.phone;
                    return (
                      <button
                        key={item.phone}
                        type="button"
                        onClick={() => {
                          form.setValue("recipientPhone", item.phone, {
                            shouldValidate: true,
                          });
                          if (item.name && !form.getValues("recipientName")) {
                            form.setValue("recipientName", item.name);
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition ${
                          isSelected
                            ? "border-primary bg-primary/10 font-semibold text-primary"
                            : "border-border bg-surface-subtle text-ink hover:border-primary/40"
                        }`}
                      >
                        <span className="font-mono">{item.phone}</span>
                        {item.name && (
                          <span className="text-ink-muted">• {item.name}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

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
            {form.formState.errors.recipientName && (
              <p role="alert" className="text-xs text-danger">
                {form.formState.errors.recipientName.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="street">Street address</Label>
          <Input
            id="street"
            autoComplete="street-address"
            enterKeyHint="next"
            placeholder="14 Admiralty Way, Lekki Phase 1"
            {...form.register("street")}
          />
          {form.formState.errors.street && (
            <p role="alert" className="text-xs text-danger">
              {form.formState.errors.street.message}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="area">Area</Label>
            <Input
              id="area"
              autoComplete="address-level3"
              enterKeyHint="next"
              placeholder="Lekki Phase 1"
              {...form.register("area")}
            />
            {form.formState.errors.area && (
              <p role="alert" className="text-xs text-danger">
                {form.formState.errors.area.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              autoComplete="address-level2"
              enterKeyHint="next"
              placeholder="Lagos"
              {...form.register("city")}
            />
            {form.formState.errors.city && (
              <p role="alert" className="text-xs text-danger">
                {form.formState.errors.city.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="state">State</Label>
            <Input
              id="state"
              autoComplete="address-level1"
              enterKeyHint="next"
              placeholder="Lagos"
              {...form.register("state")}
            />
            {form.formState.errors.state && (
              <p role="alert" className="text-xs text-danger">
                {form.formState.errors.state.message}
              </p>
            )}
          </div>
        </div>

        <SaveAddressToggle
          enabled={saveAddressEnabled}
          onToggle={onToggleSaveAddress}
          label={addressLabel}
          onLabelChange={onLabelChange}
          onSaveNow={onSaveNow}
          canSaveNow={canSaveNow}
        />
      </CardContent>
    </Card>
  );
}
