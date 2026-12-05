import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsInt,
  IsPositive,
  IsArray,
  IsOptional,
  IsBoolean,
  MinLength,
  MaxLength,
  IsUrl,
  IsUUID,
} from "class-validator";
import { z } from "zod";
import {
  vendorPricingModeSchema,
  vendorPricingTierSchema,
} from "../vendor-pricing.util";
import { isSafeMediaUrl } from "../../../infra/storage/file-security.util";

const safeMediaUrlSchema = z
  .string()
  .trim()
  .refine((val) => !val || isSafeMediaUrl(val), {
    message: "Invalid or unsafe media URL",
  });

export const createProductSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(5).max(2000),
    priceKobo: z.coerce.number().int().min(100),
    compareAtPriceKobo: z.coerce.number().int().min(100).nullable().optional(),
    category: z.string().optional(),
    occasions: z.array(z.string()).default([]),
    relationships: z.array(z.string()).default([]),
    images: z.array(safeMediaUrlSchema).max(10).optional(),
    imageUrl: safeMediaUrlSchema.optional(),
    stock: z.coerce.number().int().min(0).nullable().optional(),
    inStock: z.boolean().optional(),
    isCombo: z.boolean().optional(),
    comboItems: z.any().optional(),
    variants: z.any().optional(),
    boxRole: z.enum(["GIFT_BOX", "ITEM", "EXCLUDED"]).optional(),
    boxMaxItems: z.coerce.number().int().min(1).max(50).nullable().optional(),
    boxSizeTier: z.enum(["SMALL", "MEDIUM", "LARGE"]).nullable().optional(),
    allowPersonalization: z.boolean().optional(),
    personalizationLabel: z.string().trim().max(120).nullable().optional(),
    isDigital: z.boolean().default(false),
    digitalKind: z.string().optional(),
    slug: z.string().trim().min(2).max(120).optional(),
  })
  .transform((data) => ({
    ...data,
    title: (data.name || data.title || "Curated Celebration Gift").trim(),
    images:
      data.images && data.images.length > 0
        ? data.images
        : data.imageUrl
          ? [data.imageUrl]
          : ["/images/gifts/box-luxury.jpg"],
    stock:
      data.stock !== undefined
        ? data.stock
        : data.inStock === false
          ? 0
          : 50,
  }));

export class CreateProductDto {
  @ApiPropertyOptional({ example: "Luxury Silk Robe & Scented Candle Set" })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ example: "Luxury Silk Robe & Scented Candle Set" })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ example: "Premium Mulberry silk loungewear paired with artisanal organic vanilla candle." })
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  description: string;

  @ApiProperty({ example: 4500000, description: "Price in kobo (₦45,000)" })
  @IsInt()
  @IsPositive()
  priceKobo: number;

  @ApiPropertyOptional({ example: 5500000, nullable: true, description: "Optional compare-at / original price in kobo for sale strikethrough" })
  @IsOptional()
  @IsInt()
  compareAtPriceKobo?: number | null;

  @ApiPropertyOptional({ example: 3500000, nullable: true, description: "Optional vendor/buying cost price in kobo (admin-only)" })
  @IsOptional()
  @IsInt()
  costPriceKobo?: number | null;

  @ApiPropertyOptional({ example: false, description: "Whether selling price was manually overridden instead of following vendor pricing rules" })
  @IsOptional()
  @IsBoolean()
  priceOverridden?: boolean;

  @ApiPropertyOptional({ example: ["BIRTHDAY", "ANNIVERSARY"], default: [] })
  @IsOptional()
  @IsArray()
  occasions: string[] = [];

  @ApiPropertyOptional({ example: ["PARTNER", "FRIEND"], default: [] })
  @IsOptional()
  @IsArray()
  relationships: string[] = [];

  @ApiPropertyOptional({ example: ["https://cdn.givvly.store/uploads/products/robe.jpg"] })
  @IsOptional()
  @IsArray()
  images?: string[];

  @ApiPropertyOptional({ example: "/images/gifts/box-luxury.jpg" })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({ example: 25, nullable: true, description: "Inventory count (null if untracked)" })
  @IsOptional()
  stock?: number | null = null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isCombo?: boolean;

  @ApiPropertyOptional({ example: "uuid-of-vendor", nullable: true })
  @IsOptional()
  @IsString()
  vendorId?: string | null;

  @ApiPropertyOptional({ example: [{ name: "Artisan Chocolate", qty: 1 }] })
  @IsOptional()
  comboItems?: any;

  @ApiPropertyOptional({ example: [{ id: "var_1", name: "50ml", priceKobo: 150000 }] })
  @IsOptional()
  variants?: any;

  @ApiPropertyOptional({ enum: ["GIFT_BOX", "ITEM", "EXCLUDED"], default: "ITEM" })
  @IsOptional()
  @IsString()
  boxRole?: "GIFT_BOX" | "ITEM" | "EXCLUDED";

  @ApiPropertyOptional({ example: 6, nullable: true })
  @IsOptional()
  boxMaxItems?: number | null;

  @ApiPropertyOptional({ enum: ["SMALL", "MEDIUM", "LARGE"], nullable: true })
  @IsOptional()
  @IsString()
  boxSizeTier?: "SMALL" | "MEDIUM" | "LARGE" | null;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  allowPersonalization?: boolean;

  @ApiPropertyOptional({ example: "Name or text to print on jotter", nullable: true })
  @IsOptional()
  @IsString()
  personalizationLabel?: string | null;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isDigital?: boolean = false;

  @ApiPropertyOptional({ example: "VOUCHER" })
  @IsOptional()
  @IsString()
  digitalKind?: string;

  @ApiPropertyOptional({ example: "luxury-silk-robe-candle-set" })
  @IsOptional()
  @IsString()
  slug?: string;
}

