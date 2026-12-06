import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
  Optional,
} from "@nestjs/common";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { PaymentGatewayRegistry } from "../../infra/payments/payment-gateway.registry";
import { OrderStatus, PaymentStatus, DisputeStatus, Direction, Channel } from "@prisma/client";
import { ConfigService } from "@nestjs/config";
import { LedgerService } from "../ledger/ledger.service";
import { DigitalGiftsService } from "../digital-gifts/digital-gifts.service";
import { NotificationsService } from "../notifications/notifications.service";
import { CreateOrderDto } from "./dto/create-order.dto";
import { ReviewOrderDto, DisputeOrderDto } from "./dto/order-feedback.dto";
import { CreateBespokeWishPackageInput } from "./dto/bespoke-wish.dto";
import { canOrderTransition } from "./order-state-machine";
import { generateOrderWhatsAppLink } from "./utils/whatsapp-order.util";
import { evaluateOrderDiscount } from "./discount.util";
import { renderGivvlyInvoiceHtml } from "@/common/templates/givvly-templates";
import * as crypto from "crypto";

const STANDARD_DELIVERY_FEE_KOBO = 250_000; // ₦2,500
const GIFT_WRAPPING_FEE_KOBO = 250_000; // ₦2,500
const FREE_DELIVERY_THRESHOLD_KOBO = 10_000_000; // ₦100,000

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentGatewayRegistry: PaymentGatewayRegistry,
    private readonly ledger: LedgerService,
    @Optional() private readonly digitalGifts?: DigitalGiftsService,
    @Optional() private readonly notifications?: NotificationsService,
    @Optional() private readonly config?: ConfigService
  ) { }

  private getAppUrl(): string {
    return (
      this.config?.get<string>("APP_URL") ||
      process.env.APP_URL ||
      "http://localhost:3000"
    );
  }

  /**
   * Direct checkout for gift items / boxes
   */
  async createOrder(
    dto: CreateOrderDto,
    user?: { id: string; email: string; name?: string }
  ) {
    const buyerEmail =
      user?.email ||
      dto.buyerEmail ||
      dto.recipient?.email ||
      "guest@givvly.store";

    const recipientPhones = Array.isArray(dto.recipientPhones)
      ? dto.recipientPhones.map((p) => p.trim()).filter(Boolean).slice(0, 50)
      : [];

    // Resolve items
    const rawItems: Array<{
      productId: string;
      qty: number;
      personalizationText?: string;
    }> = [];
    if (dto.items && dto.items.length > 0) {
      for (const item of dto.items) {
        const cleanPersonalization = item.personalizationText?.trim() || undefined;
        if (item.productId) {
          rawItems.push({
            productId: item.productId,
            qty: item.qty || 1,
            personalizationText: cleanPersonalization,
          });
        } else if (item.productSlug) {
          const prod = await this.prisma.product.findUnique({
            where: { slug: item.productSlug },
          });
          if (!prod) {
            throw new NotFoundException(`Product '${item.productSlug}' not found`);
          }
          rawItems.push({
            productId: prod.id,
            qty: item.qty || 1,
            personalizationText: cleanPersonalization,
          });
        }
      }
    } else if (dto.productId) {
      rawItems.push({
        productId: dto.productId,
        qty: dto.qty || 1,
        personalizationText: dto.personalizationText?.trim() || undefined,
      });
    } else if (dto.productSlug || dto.vtuType) {
      const isVtuSlug =
        Boolean(dto.vtuType) ||
        dto.productSlug === "airtime" ||
        dto.productSlug === "data" ||
        dto.productSlug?.startsWith("billspot-vtu-");
      const effectiveVtuType =
        dto.vtuType ||
        (dto.productSlug?.includes("data") ? "data" : "airtime");
      const slugToFind = isVtuSlug
        ? `billspot-vtu-${effectiveVtuType}-${(dto.vtuProvider || "mtn").toLowerCase()}`
        : dto.productSlug!;
      let prod = await this.prisma.product.findUnique({
        where: { slug: slugToFind },
      });

      if (!prod && isVtuSlug) {
        const isData = effectiveVtuType === "data";
        const providerUpper = (dto.vtuProvider || "MTN").toUpperCase();
        prod = await this.prisma.product.create({
          data: {
            slug: slugToFind,
            title: `${providerUpper} Instant ${isData ? "Data Bundle" : "Airtime Top-Up"}`,
            description: `Instant ${providerUpper} ${isData ? "mobile data bundle" : "airtime top-up"} delivered via BillSpot VTU.`,
            priceKobo: dto.customAmountKobo || 500_000,
            images: [],
            occasions: [dto.vtuProvider || "mtn", "Digital", "Instant"],
            relationships: ["Anyone"],
            isDigital: true,
            digitalKind: isData ? "DATA" : "AIRTIME",
            active: true,
          },
        });
      }

      if (!prod) {
        throw new NotFoundException(`Product '${slugToFind}' not found`);
      }
      rawItems.push({
        productId: prod.id,
        qty: dto.qty || 1,
        personalizationText: dto.personalizationText?.trim() || undefined,
      });
    } else {
      throw new BadRequestException("At least one product item is required");
    }

    // Fetch products and verify availability (deduplicated IDs)
    const productIds = Array.from(new Set(rawItems.map((i) => i.productId)));
    const products = await this.prisma.product.findMany({
      where: {
        id: { in: productIds },
        active: true,
      },
    });

    if (products.length !== productIds.length) {
      throw new BadRequestException("One or more selected products are inactive or do not exist");
    }

    const productMap = new Map(products.map((p) => [p.id, p]));

    // Aggregate requested quantity per productId and check stock
    const requestedQtyByProduct = new Map<string, number>();
    for (const item of rawItems) {
      requestedQtyByProduct.set(
        item.productId,
        (requestedQtyByProduct.get(item.productId) ?? 0) + item.qty
      );
    }

    for (const [prodId, totalQty] of requestedQtyByProduct.entries()) {
      const p = productMap.get(prodId)!;
      if (p.stock !== null && p.stock < totalQty) {
        throw new ConflictException(
          `Product '${p.title}' has insufficient stock (available: ${p.stock})`
        );
      }
    }

    // Resolve optional BillSpot data plan or custom airtime pricing
    let resolvedVtuPlanTitle: string | undefined;
    let resolvedUnitVtuKobo: number | undefined = dto.customAmountKobo;

    if (dto.vtuType === "data" && dto.billItemIdentifier && this.digitalGifts) {
      const plansRes = await this.digitalGifts.getVtuPlans(dto.vtuProvider || "mtn");
      const matched = plansRes.plans.find(
        (pl) => pl.bill_item_identifier === dto.billItemIdentifier
      );
      if (matched) {
        resolvedUnitVtuKobo = Math.round(matched.amount * 100);
        resolvedVtuPlanTitle = `${plansRes.provider.name} ${matched.name}`;
      }
    } else if (dto.vtuType === "airtime" && dto.customAmountKobo) {
      const providerLabel = (dto.vtuProvider || "MTN").toUpperCase();
      resolvedVtuPlanTitle = `${providerLabel} ₦${Math.round(dto.customAmountKobo / 100).toLocaleString()} Airtime Top-Up`;
    }

    const phonesCount = Math.max(1, recipientPhones.length);

    // Calculate subtotal
    let subtotalKobo = 0;
    const orderItemsData = rawItems.map((item) => {
      const p = productMap.get(item.productId)!;
      const isVtuItem =
        Boolean(dto.vtuType) ||
        p.digitalKind === "AIRTIME" ||
        p.digitalKind === "DATA";
      const baseUnitPriceKobo =
        isVtuItem && resolvedUnitVtuKobo ? resolvedUnitVtuKobo : p.priceKobo;
      const effectiveQty = isVtuItem && phonesCount > 1 ? phonesCount : item.qty;
      subtotalKobo += baseUnitPriceKobo * effectiveQty;
      const baseTitle =
        isVtuItem && resolvedVtuPlanTitle ? resolvedVtuPlanTitle : p.title;
      const finalTitle = item.personalizationText
        ? `${baseTitle} [Custom: ${item.personalizationText}]`
        : baseTitle;
      return {
        productId: p.id,
        title: finalTitle,
        unitPriceKobo: baseUnitPriceKobo,
        qty: effectiveQty,
      };
    });

    // Resolve shipping zone (when physical order) and evaluate active discount rules
    const allDigital = products.every((p) => p.isDigital) || Boolean(dto.vtuType);

    let discountResult = {
      discountKobo: 0,
      discountRuleId: null as string | null,
      discountLabel: null as string | null,
    };
    if (
      !allDigital &&
      typeof (this.prisma as any).discountRule?.findMany === "function"
    ) {
      const activeRules = await (this.prisma as any).discountRule.findMany({
        where: { isActive: true },
      });
      if (Array.isArray(activeRules) && activeRules.length > 0) {
        const hasCuratedBox = products.some((p) => p.boxRole === "GIFT_BOX");
        discountResult = evaluateOrderDiscount({
          rules: activeRules,
          hasCuratedBox,
          items: orderItemsData.map((item) => {
            const p = productMap.get(item.productId)!;
            return {
              productId: item.productId,
              qty: item.qty,
              unitPriceKobo: item.unitPriceKobo,
              costPriceKobo: p.costPriceKobo,
              compareAtPriceKobo: (p as any).compareAtPriceKobo ?? null,
              isDigital: p.isDigital,
              isBoxPackaging: p.boxRole === "GIFT_BOX",
            };
          }),
        });
      }
    }

    const discountedSubtotalKobo = Math.max(
      0,
      subtotalKobo - discountResult.discountKobo
    );
    const packagingId = dto.packagingId || "standard";
    const packagingExtraKobo = allDigital
      ? 0
      : dto.wrapping
        ? GIFT_WRAPPING_FEE_KOBO
        : 0;

    let selectedShippingZone: { id: string; name: string; priceKobo: number; enabled: boolean } | null = null;
    if (!allDigital && dto.shippingZoneId) {
      selectedShippingZone = await this.prisma.shippingZone.findUnique({
        where: { id: dto.shippingZoneId },
      });
      if (!selectedShippingZone || !selectedShippingZone.enabled) {
        throw new BadRequestException("Selected shipping zone is unavailable.");
      }
    }

    const deliveryFeeKobo = allDigital
      ? 0
      : selectedShippingZone
        ? selectedShippingZone.priceKobo
        : subtotalKobo >= FREE_DELIVERY_THRESHOLD_KOBO
          ? 0
          : STANDARD_DELIVERY_FEE_KOBO;

    const taxSettings = await this.getPublicTaxSettings();
    const vatRate = taxSettings.vatEnabled ? taxSettings.vatRatePercent / 100 : 0;
    const giftVatKobo =
      allDigital || !taxSettings.vatEnabled
        ? 0
        : Math.round(discountedSubtotalKobo * vatRate);
    const shippingVatKobo =
      !allDigital && taxSettings.vatEnabled && deliveryFeeKobo > 0
        ? deliveryFeeKobo - Math.round(deliveryFeeKobo / (1 + vatRate))
        : 0;
    const vatKobo = giftVatKobo + shippingVatKobo;

    const smsFeePerRecipientKobo = Number(
      this.config?.get("SMS_NOTIFICATION_FEE_KOBO", 2500) ?? 2500
    );
    const sendRecipientSms = Boolean((dto as any).sendRecipientSms);
    const smsTargetCount = sendRecipientSms
      ? recipientPhones.length > 0
        ? recipientPhones.length
        : dto.recipient?.phone || dto.recipientPhone
          ? 1
          : 0
      : 0;
    const smsFeeKobo =
      sendRecipientSms && smsTargetCount > 0
        ? smsFeePerRecipientKobo * smsTargetCount
        : 0;

    const totalKobo =
      discountedSubtotalKobo +
      giftVatKobo +
      deliveryFeeKobo +
      packagingExtraKobo +
      smsFeeKobo;
    const currency = (dto.currency || "NGN").toUpperCase();

    // Generate unique order number and tracking token
    const orderYear = new Date().getFullYear();
    const orderHex = crypto.randomBytes(3).toString("hex").toUpperCase();
    const orderNumber = `GV-${orderYear}-${orderHex}`;
    const trackingToken = `trk_${crypto.randomBytes(12).toString("hex")}`;
    const paymentReference = `ord_${crypto.randomBytes(12).toString("hex")}`;
    const recipientName =
      dto.recipient?.name || dto.recipientName || "Valued Recipient";
    const recipientPhone =
      dto.recipient?.phone || dto.recipientPhone || recipientPhones[0];
    const recipientEmail = dto.recipient?.email;

    const preferredDeliveryDate = dto.preferredDeliveryDate?.trim() || undefined;
    const deliveryTimingNote = dto.deliveryTimingNote?.trim() || undefined;
    const isSurprise = Boolean(dto.isSurprise);

    const addressPayload =
      dto.address ||
      dto.vtuType ||
      dto.vtuProvider ||
      dto.billItemIdentifier ||
      recipientPhones.length > 0 ||
      sendRecipientSms ||
      isSurprise ||
      preferredDeliveryDate ||
      deliveryTimingNote
        ? {
            ...(dto.address ? (dto.address as any) : {}),
            ...(dto.vtuType ? { vtuType: dto.vtuType } : {}),
            ...(dto.vtuProvider ? { vtuProvider: dto.vtuProvider } : {}),
            ...(dto.billItemIdentifier
              ? { billItemIdentifier: dto.billItemIdentifier }
              : {}),
            ...(resolvedUnitVtuKobo
              ? { unitVtuAmountKobo: resolvedUnitVtuKobo }
              : {}),
            ...(recipientPhones.length > 0 ? { recipientPhones } : {}),
            ...(isSurprise ? { isSurprise: true } : {}),
            ...(preferredDeliveryDate ? { preferredDeliveryDate } : {}),
            ...(deliveryTimingNote ? { deliveryTimingNote } : {}),
            ...(sendRecipientSms
              ? {
                  sendRecipientSms: true,
                  smsFeeKobo,
                  ...(user?.name && !isSurprise ? { senderName: user.name } : {}),
                }
              : {}),
          }
        : undefined;

    // Initialize Payment Gateway before DB transaction to avoid holding DB locks over HTTP I/O
    // and to eliminate post-creation update round trips
    const isWalletCheckout =
      (dto as any).paymentMethod === "wallet";
    const gateway = this.paymentGatewayRegistry.getGatewayForCurrency(currency);
    const callbackUrl =
      dto.callbackUrl ?? `${this.getAppUrl()}/orders?payment_ref=${paymentReference}`;
    const paymentInit = isWalletCheckout
      ? {
          authorizationUrl: "",
          accessCode: "",
          reference: paymentReference,
        }
      : await gateway.initializePayment({
          reference: paymentReference,
          amountSubunits: totalKobo,
          customerEmail: buyerEmail,
          customerName: user?.name,
          currency,
          callbackUrl,
          metadata: {
            orderNumber,
            buyerUserId: user?.id,
          },
        });

    // Create Payment, Order, OrderItems, and OrderStatusHistory atomically in a single transaction
    const { order, payment } = await this.prisma.$transaction(async (tx) => {
      const newPayment = await tx.payment.create({
        data: {
          reference: paymentReference,
          currency,
          amountKobo: totalKobo,
          feeKobo: smsFeeKobo,
          status: PaymentStatus.INITIATED,
          accessCode: paymentInit.accessCode || null,
          authorizationUrl: paymentInit.authorizationUrl || null,
          payerEmail: buyerEmail,
          provider: isWalletCheckout ? "GIVVLY_WALLET" : gateway.providerName,
          channel: isWalletCheckout ? "givvly_wallet" : null,
          metadata: {
            orderNumber,
            itemsCount: orderItemsData.length,
            payerName: user?.name || "Direct Customer",
          },
        },
      });

      const newOrder = await tx.order.create({
        data: {
          number: orderNumber,
          buyerUserId: user?.id,
          buyerEmail,
          eventId: dto.eventId,
          recipientName,
          recipientPhone,
          recipientEmail,
          address: addressPayload as any,
          giftNote: dto.giftNote,
          wrapStyle: dto.wrapStyle || packagingId,
          status: OrderStatus.PENDING_PAYMENT,
          subtotalKobo: subtotalKobo + packagingExtraKobo,
          deliveryFeeKobo,
          vatKobo,
          discountKobo: discountResult.discountKobo,
          discountRuleId: discountResult.discountRuleId,
          discountLabel: discountResult.discountLabel,
          shippingZoneId: selectedShippingZone?.id ?? null,
          shippingZoneName: selectedShippingZone?.name ?? null,
          feeKobo: smsFeeKobo,
          totalKobo,
          paymentId: newPayment.id,
          trackingToken,
          items: {
            create: orderItemsData,
          },
          history: {
            create: [
              {
                status: OrderStatus.PENDING_PAYMENT,
                note: "Order created, awaiting payment authorization",
                actorId: user?.id,
              },
            ],
          },
        },
        include: {
          items: true,
        },
      });

      return { order: newOrder, payment: newPayment };
    });

    const whatsappLink = generateOrderWhatsAppLink({
      orderNumber: order.number,
      trackingToken: order.trackingToken,
      items: orderItemsData,
      totalKobo,
      currency,
      recipientName,
      deliveryCity: dto.address?.city,
      giftNote: dto.giftNote,
    });

    this.logger.log(
      `Order created: number=${order.number}, total=${totalKobo} ${currency}, ref=${payment.reference}`
    );

    return {
      order: {
        id: order.id,
        number: order.number,
        status: order.status,
        subtotalKobo: order.subtotalKobo,
        deliveryFeeKobo: order.deliveryFeeKobo,
        totalKobo: order.totalKobo,
        trackingToken: order.trackingToken,
        recipientName: order.recipientName,
        items: order.items,
        createdAt: order.createdAt,
      },
      payment: {
        reference: payment.reference,
        accessCode: paymentInit.accessCode,
        authorizationUrl: paymentInit.authorizationUrl,
        amountKobo: totalKobo,
        currency,
      },
      whatsappLink,
    };
  }

  /**
   * Re-initialize payment for a PENDING_PAYMENT order
   */
  async repayOrder(
    orderId: string,
    user?: { id: string; email: string },
    callbackUrl?: string
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, payment: true },
    });

    if (!order) {
      throw new NotFoundException(`Order with id '${orderId}' not found`);
    }

    if (user && order.buyerUserId && order.buyerUserId !== user.id) {
      throw new ForbiddenException("You cannot pay for this order");
    }

    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw new BadRequestException(
        `Order is not awaiting payment (status: ${order.status})`
      );
    }

    const newReference = `ord_${crypto.randomBytes(12).toString("hex")}`;
    const currency = order.payment?.currency || "NGN";

    const gateway = this.paymentGatewayRegistry.getGatewayForCurrency(currency);
    const resolvedCallbackUrl =
      callbackUrl ?? `${this.getAppUrl()}/orders/${order.id}?payment_ref=${newReference}`;
    const paymentInit = await gateway.initializePayment({
      reference: newReference,
      amountSubunits: order.totalKobo,
      customerEmail: order.buyerEmail,
      currency,
      callbackUrl: resolvedCallbackUrl,
      metadata: {
        orderId: order.id,
        orderNumber: order.number,
        buyerUserId: user?.id,
      },
    });

    await this.prisma.$transaction(async (tx) => {
      const newPayment = await tx.payment.create({
        data: {
          reference: newReference,
          currency,
          amountKobo: order.totalKobo,
          feeKobo: 0,
          status: PaymentStatus.INITIATED,
          payerEmail: order.buyerEmail,
          accessCode: paymentInit.accessCode,
          authorizationUrl: paymentInit.authorizationUrl,
          provider: gateway.providerName,
          metadata: {
            orderId: order.id,
            orderNumber: order.number,
          },
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { paymentId: newPayment.id },
      });
    });

    return {
      order: {
        id: order.id,
        number: order.number,
        status: order.status,
        subtotalKobo: order.subtotalKobo,
        deliveryFeeKobo: order.deliveryFeeKobo,
        totalKobo: order.totalKobo,
        trackingToken: order.trackingToken,
        recipientName: order.recipientName,
        items: (order.items || []).map((i) => ({
          name: i.title,
          title: i.title,
          qty: i.qty,
          unitPriceKobo: i.unitPriceKobo,
        })),
        createdAt: order.createdAt,
      },
      reference: newReference,
      accessCode: paymentInit.accessCode,
      authorizationUrl: paymentInit.authorizationUrl,
      amountKobo: order.totalKobo,
      currency,
    };
  }

  /**
   * List orders for authenticated buyer
   */
  async getBuyerOrders(userId: string, status?: OrderStatus) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });

    const where: any = {
      OR: [
        { buyerUserId: userId },
        ...(user?.email ? [{ buyerEmail: user.email }] : []),
      ],
    };
    if (status) {
      where.status = status;
    }

    const orders = await this.prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        history: { orderBy: { createdAt: "asc" } },
        review: true,
        disputes: true,
      },
    });

    return orders.map((order) => ({
      ...order,
      items: (order.items || []).map((i) => ({
        ...i,
        name: i.title,
      })),
      timeline: (order.history || []).map((h) => ({
        status: h.status,
        at:
          typeof h.createdAt === "string"
            ? h.createdAt
            : h.createdAt?.toISOString?.() ?? String(h.createdAt),
      })),
    }));
  }

  /**
   * Get order details by ID
   */
  async getOrderById(orderId: string, user: { id: string; role: string }) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        history: { orderBy: { createdAt: "asc" } },
        review: true,
        disputes: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Order with id '${orderId}' not found`);
    }

    if (
      user.role !== "ADMIN" &&
      order.buyerUserId &&
      order.buyerUserId !== user.id
    ) {
      const userObj = await this.prisma.user?.findUnique({
        where: { id: user.id },
        select: { email: true },
      });
      if (order.buyerEmail !== userObj?.email) {
        throw new ForbiddenException("You do not have access to this order");
      }
    }

    return {
      ...order,
      items: (order.items || []).map((i) => ({
        ...i,
        name: i.title,
      })),
      timeline: (order.history || []).map((h) => ({
        status: h.status,
        at:
          typeof h.createdAt === "string"
            ? h.createdAt
            : h.createdAt?.toISOString?.() ?? String(h.createdAt),
      })),
    };
  }

  /**
   * Verify and confirm payment for an order
   */
  async verifyOrderPayment(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payment: true, items: true },
    });

    if (!order) {
      throw new NotFoundException(`Order with id '${orderId}' not found`);
    }

    if (
      order.status === OrderStatus.CONFIRMED ||
      order.status === OrderStatus.PACKED ||
      order.status === OrderStatus.SHIPPED ||
      order.status === OrderStatus.DELIVERED
    ) {
      return { order, verified: true, status: order.status };
    }

    if (!order.payment) {
      throw new BadRequestException("No payment associated with this order");
    }

    const gateway = this.paymentGatewayRegistry.getGateway(
      order.payment.provider || undefined
    );
    let verifyRes: Awaited<ReturnType<typeof gateway.verifyPayment>>;
    try {
      verifyRes = await gateway.verifyPayment(order.payment.reference);
    } catch (err: any) {
      const msg = String(err?.message || "");
      if (/no transaction|not found/i.test(msg)) {
        this.logger.warn(
          `Gateway has no recorded transaction yet for order ${order.number} (${order.payment.reference}): ${msg}`
        );
        return { order, verified: false, status: order.status };
      }
      throw err;
    }

    if (verifyRes.status === "success") {
      let updatedOrder = await this.prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: order.payment!.id },
          data: {
            status: PaymentStatus.SUCCESS,
            paidAt: new Date(),
            channel: verifyRes.channel || "card",
            providerFeeKobo: verifyRes.feesSubunits,
          },
        });

        const confirmedOrder = await tx.order.update({
          where: { id: order.id },
          data: {
            status: OrderStatus.CONFIRMED,
            history: {
              create: [
                {
                  status: OrderStatus.CONFIRMED,
                  note: `Payment verified successfully via ${gateway.providerName} (ref: ${order.payment!.reference})`,
                },
              ],
            },
          },
          include: { items: true, history: true },
        });

        const redemptionMeta = order.customWishData as
          | { kind?: string; registryItemIds?: string[] }
          | null
          | undefined;
        if (
          redemptionMeta?.kind === "REGISTRY_REDEMPTION" &&
          Array.isArray(redemptionMeta.registryItemIds) &&
          redemptionMeta.registryItemIds.length > 0
        ) {
          await tx.registryItem.updateMany({
            where: { id: { in: redemptionMeta.registryItemIds } },
            data: {
              status: "REDEEMED" as any,
              redeemedOrderId: order.id,
              redeemedAt: new Date(),
            },
          });
        }

        // Batch fetch and concurrently decrement stock for tracked products
        const itemProductIds = Array.from(
          new Set(order.items.map((item) => item.productId))
        );
        const products =
          typeof tx.product.findMany === "function"
            ? await tx.product.findMany({
              where: { id: { in: itemProductIds } },
              select: { id: true, stock: true },
            })
            : (
              await Promise.all(
                itemProductIds.map((id) =>
                  tx.product.findUnique({ where: { id } })
                )
              )
            ).filter(Boolean);
        const productById = new Map(
          (products as Array<{ id: string; stock: number | null }>).map((p) => [
            p.id,
            p,
          ])
        );

        await Promise.all(
          order.items.map(async (item) => {
            const product = productById.get(item.productId);
            if (product && product.stock !== null) {
              await tx.product.update({
                where: { id: item.productId },
                data: {
                  stock: Math.max(0, product.stock - item.qty),
                },
              });
            }
          })
        );

        // Post balanced ledger capture
        const currency = order.payment?.currency || "NGN";
        await this.ledger.postTransaction(
          {
            reference: `payment:${order.payment!.id}:order_capture`,
            kind: "PAYMENT_CAPTURE",
            description: `Direct Order ${order.number} capture (${currency}) via ${gateway.providerName}`,
            paymentId: order.payment!.id,
            entries: [
              {
                accountCode: `PROVIDER_CLEARING:${currency}`,
                direction: Direction.DEBIT,
                amountKobo: order.payment!.amountKobo,
              },
              {
                accountCode: `PLATFORM_REVENUE:${currency}`,
                direction: Direction.CREDIT,
                amountKobo: order.payment!.amountKobo,
              },
            ],
          },
          tx
        );

        return confirmedOrder;
      });

      if (this.digitalGifts) {
        try {
          const digitalRes = await this.digitalGifts.fulfillDigitalOrder(order.id);
          if (digitalRes.fulfilled) {
            updatedOrder =
              (await this.prisma.order.findUnique({
                where: { id: order.id },
                include: { items: true, history: true },
              })) ?? updatedOrder;
          }
        } catch (err: any) {
          this.logger.warn(
            `Digital fulfillment after verifyOrderPayment encountered an error for order ${order.number}: ${err.message}`
          );
        }
      }

      if (this.notifications && order.buyerEmail) {
        try {
          const trackingUrl = `https://givvly.store/track/${order.trackingToken}`;
          await this.notifications.sendOrderConfirmedEmail(
            order.buyerEmail,
            order.buyerUserId || undefined,
            order.recipientName || "Valued Customer",
            order.number,
            order.totalKobo,
            order.payment?.currency || "NGN",
            trackingUrl
          );
        } catch (err: any) {
          this.logger.warn(
            `Could not dispatch order confirmation email for ${order.number}: ${err.message}`
          );
        }
      }

      void this.notifications
        ?.dispatchOrderRecipientSmsIfRequested?.(order.id)
        ?.catch?.(() => {});

      void this.notifications?.notifyAdmins({
        type: "ADMIN_ORDER_PAID",
        category: "ORDERS",
        title: `New Paid Order: ${order.number}`,
        body: `Order ${order.number} (${order.payment?.currency || "NGN"} ${(order.totalKobo / 100).toLocaleString()}) from ${order.recipientName || "Customer"} is confirmed and ready for fulfillment.`,
        actionPath: "/admin/orders",
        data: {
          orderId: order.id,
          orderNumber: order.number,
          totalKobo: order.totalKobo,
        },
      });

      return {
        order: updatedOrder,
        verified: true,
        status: updatedOrder?.status || OrderStatus.CONFIRMED,
      };
    }

    return { order, verified: false, status: order.status };
  }

  /**
   * Cancel an order (Buyer can cancel if PENDING_PAYMENT or CONFIRMED before PACKED)
   */
  async cancelOrder(
    orderId: string,
    user: { id: string; role: string },
    reason?: string
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) {
      throw new NotFoundException(`Order with id '${orderId}' not found`);
    }

    const isAuthorized =
      user.role === "ADMIN" || order.buyerUserId === user.id;
    if (!isAuthorized) {
      throw new ForbiddenException("You cannot cancel this order");
    }

    const role = user.role === "ADMIN" ? "ADMIN" : "BUYER";
    const allowed = canOrderTransition(order.status, OrderStatus.CANCELLED, role);
    if (!allowed) {
      throw new ConflictException(
        `Order cannot be cancelled from current status '${order.status}'`
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // If order was already confirmed, restore product stock concurrently
      if (order.status === OrderStatus.CONFIRMED) {
        await Promise.all(
          order.items.map((item) =>
            tx.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.qty } },
            })
          )
        );
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.CANCELLED,
          history: {
            create: [
              {
                status: OrderStatus.CANCELLED,
                note: reason || `Cancelled by ${role.toLowerCase()}`,
                actorId: user.id,
              },
            ],
          },
        },
        include: { items: true, history: true },
      });

      return updated;
    });
  }

  /**
   * Add a review for a DELIVERED order
   */
  async createReview(
    orderId: string,
    userId: string,
    dto: ReviewOrderDto
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, review: true },
    });

    if (!order) {
      throw new NotFoundException(`Order with id '${orderId}' not found`);
    }

    if (order.buyerUserId !== userId) {
      throw new ForbiddenException("Only the order buyer can write a review");
    }

    if (order.status !== OrderStatus.DELIVERED) {
      throw new BadRequestException("Reviews can only be submitted after delivery");
    }

    if (order.review) {
      throw new ConflictException("A review has already been submitted for this order");
    }

    return this.prisma.$transaction(async (tx) => {
      const itemProductIds = Array.from(
        new Set(order.items.map((item) => item.productId))
      );

      const [review, products] = await Promise.all([
        tx.review.create({
          data: {
            orderId: order.id,
            userId,
            vendorId: order.vendorId || "givvly-curated",
            rating: dto.rating,
            comment: dto.comment,
          },
        }),
        typeof tx.product.findMany === "function"
          ? tx.product.findMany({
            where: { id: { in: itemProductIds } },
            select: { id: true, ratingAvg: true, ratingCount: true },
          })
          : Promise.all(
            itemProductIds.map((id) =>
              tx.product.findUnique({ where: { id } })
            )
          ),
      ]);

      const productMap = new Map(
        (products ?? [])
          .filter(Boolean)
          .map((p: any) => [p.id, p])
      );

      // Update rating for all products in this order concurrently
      await Promise.all(
        itemProductIds.map(async (productId) => {
          const prod = productMap.get(productId);
          if (prod) {
            const currentCount = prod.ratingCount ?? 0;
            const currentAvg = prod.ratingAvg ?? 0;
            const newCount = currentCount + 1;
            const newAvg = (currentAvg * currentCount + dto.rating) / newCount;

            await tx.product.update({
              where: { id: productId },
              data: {
                ratingAvg: Math.round(newAvg * 10) / 10,
                ratingCount: newCount,
              },
            });
          }
        })
      );

      return review;
    });
  }

  /**
   * Open a dispute on an order (within 14 days of delivery or while shipped)
   */
  async createDispute(
    orderId: string,
    userId: string,
    dto: DisputeOrderDto
  ) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException(`Order with id '${orderId}' not found`);
    }

    if (order.buyerUserId !== userId) {
      throw new ForbiddenException("Only the order buyer can open a dispute");
    }

    const allowed = canOrderTransition(order.status, OrderStatus.DISPUTED, "BUYER");
    if (!allowed) {
      throw new ConflictException(
        `Disputes can only be opened for shipped or delivered orders (current status: ${order.status})`
      );
    }

    // Check 14-day window if delivered
    if (order.deliveredAt) {
      const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
      if (order.deliveredAt < fourteenDaysAgo) {
        throw new BadRequestException("The 14-day dispute window for this order has expired");
      }
    }

    const dispute = await this.prisma.$transaction(async (tx) => {
      const createdDispute = await tx.dispute.create({
        data: {
          orderId: order.id,
          openedById: userId,
          type: dto.type,
          description: dto.description,
          status: DisputeStatus.OPEN,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.DISPUTED,
          history: {
            create: [
              {
                status: OrderStatus.DISPUTED,
                note: `Dispute opened: ${dto.type} - ${dto.description.substring(0, 80)}...`,
                actorId: userId,
              },
            ],
          },
        },
      });

      return createdDispute;
    });

    void this.notifications?.notifyAdmins({
      type: "ADMIN_ORDER_DISPUTE",
      category: "ORDERS",
      title: `Order Dispute Opened: ${order.number}`,
      body: `A ${dto.type} dispute was opened on order ${order.number}: "${dto.description.slice(0, 140)}".`,
      actionPath: "/admin/orders",
      data: {
        orderId: order.id,
        orderNumber: order.number,
        disputeId: dispute.id,
        disputeType: dto.type,
      },
    });

    return dispute;
  }

  /**
   * Public tracking by unguessable trackingToken or order number
   */
  async trackOrderByToken(token: string) {
    const include = {
      items: {
        select: {
          title: true,
          qty: true,
          unitPriceKobo: true,
        },
      },
      history: {
        select: {
          status: true,
          note: true,
          createdAt: true,
        },
        orderBy: { createdAt: "asc" as const },
      },
    };

    const order =
      typeof this.prisma.order.findFirst === "function"
        ? await this.prisma.order.findFirst({
          where: {
            OR: [{ trackingToken: token }, { number: token }, { id: token }],
          },
          include,
        })
        : await this.prisma.order.findUnique({
          where: { trackingToken: token },
          include,
        });

    if (!order) {
      throw new NotFoundException("Order tracking record not found");
    }

    const address = order.address as any;
    const isVtu = Boolean(address?.vtuType);
    const deliveryCity = address?.city;
    const deliveryState = address?.state;
    const vtuPhones: string[] | undefined = isVtu
      ? Array.isArray(address?.recipientPhones) && address.recipientPhones.length > 0
        ? address.recipientPhones
        : order.recipientPhone
          ? [order.recipientPhone]
          : undefined
      : undefined;

    return {
      id: order.id,
      number: order.number,
      orderNumber: order.number,
      status: order.status,
      recipientName: order.recipientName,
      recipientPhone: isVtu
        ? order.recipientPhone || vtuPhones?.[0]
        : undefined,
      giftNote: order.giftNote || undefined,
      vtuType: address?.vtuType,
      vtuProvider: address?.vtuProvider,
      vtuPhones,
      deliveryLocation:
        !isVtu && deliveryCity && deliveryState
          ? `${deliveryCity}, ${deliveryState}`
          : undefined,
      items: (order.items || []).map((i) => ({
        name: i.title,
        title: i.title,
        qty: i.qty,
        unitPriceKobo: i.unitPriceKobo,
      })),
      history: order.history,
      timeline: (order.history || []).map((h) => ({
        status: h.status,
        at:
          typeof h.createdAt === "string"
            ? h.createdAt
            : h.createdAt?.toISOString?.() ?? String(h.createdAt),
      })),
      subtotalKobo: order.subtotalKobo,
      deliveryFeeKobo: order.deliveryFeeKobo,
      vatKobo: order.vatKobo,
      packagingFeeKobo: order.packagingFeeKobo,
      feeKobo: order.feeKobo,
      totalKobo: order.totalKobo,
      createdAt: order.createdAt,
      deliveredAt: order.deliveredAt,
      whatsappSupportLink: generateOrderWhatsAppLink({
        orderNumber: order.number,
        trackingToken: order.trackingToken,
        items: order.items,
        totalKobo: order.totalKobo,
        recipientName: order.recipientName,
        deliveryCity,
      }),
    };
  }

  /**
   * Submit a Bespoke Wish Package for Admin Quotation (No Event Required)
   */
  async createBespokeWishPackage(
    dto: CreateBespokeWishPackageInput,
    user?: { id: string; email: string; name?: string }
  ) {
    const buyerEmail = user?.email || dto.buyerEmail;
    const buyerUserId = user?.id || null;

    const orderYear = new Date().getFullYear();
    const orderHex = crypto.randomBytes(3).toString("hex").toUpperCase();
    const orderNumber = `GV-WISH-${orderYear}-${orderHex}`;
    const trackingToken = `trk_${crypto.randomBytes(12).toString("hex")}`;

    const addressPayload = {
      street: dto.street,
      area: dto.area,
      city: dto.city,
      state: dto.state,
      country: "Nigeria",
    };

    const customWishData = {
      isBespokeWish: true,
      occasion: dto.occasion,
      buyerName: dto.buyerName,
      buyerPhone: dto.buyerPhone,
      targetBudgetHint: dto.targetBudgetHint || undefined,
      wrapStyle: dto.wrapStyle,
      items: dto.items,
      adminNote: undefined,
      quotedAt: undefined,
      estimatedDeliveryDays: undefined,
    };

    const order = await this.prisma.order.create({
      data: {
        number: orderNumber,
        buyerUserId,
        buyerEmail,
        recipientName: dto.recipientName,
        recipientPhone: dto.recipientPhone,
        recipientEmail: dto.recipientEmail || null,
        address: addressPayload,
        giftNote: dto.giftNote || null,
        wrapStyle: dto.wrapStyle,
        status: OrderStatus.AWAITING_QUOTE,
        subtotalKobo: 0,
        packagingFeeKobo: 0,
        deliveryFeeKobo: 0,
        feeKobo: 0,
        totalKobo: 0,
        trackingToken,
        customWishData,
        history: {
          create: [
            {
              status: OrderStatus.AWAITING_QUOTE,
              note: `Bespoke wish package submitted with ${dto.items.length} item(s) for quotation.`,
              actorId: buyerUserId,
            },
          ],
        },
      },
      include: {
        history: { orderBy: { createdAt: "asc" } },
      },
    });

    // Notify user via email
    if (this.notifications) {
      void this.notifications.notify({
        userId: buyerUserId || undefined,
        toAddress: buyerEmail,
        channel: Channel.EMAIL,
        type: "BESPOKE_WISH_SUBMITTED",
        category: "ORDERS",
        title: `Your Givvly Bespoke Wish Package (${orderNumber}) is under review!`,
        body: `We've received your bespoke wish package with ${dto.items.length} item(s). Our concierge team is sourcing verified pricing and will send you an itemized quote shortly.`,
      }).catch((err: unknown) => this.logger.warn(`Failed to send bespoke wish confirmation email: ${err}`));
    }

    return {
      id: order.id,
      number: order.number,
      trackingToken: order.trackingToken,
      status: order.status,
      recipientName: order.recipientName,
      itemsCount: dto.items.length,
      createdAt: order.createdAt.toISOString(),
    };
  }

  /**
   * Fetch Bespoke Wish Package Detail by tracking token (or order ID)
   */
  async getBespokeWishDetailByToken(token: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: token }, { id: token }],
      },
      include: {
        history: { orderBy: { createdAt: "asc" } },
        payment: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Bespoke wish order not found for token '${token}'`);
    }

    const wishData = (order.customWishData as any) || {};
    const address = (order.address as any) || {};

    return {
      id: order.id,
      orderNumber: order.number,
      trackingToken: order.trackingToken,
      status: order.status,
      buyerName: wishData.buyerName,
      buyerEmail: order.buyerEmail,
      buyerPhone: wishData.buyerPhone,
      recipientName: order.recipientName,
      recipientPhone: order.recipientPhone,
      recipientEmail: order.recipientEmail,
      deliveryAddress: {
        street: address.street || "",
        area: address.area || "",
        city: address.city || "",
        state: address.state || "",
      },
      wrapStyle: order.wrapStyle,
      giftNote: order.giftNote,
      subtotalKobo: order.subtotalKobo,
      packagingFeeKobo: order.packagingFeeKobo,
      deliveryFeeKobo: order.deliveryFeeKobo,
      totalKobo: order.totalKobo,
      customWishData: {
        isBespokeWish: Boolean(wishData.isBespokeWish),
        occasion: wishData.occasion || "Celebration",
        targetBudgetHint: wishData.targetBudgetHint,
        items: Array.isArray(wishData.items) ? wishData.items : [],
        adminNote: wishData.adminNote,
        quotedAt: wishData.quotedAt,
        estimatedDeliveryDays: wishData.estimatedDeliveryDays,
      },
      payment: order.payment
        ? {
            id: order.payment.id,
            status: order.payment.status,
            reference: order.payment.reference,
          }
        : null,
      history: order.history.map((h) => ({
        status: h.status,
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      })),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }

  /**
   * Initialize Paystack Payment for a QUOTED Bespoke Wish Order
   */
  async initializeQuotePayment(
    token: string,
    user?: { id?: string; email?: string },
    callbackUrl?: string
  ) {
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: token }, { id: token }],
      },
      include: { payment: true },
    });

    if (!order) {
      throw new NotFoundException(`Order not found for token '${token}'`);
    }

    if (order.status !== OrderStatus.QUOTED) {
      if (order.status === OrderStatus.CONFIRMED || order.status === OrderStatus.PACKED) {
        throw new BadRequestException("This bespoke order quote has already been paid and confirmed.");
      }
      throw new BadRequestException(`Order cannot be paid while in status '${order.status}'. It must be QUOTED first.`);
    }

    if (order.totalKobo <= 0) {
      throw new BadRequestException("Total quote amount must be greater than zero.");
    }

    const gateway = this.paymentGatewayRegistry.getGatewayForCurrency("NGN");
    const paymentReference = `ord_wish_${crypto.randomBytes(12).toString("hex")}`;
    const resolvedCallbackUrl =
      callbackUrl ??
      `${this.getAppUrl()}/orders/quote/${encodeURIComponent(token)}?payment_ref=${paymentReference}`;

    const paymentInit = await gateway.initializePayment({
      reference: paymentReference,
      amountSubunits: order.totalKobo,
      currency: "NGN",
      customerEmail: order.buyerEmail,
      callbackUrl: resolvedCallbackUrl,
      metadata: {
        orderId: order.id,
        orderNumber: order.number,
        type: "BESPOKE_WISH_PACKAGE",
      },
    });

    // Record payment
    const payment = await this.prisma.payment.create({
      data: {
        reference: paymentReference,
        currency: "NGN",
        amountKobo: order.totalKobo,
        feeKobo: 0,
        status: PaymentStatus.INITIATED,
        accessCode: paymentInit.accessCode,
        authorizationUrl: paymentInit.authorizationUrl,
        payerEmail: order.buyerEmail,
        provider: gateway.providerName,
        metadata: {
          orderId: order.id,
          orderNumber: order.number,
        },
      },
    });

    await this.prisma.order.update({
      where: { id: order.id },
      data: {
        paymentId: payment.id,
      },
    });

    return {
      orderId: order.id,
      orderNumber: order.number,
      totalKobo: order.totalKobo,
      authorizationUrl: paymentInit.authorizationUrl,
      reference: paymentReference,
    };
  }

  private formatInvoiceAmount(kobo: number, currency = "NGN"): string {
    const major = kobo / 100;
    try {
      return new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(major);
    } catch {
      return `₦${major.toLocaleString("en-NG")}`;
    }
  }

  private buildOrderInvoiceHtml(order: any): string {
    const currency = order.payment?.currency || "NGN";
    const appUrl = this.getAppUrl();
    const publicBase =
      appUrl.includes("localhost") || appUrl.includes("127.0.0.1")
        ? "https://www.givvly.store"
        : appUrl.replace(/\/$/, "");

    const addr =
      typeof order.address === "string"
        ? order.address
        : order.address
          ? [
              order.address.street,
              order.address.area,
              order.address.city,
              order.address.state,
            ]
              .filter(Boolean)
              .join(", ")
          : undefined;

    const providerLabel =
      order.payment?.channel === "givvly_wallet" ||
      order.payment?.provider === "GIVVLY_WALLET"
        ? "Givvly Wallet"
        : order.payment?.provider || "Flutterwave";

    const statusTone =
      order.status === "CANCELLED" || order.status === "DISPUTED"
        ? "danger"
        : order.status === "PENDING_PAYMENT" ||
            order.status === "AWAITING_QUOTE" ||
            order.status === "QUOTED"
          ? "warning"
          : "success";

    const feeKobo = Number(order.feeKobo ?? order.payment?.feeKobo ?? 0);
    const vatKobo = Number(order.vatKobo ?? 0);
    const deliveryFeeKobo = Number(order.deliveryFeeKobo ?? 0);
    const packagingFeeKobo = Number(order.packagingFeeKobo ?? 0);
    const subtotalKobo = Number(order.subtotalKobo ?? order.totalKobo ?? 0);

    return renderGivvlyInvoiceHtml({
      invoiceNumber: `INV #${order.number}`,
      reference: order.payment?.reference || order.number,
      status: String(order.status || "CONFIRMED").replace(/_/g, " "),
      statusTone,
      issuedAt: new Date(order.createdAt || Date.now()).toLocaleString(
        "en-NG",
        {
          dateStyle: "medium",
          timeStyle: "short",
          timeZone: "Africa/Lagos",
        }
      ),
      billedToName: order.buyerEmail || "Givvly Customer",
      billedToEmail: order.buyerEmail || undefined,
      recipientName: order.recipientName || undefined,
      recipientContact: order.recipientPhone || undefined,
      deliveryAddress: addr,
      paymentMethod: providerLabel,
      items: (order.items || []).map((item: any) => ({
        description: item.title || item.name || "Gift Item",
        qty: item.qty || 1,
        unitPriceFormatted: this.formatInvoiceAmount(
          Number(item.unitPriceKobo || 0),
          currency
        ),
        amountFormatted: this.formatInvoiceAmount(
          Number(item.unitPriceKobo || 0) * (item.qty || 1),
          currency
        ),
      })),
      subtotalFormatted: this.formatInvoiceAmount(subtotalKobo, currency),
      wrappingFormatted:
        packagingFeeKobo > 0
          ? this.formatInvoiceAmount(packagingFeeKobo, currency)
          : undefined,
      deliveryFormatted:
        deliveryFeeKobo > 0
          ? this.formatInvoiceAmount(deliveryFeeKobo, currency)
          : undefined,
      vatFormatted:
        vatKobo > 0 ? this.formatInvoiceAmount(vatKobo, currency) : undefined,
      platformFeeFormatted: this.formatInvoiceAmount(feeKobo, currency),
      totalFormatted: this.formatInvoiceAmount(
        Number(order.totalKobo || 0),
        currency
      ),
      trackingUrl: order.trackingToken
        ? `${publicBase}/track/${encodeURIComponent(order.trackingToken)}`
        : undefined,
      logoUrl: `${publicBase}/images/givvly-logo.png`,
    });
  }

  async getOrderInvoiceHtml(
    orderId: string,
    user: { id: string; role?: string }
  ): Promise<string> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, payment: true },
    });

    if (!order) {
      throw new NotFoundException(`Order '${orderId}' not found`);
    }

    if (
      user.role !== "ADMIN" &&
      order.buyerUserId &&
      order.buyerUserId !== user.id
    ) {
      throw new ForbiddenException("You do not have access to this invoice");
    }

    return this.buildOrderInvoiceHtml(order);
  }

  async getPublicOrderInvoiceHtml(token: string): Promise<string> {
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: token }, { number: token }],
      },
      include: { items: true, payment: true },
    });

    if (!order) {
      throw new NotFoundException("Order not found");
    }

    return this.buildOrderInvoiceHtml(order);
  }

  async getPublicTaxSettings(): Promise<{
    vatEnabled: boolean;
    vatRatePercent: number;
  }> {
    try {
      const taxSetting = await (this.prisma as any).platformSetting?.findUnique({
        where: { key: "tax_settings" },
      });
      const val = (taxSetting?.value as Record<string, unknown>) || {};
      const rawRate = Number(val.vatRatePercent);
      return {
        vatEnabled: typeof val.vatEnabled === "boolean" ? val.vatEnabled : false,
        vatRatePercent:
          Number.isFinite(rawRate) && rawRate >= 0 && rawRate <= 100
            ? rawRate
            : 7.5,
      };
    } catch {
      return { vatEnabled: false, vatRatePercent: 7.5 };
    }
  }

  async getPublicPaymentDetails(token: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: token }, { id: token }, { number: token }],
      },
      include: {
        items: true,
        payment: true,
      },
    });

    if (!order) {
      throw new NotFoundException(`Order not found for token '${token}'`);
    }

    const bankSetting = await (this.prisma as any).platformSetting?.findUnique({
      where: { key: "official_bank_account" },
    });
    const bankVal = (bankSetting?.value as Record<string, unknown>) || {};
    const officialBankAccount = {
      bankName:
        (typeof bankVal.bankName === "string" && bankVal.bankName.trim()) ||
        process.env.GIVVLY_BANK_NAME ||
        "",
      accountNumber:
        (typeof bankVal.accountNumber === "string" && bankVal.accountNumber.trim()) ||
        process.env.GIVVLY_BANK_ACCOUNT_NUMBER ||
        "",
      accountName:
        (typeof bankVal.accountName === "string" && bankVal.accountName.trim()) ||
        process.env.GIVVLY_BANK_ACCOUNT_NAME ||
        "",
    };

    const wishData = (order.customWishData as Record<string, unknown>) || {};

    return {
      order: {
        id: order.id,
        number: order.number,
        trackingToken: order.trackingToken,
        status: order.status,
        buyerEmail: order.buyerEmail,
        customerName:
          typeof wishData.customerName === "string" ? wishData.customerName : null,
        recipientName: order.recipientName,
        recipientPhone: order.recipientPhone,
        address: order.address,
        giftNote: order.giftNote,
        subtotalKobo: order.subtotalKobo,
        deliveryFeeKobo: order.deliveryFeeKobo,
        vatKobo: order.vatKobo,
        discountKobo: order.discountKobo,
        totalKobo: order.totalKobo,
        shippingZoneName: order.shippingZoneName,
        createdAt: order.createdAt,
        items: order.items.map((item) => ({
          id: item.id,
          title: item.title,
          qty: item.qty,
          unitPriceKobo: item.unitPriceKobo,
        })),
      },
      payment: order.payment
        ? {
            id: order.payment.id,
            reference: order.payment.reference,
            status: order.payment.status,
            provider: order.payment.provider,
            channel: order.payment.channel,
            paidAt: order.payment.paidAt,
            metadata: order.payment.metadata,
          }
        : null,
      officialBankAccount,
    };
  }

  async initializePublicOrderGatewayPayment(token: string, callbackUrl?: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: token }, { id: token }, { number: token }],
      },
      include: { payment: true },
    });

    if (!order) {
      throw new NotFoundException(`Order not found for token '${token}'`);
    }

    if (
      order.status !== OrderStatus.PENDING_PAYMENT &&
      order.status !== OrderStatus.QUOTED
    ) {
      throw new BadRequestException(
        `Order cannot be paid while in status '${order.status}'.`
      );
    }

    if (
      order.payment?.provider === "BANK_TRANSFER" &&
      order.payment?.status === PaymentStatus.PENDING
    ) {
      throw new BadRequestException(
        "A manual bank transfer is already pending verification for this order."
      );
    }

    const newReference = `ord_${crypto.randomBytes(12).toString("hex")}`;
    const currency = order.payment?.currency || "NGN";
    const gateway = this.paymentGatewayRegistry.getGatewayForCurrency(currency);
    const resolvedCallbackUrl =
      callbackUrl ??
      `${this.getAppUrl()}/pay/${encodeURIComponent(order.trackingToken)}?payment_ref=${newReference}`;

    const paymentInit = await gateway.initializePayment({
      reference: newReference,
      amountSubunits: order.totalKobo,
      customerEmail: order.buyerEmail,
      currency,
      callbackUrl: resolvedCallbackUrl,
      metadata: {
        orderId: order.id,
        orderNumber: order.number,
      },
    });

    await this.prisma.$transaction(async (tx) => {
      const newPayment = await tx.payment.create({
        data: {
          reference: newReference,
          currency,
          amountKobo: order.totalKobo,
          feeKobo: 0,
          status: PaymentStatus.INITIATED,
          payerEmail: order.buyerEmail,
          accessCode: paymentInit.accessCode,
          authorizationUrl: paymentInit.authorizationUrl,
          provider: gateway.providerName,
          metadata: {
            orderId: order.id,
            orderNumber: order.number,
          },
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { paymentId: newPayment.id },
      });
    });

    return {
      orderId: order.id,
      orderNumber: order.number,
      totalKobo: order.totalKobo,
      authorizationUrl: paymentInit.authorizationUrl,
      accessCode: paymentInit.accessCode,
      reference: newReference,
    };
  }

  async submitManualBankTransfer(
    token: string,
    body: {
      senderName: string;
      bankReference?: string;
      proofUrl?: string;
      note?: string;
    }
  ) {
    const senderName = body.senderName?.trim();
    const bankReference = body.bankReference?.trim() || "";
    const proofUrl = body.proofUrl?.trim() || "";
    if (!senderName || senderName.length < 2) {
      throw new BadRequestException("Sender name is required.");
    }
    if ((!bankReference || bankReference.length < 2) && !proofUrl) {
      throw new BadRequestException(
        "Please provide either a transfer reference or upload a receipt screenshot."
      );
    }

    const order = await this.prisma.order.findFirst({
      where: {
        OR: [{ trackingToken: token }, { id: token }, { number: token }],
      },
      include: { payment: true },
    });

    if (!order) {
      throw new NotFoundException(`Order not found for token '${token}'`);
    }

    if (
      order.status !== OrderStatus.PENDING_PAYMENT &&
      order.status !== OrderStatus.QUOTED
    ) {
      throw new BadRequestException(
        `Order cannot accept manual transfer while in status '${order.status}'.`
      );
    }

    if (
      order.payment?.provider === "BANK_TRANSFER" &&
      order.payment?.status === PaymentStatus.PENDING
    ) {
      throw new BadRequestException(
        "Your bank transfer details have already been submitted and are awaiting verification."
      );
    }

    const reference = `bt_${crypto.randomBytes(8).toString("hex")}`;
    const transferSubmission = {
      senderName,
      bankReference: bankReference || null,
      proofUrl: proofUrl || null,
      note: body.note?.trim() || null,
      submittedAt: new Date().toISOString(),
    };

    await this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          reference,
          currency: "NGN",
          amountKobo: order.totalKobo,
          feeKobo: 0,
          status: PaymentStatus.PENDING,
          provider: "BANK_TRANSFER",
          channel: "bank_transfer",
          payerEmail: order.buyerEmail,
          metadata: {
            orderId: order.id,
            orderNumber: order.number,
            transferSubmission,
          },
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentId: payment.id,
          history: {
            create: [
              {
                status: order.status,
                note: `Customer submitted manual bank transfer (Sender: ${senderName}${
                  bankReference ? `, Ref: ${bankReference}` : ""
                }${proofUrl ? ", Receipt attached" : ""}). Awaiting admin verification.`,
              },
            ],
          },
        },
      });
    });

    return {
      status: "PENDING_VERIFICATION",
      reference,
      message:
        "Thank you! Your bank transfer details have been submitted and are awaiting verification by our team.",
    };
  }
}
