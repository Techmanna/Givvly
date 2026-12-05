import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional, IsString, MaxLength } from "class-validator";
import { z } from "zod";
import { OrderStatus } from "@prisma/client";

export const updateOrderStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  note: z.string().trim().max(300).optional(),
});

export class UpdateOrderStatusDto {
  @ApiProperty({
    enum: OrderStatus,
    example: OrderStatus.PACKED,
    description: "Legal next order lifecycle status",
  })
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @ApiPropertyOptional({
    example: "Order carefully packaged into Blush & Gold Keepsake Box",
    description: "Fulfillment note appended to OrderStatusHistory",
  })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export const createAdminOrderItemSchema = z
  .object({
    productId: z.string().trim().min(1).optional(),
    title: z.string().trim().min(2).max(160).optional(),
    qty: z.coerce.number().int().min(1).max(100).default(1),
    unitPriceKobo: z.coerce.number().int().min(100).optional(),
    personalizationText: z.string().trim().max(200).optional(),
  })
  .refine(
    (item) => Boolean(item.productId) || (Boolean(item.title) && typeof item.unitPriceKobo === "number"),
    {
      message: "Each item must reference a productId or include both title and unitPriceKobo",
    }
  );

export const createAdminOrderSchema = z.object({
  customerName: z.string().trim().max(100).optional(),
  buyerEmail: z.string().trim().email("Enter a valid email address for order receipt & payment link"),
  buyerPhone: z.string().trim().max(30).optional(),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(100),
  recipientPhone: z.string().trim().min(7, "Recipient phone is required").max(30),
  address: z.object({
    street: z.string().trim().min(2, "Street address is required").max(160),
    area: z.string().trim().min(2, "Area is required").max(80),
    city: z.string().trim().min(2, "City is required").max(60),
    state: z.string().trim().min(2, "State is required").max(60),
  }),
  shippingZoneId: z.string().trim().min(1).optional(),
  customDeliveryFeeKobo: z.coerce.number().int().min(0).optional(),
  discountKobo: z.coerce.number().int().min(0).default(0),
  giftNote: z.string().trim().max(500).optional(),
  adminNote: z.string().trim().max(500).optional(),
  items: z.array(createAdminOrderItemSchema).min(1, "At least one item is required").max(30),
});

export type CreateAdminOrderInput = z.infer<typeof createAdminOrderSchema>;

export const verifyManualPaymentSchema = z.object({
  bankReference: z.string().trim().min(2, "Bank reference is required").max(120),
  senderName: z.string().trim().max(120).optional(),
  note: z.string().trim().max(300).optional(),
});

export type VerifyManualPaymentInput = z.infer<typeof verifyManualPaymentSchema>;
