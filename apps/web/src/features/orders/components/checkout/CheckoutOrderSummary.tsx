"use client";

import * as React from "react";
import { Gift, Phone, ShieldCheck, Truck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Money } from "@/components/shared/Money";
import { WhatsAppOrderSection } from "@/components/shared/WhatsAppOrderSection";
import { formatNaira, SMS_FEE_PER_RECIPIENT_KOBO } from "@/lib/format";
import { getDefaultGatewayDisplayName } from "@/features/gifts/monnify";
import type { BillSpotDataPlan, BillSpotVtuType, CatalogProduct } from "@/features/catalog";
import type { ShippingZone } from "@givvly/contracts";
import type { useWalletSummary } from "@/features/wallet";
import { WRAPPING_FEE_KOBO } from "./checkout-types";
import { PaymentMethodSelector } from "./PaymentMethodSelector";

type WalletSummaryData = ReturnType<typeof useWalletSummary>["data"];

interface CheckoutOrderSummaryProps {
  isVtuProduct: boolean;
  vtuType: BillSpotVtuType;
  selectedProvider: string;
  selectedPlan: BillSpotDataPlan | undefined;
  airtimeAmountNaira: number;
  effectiveProduct: CatalogProduct;
  unitPriceKobo: number;
  recipientsCount: number;
  discountPreview: {
    discountKobo: number;
    discountLabel: string | null;
  };
  vatCalc: {
    giftVatKobo: number;
    totalVatKobo: number;
  };
  vatRatePercent: number;
  selectedShippingZone: ShippingZone | undefined;
  shippingFeeKobo: number;
  wrapping: boolean;
  sendRecipientSms: boolean;
  setSendRecipientSms: (val: boolean) => void;
  watchedGiftNote: string | undefined;
  smsFeeKobo: number;
  totalKobo: number;
  walletSummary: WalletSummaryData;
  paymentMethod: "gateway" | "wallet";
  setPaymentMethod: (method: "gateway" | "wallet") => void;
  walletPin: string;
  setWalletPin: (pin: string) => void;
  isSubmitting: boolean;
  whatsAppLink: string;
}

