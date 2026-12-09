"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { trackEvent } from "@/lib/analytics";
import { PaymentGatewayModal } from "./PaymentGatewayModal";
import { BuyerEmailCard } from "./checkout/BuyerEmailCard";
import { CheckoutOrderSummary } from "./checkout/CheckoutOrderSummary";
import { PersonalTouchCard } from "./checkout/PersonalTouchCard";
import { RecipientDeliveryCard } from "./checkout/RecipientDeliveryCard";
import { VtuCheckoutCard } from "./checkout/VtuCheckoutCard";
import { useCheckoutForm } from "./checkout/useCheckoutForm";

export type CheckoutFormProps = {
  productSlug: string;
};

export function CheckoutForm({ productSlug }: CheckoutFormProps) {
  const s = useCheckoutForm(productSlug);

  if (s.isLoading && !s.isVtuProduct) {
    return (
      <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface-subtle" />
    );
  }

  if (!s.effectiveProduct) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-ink-muted">
          Product not found for checkout.
        </CardContent>
      </Card>
    );
  }

  return (
    <form
      onSubmit={s.onSubmit}
      className="grid gap-8 lg:grid-cols-[1fr_380px]"
      noValidate
    >
      <div className="space-y-6">
        {s.isVtuProduct && (
          <VtuCheckoutCard
            form={s.form}
            vtuType={s.vtuType}
            onVtuTypeChange={(type) => {
              s.setVtuType(type);
              if (
                (type === "airtime" &&
                  (productSlug === "data" ||
                    productSlug.includes("billspot-vtu"))) ||
                (type === "data" &&
                  (productSlug === "airtime" ||
                    productSlug.includes("billspot-vtu")))
              ) {
                s.router.replace(`/checkout/${type}`, { scroll: false });
              }
            }}
            watchedPhone={s.watchedPhone}
            detectedNetwork={s.detectedNetwork}
            manualNetworkOverride={s.manualNetworkOverride}
            selectedProvider={s.selectedProvider}
            onSelectProvider={(slug) => {
              s.setSelectedProvider(slug);
              s.setManualNetworkOverride(
                Boolean(
                  s.detectedNetwork && s.detectedNetwork !== slug.toLowerCase()
                )
              );
            }}
            providers={s.providers}
            recentPhoneHistory={s.recentPhoneHistory}
            multiPhoneMode={s.multiPhoneMode}
            setMultiPhoneMode={s.setMultiPhoneMode}
            extraPhonesInput={s.extraPhonesInput}
            setExtraPhonesInput={s.setExtraPhonesInput}
            recipientsCount={s.recipientsCount}
            mismatchedNetworkPhones={s.mismatchedNetworkPhones}
            airtimeAmountNaira={s.airtimeAmountNaira}
            setAirtimeAmountNaira={s.setAirtimeAmountNaira}
            filteredPlans={s.filteredPlans}
            groupedPlans={s.groupedPlans}
            selectedPlan={s.selectedPlan}
            setSelectedPlanId={s.setSelectedPlanId}
            planSearch={s.planSearch}
            setPlanSearch={s.setPlanSearch}
            planDurationFilter={s.planDurationFilter}
            setPlanDurationFilter={s.setPlanDurationFilter}
            plansLoading={s.plansLoading}
          />
        )}

        <BuyerEmailCard
          form={s.form}
          userEmail={s.user?.email}
          isVtuProduct={s.isVtuProduct}
          showEmailEditor={s.showEmailEditor}
          setShowEmailEditor={s.setShowEmailEditor}
        />

        {!s.isVtuProduct && (
          <RecipientDeliveryCard
            form={s.form}
            selectedAddressId={s.selectedAddressId}
            onSelectAddress={s.handleSelectSavedAddress}
            onClearSelection={s.handleClearSelectedAddress}
            pastOrders={s.pastOrders}
            watchedPhone={s.watchedPhone}
            recentPhoneHistory={s.recentPhoneHistory}
            saveAddressEnabled={s.saveAddressEnabled}
            onToggleSaveAddress={s.setSaveAddressEnabled}
            addressLabel={s.addressLabel}
            onLabelChange={s.setAddressLabel}
            onSaveNow={s.handleSaveCurrentAddress}
            canSaveNow={s.canSaveNow}
          />
        )}

        <PersonalTouchCard
          form={s.form}
          isVtuProduct={s.isVtuProduct}
          effectiveProduct={s.effectiveProduct}
          showPersonalTouch={s.showPersonalTouch}
          setShowPersonalTouch={s.setShowPersonalTouch}
          watchedGiftNote={s.watchedGiftNote}
          watchedRecipient={s.watchedRecipient}
          personalizationText={s.personalizationText}
          setPersonalizationText={s.setPersonalizationText}
          shippingZones={s.shippingZones}
          selectedShippingZone={s.selectedShippingZone}
          setSelectedShippingZoneId={s.setSelectedShippingZoneId}
          onWrappingToggled={(nextVal) => {
            s.form.setValue("wrapping", nextVal);
            trackEvent("checkout_wrapping_toggled", {
              productSlug,
              wrapping: nextVal,
            });
          }}
        />
      </div>

      <CheckoutOrderSummary
        isVtuProduct={s.isVtuProduct}
        vtuType={s.vtuType}
        selectedProvider={s.selectedProvider}
        selectedPlan={s.selectedPlan}
        airtimeAmountNaira={s.airtimeAmountNaira}
        effectiveProduct={s.effectiveProduct}
        unitPriceKobo={s.unitPriceKobo}
        recipientsCount={s.recipientsCount}
        discountPreview={s.discountPreview}
        vatCalc={s.vatCalc}
        vatRatePercent={s.vatRatePercent}
        selectedShippingZone={s.selectedShippingZone}
        shippingFeeKobo={s.shippingFeeKobo}
        wrapping={s.wrapping}
        sendRecipientSms={s.sendRecipientSms}
        setSendRecipientSms={s.setSendRecipientSms}
        watchedGiftNote={s.watchedGiftNote}
        smsFeeKobo={s.smsFeeKobo}
        totalKobo={s.totalKobo}
        walletSummary={s.walletSummary}
        paymentMethod={s.paymentMethod}
        setPaymentMethod={s.setPaymentMethod}
        walletPin={s.walletPin}
        setWalletPin={s.setWalletPin}
        isSubmitting={s.isSubmitting}
        whatsAppLink={s.whatsAppLink}
      />

      <PaymentGatewayModal
        isOpen={s.isPaymentModalOpen}
        onClose={() => s.setIsPaymentModalOpen(false)}
        order={s.createdOrder}
        paymentDetails={s.paymentDetails}
        onPaymentSuccess={s.handlePaymentSuccess}
      />
    </form>
  );
}
