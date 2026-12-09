import type { UseFormReturn } from "react-hook-form";
import type { DirectCheckoutInput } from "../../types";

export type DirectCheckoutFormValues = Omit<DirectCheckoutInput, "wrapping"> & {
  wrapping?: boolean;
  buyerEmail?: string;
};

export type CheckoutFormHandle = UseFormReturn<
  DirectCheckoutFormValues,
  unknown,
  DirectCheckoutInput
>;

export const WRAPPING_FEE_KOBO = 250_000; // ₦2,500
export const AIRTIME_PRESETS_NAIRA = [500, 1000, 2000, 5000, 10000, 20000];

export type RecentPhoneEntry = {
  phone: string;
  name?: string;
};

export type MismatchedNetworkEntry = {
  phone: string;
  network: string | null;
};

export type PlanGroupKey = "DAILY" | "WEEKLY" | "MONTHLY" | "OTHER";
export type PlanDurationFilter = "ALL" | PlanGroupKey;