export const updateProductSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(5).max(2000).optional(),
    priceKobo: z.coerce.number().int().min(100).optional(),
    category: z.string().optional(),
    occasions: z.array(z.string()).optional(),
    relationships: z.array(z.string()).optional(),
    images: z.array(safeMediaUrlSchema).max(10).optional(),
    imageUrl: safeMediaUrlSchema.optional(),
    stock: z.coerce.number().int().min(0).nullable().optional(),
    inStock: z.boolean().optional(),
    isCombo: z.boolean().optional(),
    comboItems: z.any().optional(),
    variants: z.any().optional(),
    boxRole: z.enum(["GIFT_BOX", "ITEM", "EXCLUDED"]).optional(),
    boxMaxItems: z.coerce.number().int().min(1).max(50).nullable().optional(),
    boxSizeTier: z.enum(["SMALL", "MEDIUM", "LARGE"]).nullable().optional(),
    allowPersonalization: z.boolean().optional(),
    personalizationLabel: z.string().trim().max(120).nullable().optional(),
    isDigital: z.boolean().optional(),
    digitalKind: z.string().optional(),
    slug: z.string().trim().min(2).max(120).optional(),
    active: z.boolean().optional(),
  })
  .transform((data) => ({
    ...data,
    title: data.name ?? data.title,
    images:
      data.images !== undefined
        ? data.images
        : data.imageUrl !== undefined
          ? [data.imageUrl]
          : undefined,
    stock:
      data.stock !== undefined
        ? data.stock
        : data.inStock !== undefined
          ? data.inStock
            ? 50
            : 0
          : undefined,
  }));

export class UpdateProductDto {
  @ApiPropertyOptional({ example: "Luxury Silk Robe" })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ example: "Luxury Silk Robe" })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: "luxury-silk-robe" })
  @IsOptional()
  @IsString()
  slug?: string;

  @ApiPropertyOptional({ example: "Updated description..." })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 4800000 })
  @IsOptional()
  @IsInt()
  priceKobo?: number;

  @ApiPropertyOptional({ example: 5500000, nullable: true })
  @IsOptional()
  @IsInt()
  compareAtPriceKobo?: number | null;

  @ApiPropertyOptional({ example: 3500000, nullable: true })
  @IsOptional()
  @IsInt()
  costPriceKobo?: number | null;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  priceOverridden?: boolean;

  @ApiPropertyOptional({ example: "Wedding Gifts" })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: ["BIRTHDAY"] })
  @IsOptional()
  @IsArray()
  occasions?: string[];

  @ApiPropertyOptional({ example: ["FRIEND"] })
  @IsOptional()
  @IsArray()
  relationships?: string[];

  @ApiPropertyOptional({ example: ["https://cdn.givvly.store/uploads/products/robe2.jpg"] })
  @IsOptional()
  @IsArray()
  images?: string[];

  @ApiPropertyOptional({ example: "/images/gifts/box-luxury.jpg" })
  @IsOptional()
  @IsString()
  imageUrl?: string;

  @ApiPropertyOptional({ example: 30 })
  @IsOptional()
  stock?: number | null;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isCombo?: boolean;

  @ApiPropertyOptional({ example: "uuid-of-vendor", nullable: true })
  @IsOptional()
  @IsString()
  vendorId?: string | null;

  @ApiPropertyOptional({ example: [{ name: "Artisan Chocolate", qty: 1 }] })
  @IsOptional()
  comboItems?: any;

  @ApiPropertyOptional({ example: [{ id: "var_1", name: "50ml", priceKobo: 150000 }] })
  @IsOptional()
  variants?: any;

  @ApiPropertyOptional({ enum: ["GIFT_BOX", "ITEM", "EXCLUDED"] })
  @IsOptional()
  @IsString()
  boxRole?: "GIFT_BOX" | "ITEM" | "EXCLUDED";

  @ApiPropertyOptional({ example: 6, nullable: true })
  @IsOptional()
  boxMaxItems?: number | null;

  @ApiPropertyOptional({ enum: ["SMALL", "MEDIUM", "LARGE"], nullable: true })
  @IsOptional()
  @IsString()
  boxSizeTier?: "SMALL" | "MEDIUM" | "LARGE" | null;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  allowPersonalization?: boolean;

  @ApiPropertyOptional({ example: "Name or text to print on jotter", nullable: true })
  @IsOptional()
  @IsString()
  personalizationLabel?: string | null;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isDigital?: boolean;

  @ApiPropertyOptional({ example: "VOUCHER" })
  @IsOptional()
  @IsString()
  digitalKind?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export const bulkDeleteProductsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "At least one product ID must be provided"),
  permanent: z.boolean().optional(),
});

