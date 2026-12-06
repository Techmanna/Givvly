import { api } from "@/lib/api-client";
import type {
  CreateDirectOrderRequest,
  DisputeFormInput,
  DisputeRecord,
  Order,
  ReviewFormInput,
} from "./types";

function normalizeOrder(raw: any): Order {
  if (!raw) return raw;
  const items = (raw.items || []).map((item: any) => ({
    name: item.name || item.title || "Gift Item",
    qty: item.qty ?? 1,
    unitPriceKobo: Number(item.unitPriceKobo ?? 0),
  }));
  const timeline =
    Array.isArray(raw.timeline) && raw.timeline.length > 0
      ? raw.timeline
      : Array.isArray(raw.history) && raw.history.length > 0
      ? raw.history.map((h: any) => ({
          status: h.status,
          at:
            typeof h.createdAt === "string"
              ? h.createdAt
              : h.createdAt?.toISOString?.() ?? new Date().toISOString(),
        }))
      : [
          {
            status: raw.status || "CONFIRMED",
            at:
              typeof raw.createdAt === "string"
                ? raw.createdAt
                : raw.createdAt?.toISOString?.() ?? new Date().toISOString(),
          },
        ];

  const isVtu =
    Boolean(raw.vtuType) ||
    Boolean(raw.address?.vtuType) ||
    items.some((i: any) =>
      /\b(airtime|data)\b/i.test(String(i.name || ""))
    );
  const vtuPhones: string[] | undefined = isVtu
    ? Array.isArray(raw.vtuPhones) && raw.vtuPhones.length > 0
      ? raw.vtuPhones
      : Array.isArray(raw.address?.recipientPhones) &&
          raw.address.recipientPhones.length > 0
        ? raw.address.recipientPhones
        : raw.recipientPhone
          ? [raw.recipientPhone]
          : undefined
    : undefined;

  return {
    id: raw.id || raw.number,
    number: raw.number || raw.orderNumber || raw.id,
    items,
    subtotalKobo:
      typeof raw.subtotalKobo === "number" ? raw.subtotalKobo : undefined,
    deliveryFeeKobo:
      typeof raw.deliveryFeeKobo === "number" ? raw.deliveryFeeKobo : undefined,
    vatKobo: typeof raw.vatKobo === "number" ? raw.vatKobo : undefined,
    packagingFeeKobo:
      typeof raw.packagingFeeKobo === "number"
        ? raw.packagingFeeKobo
        : undefined,
    feeKobo: typeof raw.feeKobo === "number" ? raw.feeKobo : undefined,
    totalKobo: Number(raw.totalKobo ?? 0),
    status: raw.status || "CONFIRMED",
    timeline,
    recipientName: raw.recipientName || raw.recipientPhone || "Recipient",
    recipientPhone: raw.recipientPhone || vtuPhones?.[0] || undefined,
    giftNote: raw.giftNote || undefined,
    vtuType: raw.vtuType || raw.address?.vtuType || undefined,
    vtuProvider: raw.vtuProvider || raw.address?.vtuProvider || undefined,
    vtuPhones,
    buyerEmail: raw.buyerEmail || undefined,
    trackingToken: raw.trackingToken || raw.number || undefined,
    address: isVtu
      ? undefined
      : typeof raw.address === "string"
        ? raw.address
        : raw.address
          ? [raw.address.street, raw.address.area, raw.address.city, raw.address.state]
              .filter(Boolean)
              .join(", ")
          : raw.deliveryLocation || undefined,
    createdAt:
      typeof raw.createdAt === "string"
        ? raw.createdAt
        : raw.createdAt?.toISOString?.() ?? timeline[0]?.at,
  };
}

export async function fetchOrders(): Promise<Order[]> {
  const res = await api<any>("/orders");
  const list = Array.isArray(res) ? res : res?.orders || res?.items || [];
  return list.map(normalizeOrder);
}

export async function fetchOrderDetail(id: string): Promise<Order> {
  const res = await api<any>(`/orders/${encodeURIComponent(id)}`);
  return normalizeOrder(res?.order ?? res);
}

export type CreateOrderResult = {
  order: Order;
  payment?: {
    reference: string;
    accessCode: string;
    authorizationUrl: string;
    amountKobo: number;
    currency: string;
  };
  reference: string;
  accessCode: string;
  authorizationUrl: string;
  whatsappLink?: string;
};

export async function createDirectOrder(
  payload: CreateDirectOrderRequest & {
    callbackUrl?: string;
    paymentMethod?: "wallet" | "paystack" | "gateway";
  },
  idempotencyKey: string
): Promise<CreateOrderResult> {
  const callbackUrl =
    payload.callbackUrl ??
    (typeof window !== "undefined"
      ? `${window.location.origin}/orders`
      : undefined);
  const res = await api<any>("/orders", {
    method: "POST",
    body: {
      ...payload,
      ...(callbackUrl ? { callbackUrl } : {}),
    },
    idempotencyKey,
  });
  const rawOrder = res?.order ?? res;
  return {
    order: normalizeOrder(rawOrder),
    payment: res?.payment,
    reference: res?.reference || res?.payment?.reference || `ref_${Date.now()}`,
    accessCode: res?.accessCode || res?.payment?.accessCode || "",
    authorizationUrl:
      res?.authorizationUrl || res?.payment?.authorizationUrl || "",
    whatsappLink: res?.whatsappLink,
  };
}

export async function verifyOrderPayment(
  orderId: string
): Promise<{ order: Order; verified: boolean; status: string }> {
  const res = await api<any>(`/orders/${encodeURIComponent(orderId)}/verify`, {
    method: "POST",
  });
  return {
    order: normalizeOrder(res?.order ?? res),
    verified: Boolean(res?.verified),
    status: res?.status || "CONFIRMED",
  };
}

