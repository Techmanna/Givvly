"use client";

import * as React from "react";
import {
  useVtuPlans,
  useVtuProviders,
  type BillSpotVtuType,
} from "@/features/catalog";
import {
  detectNigerianNetwork,
  normalizeNigerianPhoneDigits,
} from "../../utils/nigerian-network";
import type { PlanDurationFilter } from "./checkout-types";
import {
  findMismatchedNetworkPhones,
  groupDataPlansByDuration,
  parseVtuPhones,
} from "./checkout-helpers";

interface UseVtuCheckoutStateParams {
  isVtuProduct: boolean;
  productSlug: string;
  digitalKind?: string;
  watchedPhone: string | undefined;
  watchedGiftNote: string | undefined;
  sendRecipientSms: boolean;
  setSendRecipientSms: (val: boolean) => void;
}

export function useVtuCheckoutState({
  isVtuProduct,
  productSlug,
  digitalKind,
  watchedPhone,
  watchedGiftNote,
  sendRecipientSms,
  setSendRecipientSms,
}: UseVtuCheckoutStateParams) {
  const initialVtuType: BillSpotVtuType =
    digitalKind === "DATA" || productSlug.includes("data")
      ? "data"
      : "airtime";

  const [vtuType, setVtuType] = React.useState<BillSpotVtuType>(initialVtuType);
  const [selectedProvider, setSelectedProvider] = React.useState<string>("mtn");
  const [manualNetworkOverride, setManualNetworkOverride] = React.useState(false);
  const lastPhonePrefixRef = React.useRef<string>("");
  const [selectedPlanId, setSelectedPlanId] = React.useState<string>("");
  const [planSearch, setPlanSearch] = React.useState<string>("");
  const [planDurationFilter, setPlanDurationFilter] =
    React.useState<PlanDurationFilter>("ALL");
  const [airtimeAmountNaira, setAirtimeAmountNaira] = React.useState<number>(1000);
  const [multiPhoneMode, setMultiPhoneMode] = React.useState<boolean>(false);
  const [extraPhonesInput, setExtraPhonesInput] = React.useState<string>("");

  const providersQuery = useVtuProviders(vtuType);
  const plansQuery = useVtuPlans(
    vtuType === "data" ? selectedProvider : "",
    isVtuProduct && vtuType === "data"
  );
  const providers = providersQuery.data?.providers ?? [];
  const allPlans = React.useMemo(
    () => plansQuery.data?.plans ?? [],
    [plansQuery.data?.plans]
  );

  React.useEffect(() => {
    if (
      vtuType === "data" &&
      allPlans.length > 0 &&
      !allPlans.some((p) => p.bill_item_identifier === selectedPlanId)
    ) {
      setSelectedPlanId(allPlans[0]!.bill_item_identifier);
    }
  }, [vtuType, allPlans, selectedPlanId]);

  const selectedPlan = React.useMemo(
    () =>
      allPlans.find((p) => p.bill_item_identifier === selectedPlanId) ??
      allPlans[0],
    [allPlans, selectedPlanId]
  );

  const filteredPlans = React.useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    if (!q) return allPlans;
    return allPlans.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        String(p.amount).includes(q) ||
        p.bill_item_identifier.toLowerCase().includes(q)
    );
  }, [allPlans, planSearch]);

  const groupedPlans = React.useMemo(
    () => groupDataPlansByDuration(filteredPlans),
    [filteredPlans]
  );

  const detectedNetwork = React.useMemo(
    () => (isVtuProduct ? detectNigerianNetwork(watchedPhone || "") : null),
    [isVtuProduct, watchedPhone]
  );

  React.useEffect(() => {
    if (isVtuProduct && !watchedGiftNote?.trim() && sendRecipientSms) {
      setSendRecipientSms(false);
    }
  }, [isVtuProduct, watchedGiftNote, sendRecipientSms, setSendRecipientSms]);

  React.useEffect(() => {
    if (!isVtuProduct) return;
    const prefix = normalizeNigerianPhoneDigits(watchedPhone || "").slice(0, 5);
    if (prefix !== lastPhonePrefixRef.current) {
      lastPhonePrefixRef.current = prefix;
      setManualNetworkOverride(false);
      if (detectedNetwork) setSelectedProvider(detectedNetwork);
    } else if (detectedNetwork && !manualNetworkOverride) {
      setSelectedProvider(detectedNetwork);
    }
  }, [isVtuProduct, watchedPhone, detectedNetwork, manualNetworkOverride]);

  const parsedAllPhones = React.useMemo(
    () => parseVtuPhones(watchedPhone, multiPhoneMode, extraPhonesInput),
    [watchedPhone, multiPhoneMode, extraPhonesInput]
  );

  const mismatchedNetworkPhones = React.useMemo(
    () =>
      isVtuProduct
        ? findMismatchedNetworkPhones(parsedAllPhones, selectedProvider)
        : [],
    [isVtuProduct, parsedAllPhones, selectedProvider]
  );

  const recipientsCount = Math.max(1, parsedAllPhones.length);

  return {
    vtuType,
    setVtuType,
    selectedProvider,
    setSelectedProvider,
    manualNetworkOverride,
    setManualNetworkOverride,
    detectedNetwork,
    providers,
    plansLoading: plansQuery.isLoading,
    filteredPlans,
    groupedPlans,
    selectedPlan,
    setSelectedPlanId,
    planSearch,
    setPlanSearch,
    planDurationFilter,
    setPlanDurationFilter,
    airtimeAmountNaira,
    setAirtimeAmountNaira,
    multiPhoneMode,
    setMultiPhoneMode,
    extraPhonesInput,
    setExtraPhonesInput,
    parsedAllPhones,
    mismatchedNetworkPhones,
    recipientsCount,
  };
}
