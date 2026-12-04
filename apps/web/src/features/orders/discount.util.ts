import type { DiscountRule } from "@givvly/contracts";

export interface ClientDiscountLineItem {
  productId: string;
  qty: number;
  unitPriceKobo: number;
  compareAtPriceKobo?: number | null;
  isDigital?: boolean;
  isBoxPackaging?: boolean;
}

export interface ClientDiscountPreview {
  discountKobo: number;
  discountRuleId: string | null;
  discountLabel: string | null;
}

export function previewOrderDiscount(params: {
  rules: DiscountRule[];
  items: ClientDiscountLineItem[];
  hasCuratedBox?: boolean;
  now?: Date;
}): ClientDiscountPreview {
  const now = params.now ?? new Date();
  const hasCuratedBox = Boolean(params.hasCuratedBox);

  let best: ClientDiscountPreview = {
    discountKobo: 0,
    discountRuleId: null,
    discountLabel: null,
  };

  for (const rule of params.rules) {
    if (!rule.isActive) continue;
    if (rule.startsAt) {
      const starts = new Date(rule.startsAt);
      if (!Number.isNaN(starts.getTime()) && now < starts) continue;
    }
    if (rule.endsAt) {
      const ends = new Date(rule.endsAt);
      if (!Number.isNaN(ends.getTime()) && now > ends) continue;
    }
    if (rule.scope === "CURATED_BOX" && !hasCuratedBox) continue;

    const specificSet =
      rule.scope === "SPECIFIC_PRODUCTS" ? new Set(rule.productIds ?? []) : null;

    const eligibleItems = params.items.filter((item) => {
      if (item.isDigital) return false;
      if (
        rule.excludeSaleItems &&
        item.compareAtPriceKobo &&
        item.compareAtPriceKobo > item.unitPriceKobo
      ) {
        return false;
      }
      if (specificSet && !specificSet.has(item.productId)) {
        return false;
      }
      return true;
    });

    if (eligibleItems.length === 0) continue;

    const countableItems = eligibleItems.filter((i) => !i.isBoxPackaging);
    const eligibleQty = (countableItems.length > 0 ? countableItems : eligibleItems).reduce(
      (sum, item) => sum + Math.max(0, item.qty),
      0
    );
    const eligibleSubtotalKobo = eligibleItems.reduce(
      (sum, item) => sum + item.unitPriceKobo * Math.max(0, item.qty),
      0
    );

    if (eligibleSubtotalKobo <= 0) continue;

    if (rule.triggerType === "MIN_ITEMS") {
      const minItems = rule.minItems ?? 0;
      if (minItems <= 0 || eligibleQty < minItems) continue;
    } else if (rule.triggerType === "MIN_AMOUNT") {
      const minAmount = rule.minAmountKobo ?? 0;
      if (minAmount <= 0 || eligibleSubtotalKobo < minAmount) continue;
    } else {
      continue;
    }

    let rawDiscount = 0;
    if (rule.discountType === "PERCENTAGE") {
      const bps = Math.max(0, Math.min(10_000, rule.discountBps || 0));
      rawDiscount = Math.round((eligibleSubtotalKobo * bps) / 10_000);
      if (rule.maxDiscountKobo && rule.maxDiscountKobo > 0) {
        rawDiscount = Math.min(rawDiscount, rule.maxDiscountKobo);
      }
    } else if (rule.discountType === "FIXED_AMOUNT") {
      rawDiscount = Math.max(0, rule.discountAmountKobo || 0);
    }

    const capped = Math.min(rawDiscount, eligibleSubtotalKobo);
    if (capped > best.discountKobo) {
      best = {
        discountKobo: capped,
        discountRuleId: rule.id,
        discountLabel: rule.name,
      };
    }
  }

  return best;
}
