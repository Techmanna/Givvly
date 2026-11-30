import { PrismaClient } from "@prisma/client";
import {
  calculateVendorSellingPrice,
  DEFAULT_PUBLIC_MARKUP_TIERS,
  VendorPricingMode,
  VendorPricingTier,
} from "../apps/api/src/modules/admin/vendor-pricing.util";

async function main() {
  const applyMode = process.argv.includes("--apply");
  const prisma = new PrismaClient();

  try {
    const vendor = await prisma.vendor.findFirst({
      where: {
        OR: [
          { slug: "giftsbysisi" },
          { name: { contains: "GiftBySisi", mode: "insensitive" } },
          { name: { contains: "GiftsBySisi", mode: "insensitive" } },
        ],
      },
      include: {
        products: {
          select: {
            id: true,
            title: true,
            costPriceKobo: true,
            priceKobo: true,
            priceOverridden: true,
            variants: true,
          },
        },
      },
    });

    if (!vendor) {
      console.error("GiftsBySisi vendor not found.");
      process.exit(1);
    }

    const preciseStepKobo = 5_000; // ₦50 Precise Anchoring

    if (applyMode && vendor.roundingStepKobo !== preciseStepKobo) {
      await prisma.vendor.update({
        where: { id: vendor.id },
        data: { roundingStepKobo: preciseStepKobo },
      });
      console.log(`Updated vendor "${vendor.name}" roundingStepKobo -> ${preciseStepKobo} (₦50 Precise Anchoring).`);
    }

    const rule = {
      pricingMode: (vendor.pricingMode ?? "PUBLIC_MARKUP") as VendorPricingMode,
      markupBps: vendor.markupBps,
      discountBps: vendor.discountBps,
      commissionBps: vendor.commissionBps,
      roundingStepKobo: preciseStepKobo,
      pricingTiers: Array.isArray(vendor.pricingTiers)
        ? (vendor.pricingTiers as VendorPricingTier[])
        : DEFAULT_PUBLIC_MARKUP_TIERS,
    };

    console.log(
      `\nVendor: ${vendor.name} (${vendor.products.length} products) | Mode: ${applyMode ? "APPLY" : "DRY RUN"}\n`
    );

    let updatedCount = 0;
    let skippedOverridden = 0;
    let skippedNoCost = 0;

    for (const product of vendor.products) {
      let nextPriceKobo: number | undefined;
      let nextVariants: any[] | undefined;
      let changed = false;

      if (product.priceOverridden) {
        skippedOverridden++;
      } else if (!product.costPriceKobo || product.costPriceKobo <= 0) {
        skippedNoCost++;
      } else {
        const calc = calculateVendorSellingPrice(product.costPriceKobo, rule);
        if (calc.sellingPriceKobo > 0 && calc.sellingPriceKobo !== product.priceKobo) {
          nextPriceKobo = calc.sellingPriceKobo;
          changed = true;
        }
      }

      if (Array.isArray(product.variants) && product.variants.length > 0) {
        let variantsChanged = false;
        const mapped = (product.variants as any[]).map((v) => {
          const vCost = typeof v?.costPriceKobo === "number" ? v.costPriceKobo : 0;
          if (!v || v.priceOverridden || vCost <= 0) return v;
          const vCalc = calculateVendorSellingPrice(vCost, rule);
          if (vCalc.sellingPriceKobo > 0 && vCalc.sellingPriceKobo !== v.priceKobo) {
            variantsChanged = true;
            return { ...v, priceKobo: vCalc.sellingPriceKobo };
          }
          return v;
        });
        if (variantsChanged) {
          nextVariants = mapped;
          changed = true;
        }
      }

      if (changed) {
        updatedCount++;
        const oldNaira = Math.round(product.priceKobo / 100).toLocaleString();
        const newNaira = Math.round(
          (nextPriceKobo ?? product.priceKobo) / 100
        ).toLocaleString();
        console.log(
          `- ${product.title.slice(0, 50).padEnd(50)} | ₦${oldNaira.padStart(7)} -> ₦${newNaira.padStart(7)}${nextVariants ? ` (+${nextVariants.length} variants)` : ""}`
        );

        if (applyMode) {
          await prisma.product.update({
            where: { id: product.id },
            data: {
              ...(nextPriceKobo !== undefined && { priceKobo: nextPriceKobo }),
              ...(nextVariants !== undefined && { variants: nextVariants as any }),
            },
          });
        }
      }
    }

    console.log(
      `\n${applyMode ? "Applied" : "Would update"} ${updatedCount} product(s). Skipped: ${skippedOverridden} overridden, ${skippedNoCost} missing cost.`
    );
    if (!applyMode) {
      console.log("Run with --apply to save changes.");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
