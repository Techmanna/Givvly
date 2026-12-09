"use client";

import * as React from "react";
import { AlertCircle, Check, Clock, Users } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type {
  CheckoutFormHandle,
  MismatchedNetworkEntry,
  RecentPhoneEntry,
} from "./checkout-types";

interface VtuPhoneInputSectionProps {
  form: CheckoutFormHandle;
  watchedPhone: string | undefined;
  detectedNetwork: string | null;
  manualNetworkOverride: boolean;
  selectedProvider: string;
  recentPhoneHistory: RecentPhoneEntry[];
  multiPhoneMode: boolean;
  setMultiPhoneMode: (enabled: boolean) => void;
  extraPhonesInput: string;
  setExtraPhonesInput: (val: string) => void;
  recipientsCount: number;
  mismatchedNetworkPhones: MismatchedNetworkEntry[];
}

export function VtuPhoneInputSection({
  form,
  watchedPhone,
  detectedNetwork,
  manualNetworkOverride,
  selectedProvider,
  recentPhoneHistory,
  multiPhoneMode,
  setMultiPhoneMode,
  extraPhonesInput,
  setExtraPhonesInput,
  recipientsCount,
  mismatchedNetworkPhones,
}: VtuPhoneInputSectionProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor="vtuRecipientPhone"
          className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
        >
          1. Recipient Phone Number (NG) *
        </Label>
        {detectedNetwork && (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
            <Check className="h-3 w-3" />
            {manualNetworkOverride
              ? `Detected ${detectedNetwork.toUpperCase()} (Overridden)`
              : `Auto-detected: ${detectedNetwork.toUpperCase()}`}
          </span>
        )}
      </div>

      <Input
        id="vtuRecipientPhone"
        type="tel"
        inputMode="tel"
        placeholder="08031234567 (or paste multiple separated by commas)"
        {...form.register("recipientPhone", {
          onChange: (e) => {
            const raw = String(e.target.value || "");
            if (/[\n,;]/.test(raw)) {
              const parts = raw
                .split(/[\n,;]+/)
                .map((s) => s.trim())
                .filter(Boolean);
              if (parts.length > 1) {
                form.setValue("recipientPhone", parts[0]!, {
                  shouldValidate: true,
                });
                setMultiPhoneMode(true);
                setExtraPhonesInput(
                  Array.from(new Set(parts.slice(1))).join(", ")
                );
              }
            }
          },
        })}
      />
      {form.formState.errors.recipientPhone && (
        <p role="alert" className="text-xs text-danger">
          {form.formState.errors.recipientPhone.message}
        </p>
      )}

      <div className="pt-1">
        <button
          type="button"
          onClick={() => {
            const next = !multiPhoneMode;
            setMultiPhoneMode(next);
            if (!next) setExtraPhonesInput("");
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <Users className="h-3.5 w-3.5" />
          <span>
            {multiPhoneMode
              ? "Hide bulk numbers"
              : "+ Send to multiple numbers (up to 50)"}
          </span>
          {multiPhoneMode && recipientsCount > 1 && (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold">
              {recipientsCount} numbers
            </span>
          )}
        </button>

        {multiPhoneMode && (
          <div className="mt-2 space-y-2 rounded-xl border border-border bg-surface-subtle p-3">
            <Label htmlFor="extraPhones" className="text-xs">
              Additional {selectedProvider.toUpperCase()} numbers (comma or newline separated)
            </Label>
            <Textarea
              id="extraPhones"
              rows={2}
              value={extraPhonesInput}
              onChange={(e) => setExtraPhonesInput(e.target.value)}
              placeholder="08166551496, 08061234567"
              className="bg-background text-xs font-mono"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>
                Active recipients:{" "}
                <strong className="text-ink">{recipientsCount}</strong> number
                {recipientsCount === 1 ? "" : "s"} (max 50)
              </span>
              <span>Same network ({selectedProvider.toUpperCase()}) only</span>
            </div>

            {mismatchedNetworkPhones.length > 0 && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 p-2.5 text-xs text-danger"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  All bulk numbers must be on{" "}
                  <strong>{selectedProvider.toUpperCase()}</strong>. Mismatched:{" "}
                  {mismatchedNetworkPhones
                    .map((m) => `${m.phone} (${m.network?.toUpperCase()})`)
                    .join(", ")}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {recentPhoneHistory.length > 0 && (
        <div className="pt-1">
          <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-ink-muted">
            <Clock className="h-3 w-3 text-primary" />
            <span>Recent numbers (tap to auto-fill &amp; detect network):</span>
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
  );
}
