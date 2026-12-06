"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Receipt, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Money } from "@/components/shared/Money";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { CopyButton } from "@/components/shared/CopyButton";
import { TransactionReceiptModal } from "@/components/shared/TransactionReceiptModal";
import { useOrderDetail, useOrderTracking } from "../hooks/useOrders";
import { OrderTimeline } from "./OrderTimeline";
import { RatingStars } from "./RatingStars";
import { DisputeForm } from "./DisputeForm";

export type OrderDetailViewProps = {
  orderId?: string;
  trackingToken?: string;
  publicView?: boolean;
};

export function OrderDetailView({
  orderId = "",
  trackingToken = "",
  publicView = false,
}: OrderDetailViewProps) {
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const detailQuery = useOrderDetail(publicView ? "" : orderId);
  const trackingQuery = useOrderTracking(publicView ? trackingToken : "");

  const order = publicView ? trackingQuery.data : detailQuery.data;
  const isLoading = publicView
    ? trackingQuery.isLoading
    : detailQuery.isLoading;

  if (isLoading) {
    return (
      <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface-subtle" />
    );
  }

  if (!order) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p className="font-display text-lg font-medium text-ink">
            Order not found
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            Check the order number or tracking link and try again.
          </p>
        </CardContent>
      </Card>
    );
  }

  const trackingUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/track/${order.number}`
      : `/track/${order.number}`;

  return (
    <div className="space-y-6">
      {!publicView && (
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
          <Link href="/orders">
            <ArrowLeft className="h-4 w-4" />
            Back to orders
          </Link>
        </Button>
      )}

      <Card>
        <CardHeader className="flex flex-col justify-between gap-3 border-b border-border sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs text-ink-muted">
                {order.number}
              </span>
              <StatusBadge status={order.status} />
            </div>
            <CardTitle className="mt-1 font-display text-2xl">
              Gift for {order.recipientName}
            </CardTitle>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={() => setShowReceiptModal(true)}
            >
              <Receipt className="h-4 w-4" />
              Receipt / Download & Share
            </Button>
            <CopyButton
              value={trackingUrl}
              label="Copy tracking link"
            />
          </div>
        </CardHeader>

        <CardContent className="grid gap-8 p-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div>
              <h3 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-ink">
                <Truck className="h-4 w-4 text-primary" />
                Delivery Progress
              </h3>
              <OrderTimeline
                currentStatus={order.status}
                timeline={order.timeline}
              />
              {order.status === "CONFIRMED" &&
              (order.vtuPhones?.length ||
                order.timeline?.some((t) =>
                  (t as { note?: string }).note?.includes("[VTU FULFILLMENT FAILED]")
                )) ? (
                <div
                  role="status"
                  className="mt-4 rounded-xl border border-amber-300/70 bg-amber-50/80 p-3.5 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200"
                >
                  <p className="font-semibold">
                    Instant top-up delivery is taking longer than expected
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Your payment is confirmed. Our team has been alerted to
                    complete your airtime/data delivery or issue a refund
                    shortly.
                  </p>
                </div>
              ) : null}
            </div>

            <div className="border-t border-border pt-4">
              <h3 className="mb-2 font-display text-base font-semibold text-ink">
                Items in Order
              </h3>
              {order.vtuPhones && order.vtuPhones.length > 0 ? (
                <p className="mb-3 text-xs text-ink-muted">
                  Number Sent To:{" "}
                  <span className="font-mono font-semibold text-ink">
                    {order.vtuPhones.join(", ")}
                  </span>
                </p>
              ) : null}
              {order.giftNote ? (
                <div className="mb-3 rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs">
                  <p className="font-semibold text-ink-muted">
                    Personal Gift Message
                  </p>
                  <p className="mt-1 italic text-ink">
                    &ldquo;{order.giftNote}&rdquo;
                  </p>
                </div>
              ) : null}
              <ul className="space-y-2 text-sm">
                {order.items.map((item, idx) => (
                  <li
                    key={`${item.name}-${idx}`}
                    className="flex items-center justify-between gap-3 text-ink"
                  >
                    <span>
                      {item.qty}× {item.name}
                    </span>
                    <Money
                      amountKobo={item.unitPriceKobo * item.qty}
                      className="font-medium"
                    />
                  </li>
                ))}
                {typeof order.packagingFeeKobo === "number" &&
                order.packagingFeeKobo > 0 ? (
                  <li className="flex items-center justify-between text-ink-muted">
                    <span>Gift wrapping</span>
                    <Money amountKobo={order.packagingFeeKobo} />
                  </li>
                ) : null}
                {typeof order.deliveryFeeKobo === "number" &&
                order.deliveryFeeKobo > 0 ? (
                  <li className="flex items-center justify-between text-ink-muted">
                    <span>Delivery &amp; shipping</span>
                    <Money amountKobo={order.deliveryFeeKobo} />
                  </li>
                ) : null}
                {typeof order.vatKobo === "number" && order.vatKobo > 0 ? (
                  <li className="flex items-center justify-between text-ink-muted">
                    <span>VAT (7.5%)</span>
                    <Money amountKobo={order.vatKobo} />
                  </li>
                ) : null}
                <li className="flex items-center justify-between text-ink-muted">
                  <span>
                    {typeof order.feeKobo === "number" && order.feeKobo > 0
                      ? "Recipient SMS & platform fee"
                      : "Platform fee"}
                  </span>
                  <Money amountKobo={order.feeKobo ?? 0} />
                </li>
                <li className="flex items-center justify-between border-t border-border pt-2 font-semibold text-ink">
                  <span>Total paid</span>
                  <Money amountKobo={order.totalKobo} />
                </li>
              </ul>
            </div>
          </div>

          {!publicView && (
            <div className="space-y-6 rounded-2xl border border-border bg-surface-subtle p-4">
              {order.status === "DELIVERED" && (
                <div>
                  <h4 className="mb-2 font-display text-sm font-semibold text-ink">
                    Leave a Review
                  </h4>
                  <RatingStars orderId={order.id} />
                </div>
              )}

              <div className="border-t border-border pt-4 first:border-t-0 first:pt-0">
                <h4 className="mb-2 font-display text-sm font-semibold text-ink">
                  Need Help with This Delivery?
                </h4>
                <DisputeForm orderId={order.id} />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {showReceiptModal ? (
        <TransactionReceiptModal
          order={order}
          onClose={() => setShowReceiptModal(false)}
        />
      ) : null}
    </div>
  );
}