export function CheckoutOrderSummary({
  isVtuProduct,
  vtuType,
  selectedProvider,
  selectedPlan,
  airtimeAmountNaira,
  effectiveProduct,
  unitPriceKobo,
  recipientsCount,
  discountPreview,
  vatCalc,
  vatRatePercent,
  selectedShippingZone,
  shippingFeeKobo,
  wrapping,
  sendRecipientSms,
  setSendRecipientSms,
  watchedGiftNote,
  smsFeeKobo,
  totalKobo,
  walletSummary,
  paymentMethod,
  setPaymentMethod,
  walletPin,
  setWalletPin,
  isSubmitting,
  whatsAppLink,
}: CheckoutOrderSummaryProps) {
  return (
    <div className="space-y-4">
      <Card className="sticky top-24">
        <CardHeader>
          <CardTitle className="font-display text-xl">Order Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="font-medium text-ink">
                {isVtuProduct
                  ? vtuType === "data" && selectedPlan
                    ? `${selectedProvider.toUpperCase()} — ${selectedPlan.name}`
                    : `${selectedProvider.toUpperCase()} — ₦${airtimeAmountNaira.toLocaleString()} Airtime`
                  : effectiveProduct.name}
              </p>
              {isVtuProduct && (
                <p className="text-xs text-ink-muted">
                  {` Instant VTU${selectedPlan && vtuType === "data" ? ` • ${selectedPlan.bill_item_identifier}` : ""}`}
                </p>
              )}
            </div>
            <Money amountKobo={unitPriceKobo} className="font-medium text-ink" />
          </div>

          <div className="space-y-2 text-sm">
            {isVtuProduct && recipientsCount > 1 && (
              <div className="flex items-center justify-between text-ink-muted">
                <span>Recipients count</span>
                <span className="font-medium text-ink">
                  × {recipientsCount} numbers
                </span>
              </div>
            )}
            {!isVtuProduct && discountPreview.discountKobo > 0 && (
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-medium">
                <span>Discount ({discountPreview.discountLabel ?? "Promo"})</span>
                <span>
                  -<Money amountKobo={discountPreview.discountKobo} />
                </span>
              </div>
            )}
            {!isVtuProduct && vatCalc.giftVatKobo > 0 && (
              <div className="flex items-center justify-between text-ink-muted">
                <span>VAT ({vatRatePercent}% on gift)</span>
                <Money amountKobo={vatCalc.giftVatKobo} />
              </div>
            )}
            <div className="flex items-center justify-between text-ink-muted">
              <span>
                {isVtuProduct
                  ? "Delivery"
                  : `Shipping (${selectedShippingZone?.name ?? "Standard"} — incl. VAT)`}
              </span>
              {isVtuProduct ? (
                <span className="text-success">Instant VTU (Free)</span>
              ) : (
                <Money amountKobo={shippingFeeKobo} />
              )}
            </div>
            {!isVtuProduct && wrapping && (
              <div className="flex items-center justify-between text-ink-muted">
                <span>Luxury gift wrapping</span>
                <Money amountKobo={WRAPPING_FEE_KOBO} />
              </div>
            )}
            {sendRecipientSms && (
              <div className="flex items-center justify-between text-ink-muted">
                <span>
                  Recipient SMS Alert
                  {isVtuProduct && recipientsCount > 1
                    ? ` (×${recipientsCount})`
                    : ""}
                </span>
                <Money amountKobo={smsFeeKobo} />
              </div>
            )}
            {(!isVtuProduct || Boolean(watchedGiftNote?.trim())) && (
              <div className="rounded-xl border border-border/80 bg-muted/30 p-3">
                <div className="flex items-start gap-2.5 text-xs">
                  <Checkbox
                    id="checkout-send-recipient-sms"
                    checked={sendRecipientSms}
                    onCheckedChange={(checked) =>
                      setSendRecipientSms(checked === true)
                    }
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor="checkout-send-recipient-sms"
                    className="cursor-pointer space-y-0.5 font-normal leading-normal"
                  >
                    <span className="block font-semibold text-ink">
                      Send personalized SMS to recipient (
                      {formatNaira(SMS_FEE_PER_RECIPIENT_KOBO)}
                      {isVtuProduct ? "/number" : ""})
                    </span>
                    <span className="block text-[11px] text-ink-muted">
                      Notifies the recipient by SMS with your name, gift note,
                      and gift card link.
                    </span>
                  </Label>
                </div>
              </div>
            )}
            <div className="border-t border-border pt-3 space-y-0.5">
              <div className="flex items-center justify-between text-base font-semibold text-ink">
                <span>Total</span>
                <Money amountKobo={totalKobo} />
              </div>
              {!isVtuProduct && vatCalc.totalVatKobo > 0 && (
                <p className="text-right text-[11px] text-ink-muted">
                  includes <Money amountKobo={vatCalc.totalVatKobo} className="font-medium" /> VAT
                </p>
              )}
            </div>
          </div>

          {walletSummary && (
            <PaymentMethodSelector
              walletSummary={walletSummary}
              totalKobo={totalKobo}
              paymentMethod={paymentMethod}
              setPaymentMethod={setPaymentMethod}
              walletPin={walletPin}
              setWalletPin={setWalletPin}
            />
          )}

          <Button
            type="submit"
            className="w-full gap-2 rounded-xl"
            size="lg"
            disabled={isSubmitting}
          >
            {paymentMethod === "wallet" ? (
              <Wallet className="h-4 w-4" />
            ) : isVtuProduct ? (
              <Phone className="h-4 w-4" />
            ) : (
              <Gift className="h-4 w-4" />
            )}
            {isSubmitting
              ? "Processing payment..."
              : paymentMethod === "wallet"
                ? "Pay Instantly with Wallet"
                : isVtuProduct
                  ? "Pay & Top-Up Now"
                  : "Pay & Send Gift"}
          </Button>

          {whatsAppLink && (
            <WhatsAppOrderSection
              href={whatsAppLink}
              buttonLabel="Chat on WhatsApp to order"
              showTrustBadges={true}
            />
          )}

          <div className="space-y-1.5 pt-2 text-xs text-ink-muted">
            <p className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-success" />
              Secured by {getDefaultGatewayDisplayName()}
            </p>
            <p className="flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-primary" />
              {isVtuProduct
                ? "Direct top-up to MTN, Airtel, Glo & T2mobile"
                : "Express delivery across Nigeria"}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