export class BulkDeleteProductsDto {
  @ApiProperty({ example: ["uuid-1", "uuid-2"] })
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  ids: string[];

  @ApiPropertyOptional({ example: false, description: "Permanently delete instead of deactivating" })
  @IsOptional()
  @IsBoolean()
  permanent?: boolean;
}

export const bulkUpdateStockSchema = z.object({
  ids: z.array(z.string().min(1)).min(1, "At least one product ID must be provided"),
  inStock: z.boolean(),
});

export class BulkUpdateStockDto {
  @ApiProperty({ example: ["uuid-1", "uuid-2"] })
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  ids: string[];

  @ApiProperty({ example: true, description: "Set inStock true or false" })
  @IsBoolean()
  inStock: boolean;
}

export const createCollectionSchema = z.object({
  name: z.string().trim().min(3).max(80),
  slug: z.string().trim().min(3).max(80),
  kind: z.string().trim().default("OCCASION"),
  productIds: z.array(z.string().uuid()).default([]),
});

export class CreateCollectionDto {
  @ApiProperty({ example: "Birthday Bestsellers" })
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: "birthday-bestsellers" })
  @IsString()
  @MinLength(3)
  @MaxLength(80)
  slug: string;

  @ApiPropertyOptional({ example: "OCCASION", default: "OCCASION" })
  @IsOptional()
  @IsString()
  kind?: string = "OCCASION";

  @ApiPropertyOptional({ example: ["a0000000-0000-0000-0000-000000000001"], default: [] })
  @IsOptional()
  @IsArray()
  productIds: string[] = [];
}

export const createAdminVendorSchema = z.object({
  name: z.string().trim().min(2, "Vendor name is required").max(100),
  email: z.string().trim().email("Valid vendor email is required"),
  phone: z.string().trim().min(7, "Phone / WhatsApp number is required").max(25),
  location: z.string().trim().max(160).optional().nullable(),
  logoUrl: z.string().trim().max(500).optional().nullable(),
  active: z.boolean().optional().default(true),
  pricingMode: vendorPricingModeSchema.optional().default("PUBLIC_MARKUP"),
  markupBps: z.coerce.number().int().min(0).max(20000).optional().default(1500),
  discountBps: z.coerce.number().int().min(0).max(9500).optional().default(0),
  commissionBps: z.coerce.number().int().min(0).max(9500).optional().default(0),
  roundingStepKobo: z.coerce
    .number()
    .int()
    .min(0)
    .max(1_000_000)
    .optional()
    .default(5_000),
  pricingTiers: z.array(vendorPricingTierSchema).nullable().optional(),
});

export type CreateAdminVendorDto = z.infer<typeof createAdminVendorSchema>;

export const updateAdminVendorSchema = createAdminVendorSchema.partial();

export type UpdateAdminVendorDto = z.infer<typeof updateAdminVendorSchema>;

export const forwardOrderToVendorSchema = z.object({
  vendorId: z.string().uuid().optional(),
  channel: z.enum(["EMAIL", "WHATSAPP"]).default("EMAIL"),
});

export type ForwardOrderToVendorDto = z.infer<typeof forwardOrderToVendorSchema>;
