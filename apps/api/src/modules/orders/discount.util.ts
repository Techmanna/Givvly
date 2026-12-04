import { estimateGatewayFeeKobo } from "../admin/vendor-pricing.util";

export interface EvaluableDiscountRule {
  id: string;
  name: string;
  isActive: boolean;
  discountType: string; // "PERCENTAGE" | "FIXED_AMOUNT"
  discountBps: number;
  discountAmountKobo: number;
  maxDiscountKobo?: number | null;
  triggerType: string; // "MIN_ITEMS" | "MIN_AMOUNT"
  minItems?: number | null;
  minAmountKobo?: number | null;
  scope: string; // "ALL_PHYSICAL" | "CURATED_BOX" | "SPECIFIC_PRODUCTS"
  productIds: string[];
  excludeSaleItems: boolean;
  protectMargin: boolean;
  startsAt?: Date | string | null;
  endsAt?: Date | string | null;
}

export interface DiscountLineItem {
  productId: string;
  qty: number;
  unitPriceKobo: number;
  costPriceKobo?: number | null;
  compareAtPriceKobo?: number | null;
  isDigital?: boolean;
  isBoxPackaging?: boolean;
}

export interface EvaluatedDiscountResult {
  discountKobo: number;
  discountRuleId: string | null;
  discountLabel: string | null;
}

function isRuleWithinWindow(rule: EvaluableDiscountRule, now: Date): boolean {
  if (!rule.isActive) return false;
  if (rule.startsAt) {
    const starts = new Date(rule.startsAt);
    if (!Number.isNaN(starts.getTime()) && now < starts) return false;
  }
  if (rule.endsAt) {
    const ends = new Date(rule.endsAt);
    if (!Number.isNaN(ends.getTime()) && now > ends) return false;
  }
  return true;
}

/**
 * Evaluates all active discount rules against an order's line items.
 * Never stacks multiple rules; selects the single rule that gives the largest
 * safe discount while respecting `excludeSaleItems` and `protectMargin`.
 */
export function evaluateOrderDiscount(params: {
  rules: EvaluableDiscountRule[];
  items: DiscountLineItem[];
  hasCuratedBox?: boolean;
  now?: Date;
}): EvaluatedDiscountResult {
  const now = params.now ?? new Date();
  const hasCuratedBox = Boolean(params.hasCuratedBox);

  let best: EvaluatedDiscountResult = {
    discountKobo: 0,
    discountRuleId: null,
    discountLabel: null,
  };

  for (const rule of params.rules) {
    if (!isRuleWithinWindow(rule, now)) continue;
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

    // For item-count triggers, exclude the outer box shell if there are gift items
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

    let safeDiscount = Math.min(rawDiscount, eligibleSubtotalKobo);

    // Margin Floor Protection: prevent discounting below vendor cost + gateway fee
    if (rule.protectMargin && safeDiscount > 0) {
      let knownCostKobo = 0;
      let hasCostData = false;
      for (const item of eligibleItems) {
        if (typeof item.costPriceKobo === "number" && item.costPriceKobo > 0) {
          hasCostData = true;
          knownCostKobo += item.costPriceKobo * Math.max(0, item.qty);
        } else {
          // If cost is unknown, assume 85% cost conservatively
          knownCostKobo += Math.round(item.unitPriceKobo * 0.85) * Math.max(0, item.qty);
        }
      }

      if (hasCostData) {
        const afterDiscount = Math.max(0, eligibleSubtotalKobo - safeDiscount);
        const gatewayFee = estimateGatewayFeeKobo(afterDiscount, "PAYSTACK");
        const minAllowableSubtotal = knownCostKobo + gatewayFee;
        const maxSafeDiscount = Math.max(0, eligibleSubtotalKobo - minAllowableSubtotal);
        safeDiscount = Math.min(safeDiscount, maxSafeDiscount);
      }
    }

    if (safeDiscount > best.discountKobo) {
      best = {
        discountKobo: safeDiscount,
        discountRuleId: rule.id,
        discountLabel: rule.name,
      };
    }
  }

  return best;
}