export async function payOrder(
  orderId: string,
  idempotencyKey: string
): Promise<{ order: Order; reference: string }> {
  const res = await api<any>(
    `/orders/${encodeURIComponent(orderId)}/pay`,
    {
      method: "POST",
      idempotencyKey,
    }
  );
  const rawOrder = res?.order ?? res;
  return {
    order: normalizeOrder(rawOrder),
    reference: res?.reference ?? `PAY_${Date.now()}`,
  };
}

export function submitOrderReview(orderId: string, payload: ReviewFormInput) {
  return api<{ ok: boolean; rating: number }>(
    `/orders/${encodeURIComponent(orderId)}/review`,
    {
      method: "POST",
      body: payload,
    }
  );
}

export function submitOrderDispute(
  orderId: string,
  payload: DisputeFormInput
) {
  return api<DisputeRecord>(
    `/orders/${encodeURIComponent(orderId)}/disputes`,
    {
      method: "POST",
      body: payload,
    }
  );
}

export async function fetchOrderTracking(token: string): Promise<Order> {
  const res = await api<any>(`/public/track/${encodeURIComponent(token)}`);
  return normalizeOrder(res?.order ?? res);
}

export async function createBespokeWishPackage(
  payload: import("./types").CreateBespokeWishPackageInput
): Promise<{
  id: string;
  number: string;
  trackingToken: string;
  status: string;
  recipientName: string;
  itemsCount: number;
  createdAt: string;
}> {
  const res = await api<any>("/orders/custom-quote", {
    method: "POST",
    body: payload,
  });
  return res?.data ?? res;
}

export async function fetchBespokeWishDetail(
  token: string
): Promise<import("./types").BespokeWishPackageDetail> {
  const res = await api<any>(`/orders/quote/${encodeURIComponent(token)}`);
  return res?.data ?? res;
}

export async function payBespokeWishQuote(
  token: string,
  callbackUrl?: string
): Promise<{
  authorizationUrl: string;
  reference: string;
  amountKobo: number;
}> {
  const resolvedCallbackUrl =
    callbackUrl ??
    (typeof window !== "undefined"
      ? `${window.location.origin}/orders/quote/${encodeURIComponent(token)}`
      : undefined);
  const res = await api<any>(`/orders/quote/${encodeURIComponent(token)}/pay`, {
    method: "POST",
    body: resolvedCallbackUrl ? { callbackUrl: resolvedCallbackUrl } : undefined,
  });
  return res?.data ?? res;
}

export type PublicOrderPaymentDetails = {
  order: {
    id: string;
    number: string;
    trackingToken: string;
    status: string;
    buyerEmail: string;
    customerName?: string | null;
    recipientName: string;
    recipientPhone?: string | null;
    address?: {
      street?: string;
      area?: string;
      city?: string;
      state?: string;
    } | null;
    giftNote?: string | null;
    subtotalKobo: number;
    deliveryFeeKobo: number;
    vatKobo: number;
    discountKobo: number;
    totalKobo: number;
    shippingZoneName?: string | null;
    createdAt: string;
    items: Array<{
      id: string;
      title: string;
      qty: number;
      unitPriceKobo: number;
    }>;
  };
  payment: {
    id: string;
    reference: string;
    status: string;
    provider?: string | null;
    channel?: string | null;
    paidAt?: string | null;
    metadata?: Record<string, unknown> | null;
  } | null;
  officialBankAccount: {
    bankName: string;
    accountNumber: string;
    accountName: string;
  };
};

export async function fetchPublicOrderPayment(
  token: string
): Promise<PublicOrderPaymentDetails> {
  const signal =
    typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
      ? AbortSignal.timeout(10_000)
      : undefined;
  const res = await api<any>(`/orders/pay/${encodeURIComponent(token)}`, {
    signal,
  });
  return res?.data ?? res;
}

export async function initializePublicOrderGatewayPayment(
  token: string,
  callbackUrl?: string
): Promise<{
  orderId: string;
  orderNumber: string;
  totalKobo: number;
  authorizationUrl: string;
  reference: string;
}> {
  const resolvedCallbackUrl =
    callbackUrl ??
    (typeof window !== "undefined"
      ? `${window.location.origin}/pay/${encodeURIComponent(token)}`
      : undefined);
  const res = await api<any>(`/orders/pay/${encodeURIComponent(token)}/gateway`, {
    method: "POST",
    body: resolvedCallbackUrl ? { callbackUrl: resolvedCallbackUrl } : undefined,
  });
  return res?.data ?? res;
}

export async function submitManualBankTransfer(
  token: string,
  payload: {
    senderName: string;
    bankReference?: string;
    proofUrl?: string;
    note?: string;
  }
): Promise<{
  status: string;
  reference: string;
  message: string;
}> {
  const res = await api<any>(`/orders/pay/${encodeURIComponent(token)}/bank-transfer`, {
    method: "POST",
    body: payload,
  });
  return res?.data ?? res;
}


export type TaxSettings = {
  vatEnabled: boolean;
  vatRatePercent: number;
};

export async function fetchPublicTaxSettings(): Promise<TaxSettings> {
  try {
    const res = await api<any>("/orders/tax-settings");
    const data = res?.data ?? res;
    return {
      vatEnabled: typeof data?.vatEnabled === "boolean" ? data.vatEnabled : false,
      vatRatePercent:
        typeof data?.vatRatePercent === "number" ? data.vatRatePercent : 7.5,
    };
  } catch {
    return { vatEnabled: false, vatRatePercent: 7.5 };
  }
}
