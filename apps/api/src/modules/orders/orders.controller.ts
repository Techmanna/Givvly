import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
  UsePipes,
} from "@nestjs/common";
import { Response } from "express";
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiCreatedResponse,
  ApiParam,
  ApiBearerAuth,
  ApiCookieAuth,
} from "@nestjs/swagger";
import { OrdersService } from "./orders.service";
import {
  CreateOrderDto,
  createOrderSchema,
  OrderResponseDto,
  OrderPaymentInitResponseDto,
  PublicOrderTrackingResponseDto,
} from "./dto/create-order.dto";
import {
  ReviewOrderDto,
  reviewOrderSchema,
  DisputeOrderDto,
  disputeOrderSchema,
  ReviewResponseDto,
  DisputeResponseDto,
} from "./dto/order-feedback.dto";
import {
  createBespokeWishPackageSchema,
  CreateBespokeWishPackageInput,
} from "./dto/bespoke-wish.dto";
import { Public, CurrentUser } from "../../common/decorators/auth.decorator";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { OrderStatus } from "@prisma/client";

@ApiTags("Orders & Fulfillment")
@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Public()
  @UseGuards(JwtAuthGuard)
  @Post("orders")
  @ApiOperation({ summary: "Direct checkout / Create gift box order" })
  @ApiCreatedResponse({
    description: "Order created and checkout payment initialized with gateway.",
    type: OrderPaymentInitResponseDto,
  })
  @UsePipes(new ZodValidationPipe(createOrderSchema))
  async createOrder(
    @Body() dto: CreateOrderDto,
    @CurrentUser() user?: { id: string; email: string; name?: string }
  ): Promise<OrderPaymentInitResponseDto> {
    return this.ordersService.createOrder(dto, user) as any;
  }

  @Public()
  @UseGuards(JwtAuthGuard)
  @Post("orders/custom-quote")
  @ApiOperation({ summary: "Submit a bespoke wish package for admin quotation (no event required)" })
  @ApiCreatedResponse({ description: "Bespoke wish package registered and queued for quotation." })
  @UsePipes(new ZodValidationPipe(createBespokeWishPackageSchema))
  async createBespokeWishPackage(
    @Body() dto: CreateBespokeWishPackageInput,
    @CurrentUser() user?: { id: string; email: string; name?: string }
  ) {
    return this.ordersService.createBespokeWishPackage(dto, user);
  }

  @Public()
  @Get("orders/quote/:token")
  @ApiOperation({ summary: "Get bespoke wish package details & quote status by token" })
  @ApiParam({ name: "token", description: "Tracking token or order ID" })
  @ApiOkResponse({ description: "Bespoke wish package details and quote breakdown." })
  async getBespokeWishDetail(@Param("token") token: string) {
    return this.ordersService.getBespokeWishDetailByToken(token);
  }

  @Public()
  @Post("orders/quote/:token/pay")
  @ApiOperation({ summary: "Accept official quote and initialize Paystack payment" })
  @ApiParam({ name: "token", description: "Tracking token or order ID" })
  @ApiOkResponse({ description: "Paystack authorization URL and payment reference." })
  async payBespokeQuote(
    @Param("token") token: string,
    @CurrentUser() user?: { id?: string; email?: string },
    @Body() body?: { callbackUrl?: string }
  ) {
    return this.ordersService.initializeQuotePayment(token, user, body?.callbackUrl);
  }

  @Public()
  @Get("orders/tax-settings")
  @ApiOperation({ summary: "Get public VAT configuration for storefront checkout" })
  async getPublicTaxSettings() {
    return this.ordersService.getPublicTaxSettings();
  }

  @Public()
  @Get("orders/pay/:token")
  @ApiOperation({ summary: "Get public order summary & payment options by tracking token" })
  @ApiParam({ name: "token", description: "Order tracking token or ID" })
  async getPublicPaymentDetails(@Param("token") token: string) {
    return this.ordersService.getPublicPaymentDetails(token);
  }

  @Public()
  @Post("orders/pay/:token/gateway")
  @ApiOperation({ summary: "Initialize gateway payment for a shareable order payment link" })
  @ApiParam({ name: "token", description: "Order tracking token or ID" })
  async initializePublicOrderGatewayPayment(
    @Param("token") token: string,
    @Body() body?: { callbackUrl?: string }
  ) {
    return this.ordersService.initializePublicOrderGatewayPayment(token, body?.callbackUrl);
  }

  @Public()
  @Post("orders/pay/:token/bank-transfer")
  @ApiOperation({ summary: "Submit manual bank transfer details for admin verification" })
  @ApiParam({ name: "token", description: "Order tracking token or ID" })
  async submitManualBankTransfer(
    @Param("token") token: string,
    @Body()
    body: {
      senderName: string;
      bankReference?: string;
      proofUrl?: string;
      note?: string;
    }
  ) {
    return this.ordersService.submitManualBankTransfer(token, body);
  }

  @Public()
  @Post("orders/:id/pay")
  @ApiOperation({ summary: "Re-initialize payment for a PENDING_PAYMENT order" })
  @ApiParam({ name: "id", description: "Order UUID" })
  @ApiOkResponse({ description: "Fresh payment authorization details." })
  async repayOrder(
    @Param("id") orderId: string,
    @CurrentUser() user?: { id: string; email: string },
    @Body() body?: { callbackUrl?: string }
  ) {
    return this.ordersService.repayOrder(orderId, user, body?.callbackUrl);
  }

  @Public()
  @Post("orders/:id/verify")
  @ApiOperation({ summary: "Verify and confirm payment for an order" })
  @ApiParam({ name: "id", description: "Order UUID" })
  @ApiOkResponse({ description: "Verified order status." })
  async verifyOrderPayment(@Param("id") orderId: string) {
    return this.ordersService.verifyOrderPayment(orderId);
  }

  @Get("orders")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiCookieAuth("givvly_at")
  @ApiOperation({ summary: "List orders placed by currently authenticated buyer" })
  @ApiOkResponse({
    description: "List of buyer orders.",
    type: [OrderResponseDto],
  })
  async getBuyerOrders(
    @CurrentUser() user: { id: string },
    @Query("status") status?: OrderStatus
  ): Promise<OrderResponseDto[]> {
    return this.ordersService.getBuyerOrders(user.id, status) as any;
  }

  @Get("orders/:id")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiCookieAuth("givvly_at")
  @ApiOperation({ summary: "Get order details by ID" })
  @ApiParam({ name: "id", description: "Order UUID" })
  @ApiOkResponse({
    description: "Detailed order information.",
    type: OrderResponseDto,
  })
  async getOrderById(
    @Param("id") orderId: string,
    @CurrentUser() user: { id: string; role: string }
  ): Promise<OrderResponseDto> {
    return this.ordersService.getOrderById(orderId, user) as any;
  }

  @Post("orders/:id/cancel")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiCookieAuth("givvly_at")
  @ApiOperation({ summary: "Cancel order before packaging begins" })
  @ApiParam({ name: "id", description: "Order UUID" })
  @ApiOkResponse({
    description: "Order cancelled and inventory restored.",
    type: OrderResponseDto,
  })
  async cancelOrder(
    @Param("id") orderId: string,
    @CurrentUser() user: { id: string; role: string },
    @Body("reason") reason?: string
  ): Promise<OrderResponseDto> {
    return this.ordersService.cancelOrder(orderId, user, reason) as any;
  }

  @Post("orders/:id/review")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiCookieAuth("givvly_at")
  @ApiOperation({ summary: "Submit customer review for a DELIVERED order" })
  @ApiParam({ name: "id", description: "Order UUID" })
  @ApiCreatedResponse({
    description: "Review recorded and product ratings recalculated.",
    type: ReviewResponseDto,
  })
  @UsePipes(new ZodValidationPipe(reviewOrderSchema))
  async createReview(
    @Param("id") orderId: string,
    @CurrentUser() user: { id: string },
    @Body() dto: ReviewOrderDto
  ): Promise<ReviewResponseDto> {
    return this.ordersService.createReview(orderId, user.id, dto) as any;
  }

  @Post("orders/:id/disputes")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiCookieAuth("givvly_at")
  @ApiOperation({ summary: "Open dispute on a shipped or delivered order (within 14 days)" })
  @ApiParam({ name: "id", description: "Order UUID" })
  @ApiCreatedResponse({
    description: "Dispute opened and order status updated to DISPUTED.",
    type: DisputeResponseDto,
  })
  @UsePipes(new ZodValidationPipe(disputeOrderSchema))
  async createDispute(
    @Param("id") orderId: string,
    @CurrentUser() user: { id: string },
    @Body() dto: DisputeOrderDto
  ): Promise<DisputeResponseDto> {
    return this.ordersService.createDispute(orderId, user.id, dto) as any;
  }

  @Public()
  @Get("public/track/:token")
  @ApiOperation({ summary: "Public order tracking timeline by unguessable tracking token" })
  @ApiParam({ name: "token", description: "Unguessable tracking token" })
  @ApiOkResponse({
    description: "Sanitized tracking history and live fulfillment status.",
    type: PublicOrderTrackingResponseDto,
  })
  async trackOrderPublic(
    @Param("token") token: string
  ): Promise<PublicOrderTrackingResponseDto> {
    return this.ordersService.trackOrderByToken(token) as any;
  }

  @Public()
  @Get("orders/track/:token")
  @ApiOperation({ summary: "Public order tracking timeline alias" })
  @ApiParam({ name: "token", description: "Unguessable tracking token" })
  @ApiOkResponse({
    description: "Sanitized tracking history and live fulfillment status.",
    type: PublicOrderTrackingResponseDto,
  })
  async trackOrderByTokenAlias(
    @Param("token") token: string
  ): Promise<PublicOrderTrackingResponseDto> {
    return this.ordersService.trackOrderByToken(token) as any;
  }

  @Get("orders/:id/invoice")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiCookieAuth("givvly_at")
  @ApiOperation({ summary: "Render official Givvly HTML invoice for an order" })
  async getOrderInvoice(
    @Param("id") orderId: string,
    @CurrentUser() user: { id: string; role?: string },
    @Res() res: Response
  ) {
    const html = await this.ordersService.getOrderInvoiceHtml(orderId, user);
    res.type("text/html; charset=utf-8").send(html);
  }

  @Public()
  @Get("public/track/:token/invoice")
  @ApiOperation({ summary: "Render official Givvly HTML invoice by tracking token" })
  async getPublicOrderInvoice(
    @Param("token") token: string,
    @Res() res: Response
  ) {
    const html = await this.ordersService.getPublicOrderInvoiceHtml(token);
    res.type("text/html; charset=utf-8").send(html);
  }
}
