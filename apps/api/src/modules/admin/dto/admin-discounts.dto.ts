import { z } from "zod";

export const createDiscountRuleSchema = z
  .object({
    name: z.string().trim().min(2, "Rule name must be at least 2 characters").max(120),
    description: z.string().trim().max(300).optional().nullable(),
    isActive: z.boolean().default(true),
    discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]).default("PERCENTAGE"),
    discountBps: z.coerce.number().int().min(0).max(5000).default(0), // Max 50% safety cap
    discountAmountKobo: z.coerce.number().int().min(0).max(50_000_000).default(0),
    maxDiscountKobo: z.coerce.number().int().min(100).nullable().optional(),
    triggerType: z.enum(["MIN_ITEMS", "MIN_AMOUNT"]).default("MIN_ITEMS"),
    minItems: z.coerce.number().int().min(1).max(100).nullable().optional(),
    minAmountKobo: z.coerce.number().int().min(100).nullable().optional(),
    scope: z
      .enum(["ALL_PHYSICAL", "CURATED_BOX", "SPECIFIC_PRODUCTS"])
      .default("ALL_PHYSICAL"),
    productIds: z.array(z.string().uuid()).default([]),
    excludeSaleItems: z.boolean().default(true),
    protectMargin: z.boolean().default(true),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === "PERCENTAGE" && data.discountBps <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountBps"],
        message: "Percentage discount must be greater than 0%",
      });
    }
    if (data.discountType === "FIXED_AMOUNT" && data.discountAmountKobo <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountAmountKobo"],
        message: "Fixed discount amount must be greater than ₦0",
      });
    }
    if (data.triggerType === "MIN_ITEMS" && (!data.minItems || data.minItems < 1)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["minItems"],
        message: "Minimum items threshold must be at least 1",
      });
    }
    if (
      data.triggerType === "MIN_AMOUNT" &&
      (!data.minAmountKobo || data.minAmountKobo < 100)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["minAmountKobo"],
        message: "Minimum order amount must be at least ₦1",
      });
    }
    if (data.scope === "SPECIFIC_PRODUCTS" && data.productIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["productIds"],
        message: "Select at least one product for a product-specific discount rule",
      });
    }
  });

export const updateDiscountRuleSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(300).optional().nullable(),
  isActive: z.boolean().optional(),
  discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]).optional(),
  discountBps: z.coerce.number().int().min(0).max(5000).optional(),
  discountAmountKobo: z.coerce.number().int().min(0).max(50_000_000).optional(),
  maxDiscountKobo: z.coerce.number().int().min(100).nullable().optional(),
  triggerType: z.enum(["MIN_ITEMS", "MIN_AMOUNT"]).optional(),
  minItems: z.coerce.number().int().min(1).max(100).nullable().optional(),
  minAmountKobo: z.coerce.number().int().min(100).nullable().optional(),
  scope: z
    .enum(["ALL_PHYSICAL", "CURATED_BOX", "SPECIFIC_PRODUCTS"])
    .optional(),
  productIds: z.array(z.string().uuid()).optional(),
  excludeSaleItems: z.boolean().optional(),
  protectMargin: z.boolean().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
});

export type CreateDiscountRuleDto = z.infer<typeof createDiscountRuleSchema>;
export type UpdateDiscountRuleDto = z.infer<typeof updateDiscountRuleSchema>;
