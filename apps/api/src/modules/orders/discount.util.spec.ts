import { evaluateOrderDiscount, type EvaluableDiscountRule } from "./discount.util";

const baseRule: EvaluableDiscountRule = {
  id: "rule-1",
  name: "Bundle 5% Off (3+ Items)",
  isActive: true,
  discountType: "PERCENTAGE",
  discountBps: 500, // 5%
  discountAmountKobo: 0,
  maxDiscountKobo: null,
  triggerType: "MIN_ITEMS",
  minItems: 3,
  minAmountKobo: null,
  scope: "ALL_PHYSICAL",
  productIds: [],
  excludeSaleItems: true,
  protectMargin: true,
  startsAt: null,
  endsAt: null,
};

describe("evaluateOrderDiscount", () => {
  it("applies percentage discount when MIN_ITEMS threshold is met", () => {
    const res = evaluateOrderDiscount({
      rules: [baseRule],
      items: [
        {
          productId: "p1",
          qty: 2,
          unitPriceKobo: 2_000_000, // ₦20,000
          costPriceKobo: 1_600_000, // ₦16,000
        },
        {
          productId: "p2",
          qty: 1,
          unitPriceKobo: 3_000_000, // ₦30,000
          costPriceKobo: 2_500_000, // ₦25,000
        },
      ],
    });

    // Total subtotal = ₦70,000 (7,000,000 kobo); 5% = ₦3,500 (350,000 kobo)
    // Cost = ₦57,000; Net after 5% = ₦66,500 - fee (~₦1,098) > ₦57,000 -> safe!
    expect(res.discountKobo).toBe(350_000);
    expect(res.discountRuleId).toBe("rule-1");
  });

  it("caps discount via protectMargin so an aggressive 10% rule never sells at a loss", () => {
    const aggressiveRule: EvaluableDiscountRule = {
      ...baseRule,
      id: "rule-10",
      name: "10% Off",
      discountBps: 1000, // 10%
    };

    // High-ticket 12% markup item: Cost ₦60,000 -> Sell ₦67,200
    // 10% off would be ₦6,720 -> ₦60,480 - ₦1,007 fee = ₦59,473 < ₦60,000 cost (LOSS!)
    const res = evaluateOrderDiscount({
      rules: [aggressiveRule],
      items: [
        {
          productId: "p-high",
          qty: 3,
          unitPriceKobo: 6_720_000,
          costPriceKobo: 6_000_000,
        },
      ],
    });

    // Margin floor keeps net revenue above ₦180,000 total cost + Paystack fee
    expect(res.discountKobo).toBeGreaterThan(0);
    expect(res.discountKobo).toBeLessThan(2_016_000); // Strictly capped below raw 10%
  });

  it("excludes digital VTU items and already-discounted sale items", () => {
    const res = evaluateOrderDiscount({
      rules: [
        {
          ...baseRule,
          minItems: 2,
          excludeSaleItems: true,
        },
      ],
      items: [
        {
          productId: "vtu-1",
          qty: 5,
          unitPriceKobo: 500_000,
          isDigital: true,
        },
        {
          productId: "sale-1",
          qty: 3,
          unitPriceKobo: 2_000_000,
          compareAtPriceKobo: 2_500_000, // Already on sale
        },
      ],
    });

    expect(res.discountKobo).toBe(0);
    expect(res.discountRuleId).toBeNull();
  });

  it("supports SPECIFIC_PRODUCTS and MIN_AMOUNT triggers without stacking", () => {
    const rules: EvaluableDiscountRule[] = [
      {
        ...baseRule,
        id: "rule-specific",
        name: "₦2,000 Off Selected Gift",
        discountType: "FIXED_AMOUNT",
        discountBps: 0,
        discountAmountKobo: 200_000,
        triggerType: "MIN_AMOUNT",
        minItems: null,
        minAmountKobo: 3_000_000,
        scope: "SPECIFIC_PRODUCTS",
        productIds: ["p-target"],
      },
      {
        ...baseRule,
        id: "rule-general",
        name: "₦500 Off ₦30k+",
        discountType: "FIXED_AMOUNT",
        discountBps: 0,
        discountAmountKobo: 50_000,
        triggerType: "MIN_AMOUNT",
        minItems: null,
        minAmountKobo: 3_000_000,
      },
    ];

    const res = evaluateOrderDiscount({
      rules,
      items: [
        {
          productId: "p-target",
          qty: 1,
          unitPriceKobo: 4_000_000,
          costPriceKobo: 3_000_000,
        },
      ],
    });

    // Picks single best rule (₦2,000), never stacks to ₦2,500
    expect(res.discountKobo).toBe(200_000);
    expect(res.discountRuleId).toBe("rule-specific");
  });
});
