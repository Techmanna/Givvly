"use client";

import * as React from "react";
import { Check, Smartphone, Wifi } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type {
  BillSpotDataPlan,
  BillSpotProviderInfo,
  BillSpotVtuType,
} from "@/features/catalog";
import {
  AIRTIME_PRESETS_NAIRA,
  type CheckoutFormHandle,
  type MismatchedNetworkEntry,
  type PlanDurationFilter,
  type PlanGroupKey,
  type RecentPhoneEntry,
} from "./checkout-types";
import { VtuDataPlanSelector } from "./VtuDataPlanSelector";
import { VtuPhoneInputSection } from "./VtuPhoneInputSection";

interface VtuCheckoutCardProps {
  form: CheckoutFormHandle;
  vtuType: BillSpotVtuType;
  onVtuTypeChange: (type: BillSpotVtuType) => void;
  watchedPhone: string | undefined;
  detectedNetwork: string | null;
  manualNetworkOverride: boolean;
  selectedProvider: string;
  onSelectProvider: (slug: string) => void;
  providers: BillSpotProviderInfo[];
  recentPhoneHistory: RecentPhoneEntry[];
  multiPhoneMode: boolean;
  setMultiPhoneMode: (enabled: boolean) => void;
  extraPhonesInput: string;
  setExtraPhonesInput: (val: string) => void;
  recipientsCount: number;
  mismatchedNetworkPhones: MismatchedNetworkEntry[];
  airtimeAmountNaira: number;
  setAirtimeAmountNaira: (amount: number) => void;
  filteredPlans: BillSpotDataPlan[];
  groupedPlans: Record<PlanGroupKey, BillSpotDataPlan[]>;
  selectedPlan: BillSpotDataPlan | undefined;
  setSelectedPlanId: (id: string) => void;
  planSearch: string;
  setPlanSearch: (q: string) => void;
  planDurationFilter: PlanDurationFilter;
  setPlanDurationFilter: (filter: PlanDurationFilter) => void;
  plansLoading: boolean;
}

export function VtuCheckoutCard(props: VtuCheckoutCardProps) {
  const {
    vtuType,
    onVtuTypeChange,
    selectedProvider,
    onSelectProvider,
    providers,
    airtimeAmountNaira,
    setAirtimeAmountNaira,
  } = props;

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-card via-card to-primary/5">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              Instant VTU Fulfillment
            </span>
            <CardTitle className="mt-1 font-display text-xl">
              Configure Airtime or Data Top-Up
            </CardTitle>
          </div>

          <div className="inline-flex rounded-xl border border-border bg-surface-subtle p-1">
            <button
              type="button"
              onClick={() => onVtuTypeChange("airtime")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                vtuType === "airtime"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Airtime
            </button>
            <button
              type="button"
              onClick={() => onVtuTypeChange("data")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                vtuType === "data"
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Wifi className="h-3.5 w-3.5" />
              Mobile Data
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        <VtuPhoneInputSection
          form={props.form}
          watchedPhone={props.watchedPhone}
          detectedNetwork={props.detectedNetwork}
          manualNetworkOverride={props.manualNetworkOverride}
          selectedProvider={selectedProvider}
          recentPhoneHistory={props.recentPhoneHistory}
          multiPhoneMode={props.multiPhoneMode}
          setMultiPhoneMode={props.setMultiPhoneMode}
          extraPhonesInput={props.extraPhonesInput}
          setExtraPhonesInput={props.setExtraPhonesInput}
          recipientsCount={props.recipientsCount}
          mismatchedNetworkPhones={props.mismatchedNetworkPhones}
        />

        {/* 2. Network Provider Selection */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              2. Network Provider
            </Label>
            <span className="text-[11px] text-ink-muted">
              Tap to change if number is ported
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {providers.map((prov) => {
              const isSelected =
                selectedProvider.toLowerCase() === prov.slug.toLowerCase();
              return (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => onSelectProvider(prov.slug)}
                  className={`relative flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                    isSelected
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <img
                    src={prov.logo}
                    alt={prov.name}
                    className="h-8 w-8 shrink-0 rounded-full border border-border object-cover bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">
                      {prov.name}
                    </p>
                    <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                      {prov.slug}
                    </p>
                  </div>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-primary" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Airtime Amount or Data Bundle Plan */}
        {vtuType === "airtime" ? (
          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              3. Choose Airtime Top-Up Amount (NGN)
            </Label>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {AIRTIME_PRESETS_NAIRA.map((preset) => {
                const active = airtimeAmountNaira === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAirtimeAmountNaira(preset)}
                    className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                        : "border-border bg-card text-ink hover:border-primary/40"
                    }`}
                  >
                    ₦{preset.toLocaleString()}
                  </button>
                );
              })}
            </div>
            <div className="pt-1">
              <Label htmlFor="customAirtimeNaira" className="text-xs text-ink-muted">
                Or enter custom amount in Naira (min ₦50)
              </Label>
              <Input
                id="customAirtimeNaira"
                type="number"
                min={50}
                max={500000}
                placeholder="e.g. 5000"
                value={airtimeAmountNaira === 0 ? "" : airtimeAmountNaira}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === "") {
                    setAirtimeAmountNaira(0);
                    return;
                  }
                  const parsed = Math.floor(Number(raw));
                  if (!Number.isNaN(parsed)) {
                    setAirtimeAmountNaira(Math.min(500000, Math.max(0, parsed)));
                  }
                }}
                onBlur={() => {
                  if (airtimeAmountNaira < 50) setAirtimeAmountNaira(50);
                }}
                className="mt-1 max-w-xs"
              />
            </div>
          </div>
        ) : (
          <VtuDataPlanSelector
            selectedProvider={selectedProvider}
            filteredPlans={props.filteredPlans}
            groupedPlans={props.groupedPlans}
            selectedPlan={props.selectedPlan}
            setSelectedPlanId={props.setSelectedPlanId}
            planSearch={props.planSearch}
            setPlanSearch={props.setPlanSearch}
            planDurationFilter={props.planDurationFilter}
            setPlanDurationFilter={props.setPlanDurationFilter}
            isLoading={props.plansLoading}
          />
        )}
      </CardContent>
    </Card>
  );
}
