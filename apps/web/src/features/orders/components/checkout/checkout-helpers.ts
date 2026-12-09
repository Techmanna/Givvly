import type { BillSpotDataPlan, CatalogProduct } from "@/features/catalog";
import { detectNigerianNetwork } from "../../utils/nigerian-network";
import type { Order } from "../../types";
import type {
  MismatchedNetworkEntry,
  PlanGroupKey,
  RecentPhoneEntry,
} from "./checkout-types";

const RECENT_PHONES_STORAGE_KEY = "givvly_recent_recipient_phones_v1";

export function buildVtuFallbackProduct(productSlug: string): CatalogProduct {
  const isData = productSlug.includes("data");
  return {
    id: isData ? "prod_vtu_data_01" : "prod_vtu_airtime_01",
    slug: productSlug,
    name: isData
      ? "Instant Mobile Data Bundle Gift"
      : "Instant Airtime Top-Up Gift",
    description:
      "Instant VTU top-up delivered directly to Nigerian mobile numbers.",
    priceKobo: 500_000,
    category: "Airtime & Data",
    inStock: true,
    rating: 5.0,
    reviewCount: 0,
    occasions: ["BIRTHDAY", "APPRECIATION"],
    relationships: ["FRIEND", "FAMILY"],
    isDigital: true,
    digitalKind: isData ? ("DATA" as const) : ("AIRTIME" as const),
  };
}

export function groupDataPlansByDuration(
  plans: BillSpotDataPlan[]
): Record<PlanGroupKey, BillSpotDataPlan[]> {
  const classify = (name: string): PlanGroupKey => {
    const n = name.toLowerCase();
    if (
      /\b(daily|hourly|night|binge|weekend)\b/.test(n) ||
      /\b[1-6]\s*-?\s*days?\b/.test(n) ||
      /\b(24|48|72)\s*hrs?\b/.test(n)
    ) {
      return "DAILY";
    }
    if (
      /\b(weekly|week|2\s*weeks?)\b/.test(n) ||
      /\b(7|14)\s*-?\s*days?\b/.test(n)
    ) {
      return "WEEKLY";
    }
    if (
      /\b(monthly|month|months|annual|yearly|year)\b/.test(n) ||
      /\b(28|29|30|31|60|90|180|365)\s*-?\s*days?\b/.test(n)
    ) {
      return "MONTHLY";
    }
    return "OTHER";
  };

  const buckets: Record<PlanGroupKey, BillSpotDataPlan[]> = {
    DAILY: [],
    WEEKLY: [],
    MONTHLY: [],
    OTHER: [],
  };

  for (const plan of plans) {
    buckets[classify(plan.name)].push(plan);
  }
  for (const key of Object.keys(buckets) as PlanGroupKey[]) {
    buckets[key].sort((a, b) => a.amount - b.amount);
  }
  return buckets;
}

export function loadSavedRecipientPhones(): RecentPhoneEntry[] {
  try {
    const raw = window.localStorage.getItem(RECENT_PHONES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistRecipientPhones(entries: RecentPhoneEntry[]): void {
  try {
    window.localStorage.setItem(
      RECENT_PHONES_STORAGE_KEY,
      JSON.stringify(entries)
    );
  } catch {
    // Ignore storage write errors
  }
}

export function buildRecentPhoneHistory(
  savedPhones: RecentPhoneEntry[],
  pastOrders: Order[]
): RecentPhoneEntry[] {
  const map = new Map<string, RecentPhoneEntry>();
  for (const item of savedPhones) {
    const clean = (item.phone || "").trim();
    if (clean && !map.has(clean)) {
      map.set(clean, { phone: clean, name: item.name });
    }
  }
  for (const ord of pastOrders) {
    const phone = (ord.recipientPhone || "").trim();
    if (phone && !map.has(phone)) {
      const name =
        ord.recipientName && ord.recipientName !== phone
          ? ord.recipientName
          : undefined;
      map.set(phone, { phone, name });
    }
  }
  return Array.from(map.values()).slice(0, 6);
}

export function parseVtuPhones(
  primaryPhone: string | undefined,
  multiPhoneMode: boolean,
  extraPhonesInput: string
): string[] {
  const primary = (primaryPhone || "").trim();
  if (!multiPhoneMode || !extraPhonesInput.trim()) {
    return primary ? [primary] : [];
  }
  const extras = extraPhonesInput
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.replace(/\D/g, "").length >= 10);
  return Array.from(new Set([primary, ...extras].filter(Boolean))).slice(0, 50);
}

export function findMismatchedNetworkPhones(
  phones: string[],
  selectedProvider: string
): MismatchedNetworkEntry[] {
  if (phones.length <= 1) return [];
  return phones
    .map((phone) => ({
      phone,
      network: detectNigerianNetwork(phone),
    }))
    .filter(
      (entry) => entry.network !== null && entry.network !== selectedProvider
    );
}
