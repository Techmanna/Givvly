"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { SMS_FEE_PER_RECIPIENT_KOBO } from "@/lib/format";
import { openGatewayCheckout } from "@/features/gifts/monnify";
import { useActiveDiscounts, useCatalogProduct, useShippingZones } from "@/features/catalog";
import { usePayOrderWithWalletMutation, useWalletSummary } from "@/features/wallet";
import { useAuthStore } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import { useSavedAddressStore } from "@/stores/saved-address-store";
import { trackEvent } from "@/lib/analytics";
import { createSingleProductWhatsAppLink } from "@/lib/whatsapp";
import { calculateOrderVatAndTotal, type ShippingZone } from "@givvly/contracts";
import { useCreateDirectOrder, useOrdersList, useTaxSettings } from "../../hooks/useOrders";
import { verifyOrderPayment } from "../../api";
import { directCheckoutSchema } from "../../schemas";
import { previewOrderDiscount } from "../../discount.util";
import type { DirectCheckoutInput, Order, SavedAddress } from "../../types";
import { WRAPPING_FEE_KOBO, type DirectCheckoutFormValues, type RecentPhoneEntry } from "./checkout-types";
import { buildRecentPhoneHistory, buildVtuFallbackProduct, loadSavedRecipientPhones, persistRecipientPhones } from "./checkout-helpers";
import { useVtuCheckoutState } from "./useVtuCheckoutState";

export function useCheckoutForm(productSlug: string) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [personalizationText, setPersonalizationText] = React.useState(
    () => searchParams.get("personalization") ?? ""
  );
  const { data: product, isLoading } = useCatalogProduct(productSlug);
  const cartStore = useCartStore();
  const { user } = useAuthStore();
  const createOrderMutation = useCreateDirectOrder();
  const { data: pastOrders = [] } = useOrdersList();
  const { data: walletSummary } = useWalletSummary(1, 5, true);
  const { data: shippingZones = [] } = useShippingZones();
  const { data: activeDiscounts = [] } = useActiveDiscounts();
  const { data: taxSettings } = useTaxSettings();
  const payWithWalletMutation = usePayOrderWithWalletMutation();

  const [selectedShippingZoneId, setSelectedShippingZoneId] = React.useState("");
  const [walletPin, setWalletPin] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<"gateway" | "wallet">("gateway");
  const [showEmailEditor, setShowEmailEditor] = React.useState(false);
  const [showPersonalTouch, setShowPersonalTouch] = React.useState(false);
  const [sendRecipientSms, setSendRecipientSms] = React.useState(false);
  const [savedPhones, setSavedPhones] = React.useState<RecentPhoneEntry[]>([]);

  React.useEffect(() => {
    if (!selectedShippingZoneId && shippingZones.length > 0) setSelectedShippingZoneId(shippingZones[0]!.id);
  }, [shippingZones, selectedShippingZoneId]);

  const selectedShippingZone: ShippingZone | undefined = React.useMemo(
    () => shippingZones.find((z) => z.id === selectedShippingZoneId) ?? shippingZones[0],
    [shippingZones, selectedShippingZoneId]
  );

  React.useEffect(() => setSavedPhones(loadSavedRecipientPhones()), []);

  const recentPhoneHistory = React.useMemo(
    () => buildRecentPhoneHistory(savedPhones, pastOrders),
    [savedPhones, pastOrders]
  );

  const rememberRecipientPhone = React.useCallback((phone: string, name?: string) => {
    const cleanPhone = phone.trim();
    if (!cleanPhone) return;
    const cleanName = name?.trim() || undefined;
    setSavedPhones((prev) => {
      const next = [{ phone: cleanPhone, name: cleanName }, ...prev.filter((p) => p.phone !== cleanPhone)].slice(0, 8);
      persistRecipientPhones(next);
      return next;
    });
  }, []);

  const { addresses, addAddress } = useSavedAddressStore();
  const [selectedAddressId, setSelectedAddressId] = React.useState<string | null>(null);
  const [saveAddressEnabled, setSaveAddressEnabled] = React.useState(true);
  const [addressLabel, setAddressLabel] = React.useState("");

  const isVtuProduct = Boolean(
    product?.isDigital ||
      product?.digitalKind === "AIRTIME" ||
      product?.digitalKind === "DATA" ||
      productSlug.includes("vtu") ||
      productSlug.includes("airtime") ||
      productSlug.includes("data")
  );

  const effectiveProduct = React.useMemo(
    () => product ?? (isVtuProduct ? buildVtuFallbackProduct(productSlug) : null),
    [product, isVtuProduct, productSlug]
  );

  const [createdOrder, setCreatedOrder] = React.useState<Order | null>(null);
  const [paymentDetails, setPaymentDetails] = React.useState<{
    reference: string;
    accessCode: string;
    authorizationUrl: string;
    amountKobo: number;
    email: string;
  } | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = React.useState(false);

  const form = useForm<DirectCheckoutFormValues, unknown, DirectCheckoutInput>({
    resolver: zodResolver(directCheckoutSchema),
    defaultValues: {
      recipientName: cartStore.draft.recipientName || "",
      recipientPhone: cartStore.draft.recipientPhone || "",
      street: cartStore.draft.street || "",
      area: cartStore.draft.area || "",
      city: cartStore.draft.city || "Lagos",
      state: cartStore.draft.state || "Lagos",
      giftNote: cartStore.draft.giftNote || "",
      isSurprise: false,
      preferredDeliveryDate: "",
      deliveryTimingNote: "",
      wrapping: false,
      buyerEmail: user?.email || cartStore.draft.buyerEmail || "",
    },
  });

  React.useEffect(() => {
    if (user?.email && !form.getValues("buyerEmail")) form.setValue("buyerEmail", user.email);
  }, [user?.email, form]);

  React.useEffect(() => {
    if (!isVtuProduct) return;
    if (!form.getValues("street")) form.setValue("street", "Instant VTU Digital Delivery");
    if (!form.getValues("area")) form.setValue("area", "Mobile Network");
    if (!form.getValues("city")) form.setValue("city", "Lagos");
    if (!form.getValues("state")) form.setValue("state", "Lagos");
    form.setValue("wrapping", false);
  }, [isVtuProduct, form]);

  const wrapping = useWatch({ control: form.control, name: "wrapping" }) ?? false;
  const watchedRecipient = useWatch({ control: form.control, name: "recipientName" });
  const watchedPhone = useWatch({ control: form.control, name: "recipientPhone" });
  const watchedGiftNote = useWatch({ control: form.control, name: "giftNote" });
  const watchedStreet = useWatch({ control: form.control, name: "street" });
  const watchedCity = useWatch({ control: form.control, name: "city" });
  const watchedState = useWatch({ control: form.control, name: "state" });

  const vtu = useVtuCheckoutState({
    isVtuProduct,
    productSlug,
    digitalKind: effectiveProduct?.digitalKind,
    watchedPhone,
    watchedGiftNote,
    sendRecipientSms,
    setSendRecipientSms,
  });

  const unitPriceKobo = React.useMemo(() => {
    if (!isVtuProduct) return effectiveProduct?.priceKobo ?? 0;
    return vtu.vtuType === "data" ? (vtu.selectedPlan?.amount ?? 1000) * 100 : Math.max(50, vtu.airtimeAmountNaira) * 100;
  }, [isVtuProduct, effectiveProduct?.priceKobo, vtu.vtuType, vtu.selectedPlan, vtu.airtimeAmountNaira]);

  const wrappingKobo = !isVtuProduct && wrapping ? WRAPPING_FEE_KOBO : 0;
  const giftSubtotalKobo = unitPriceKobo * (isVtuProduct ? vtu.recipientsCount : 1);
  const discountPreview = React.useMemo(() => {
    if (isVtuProduct || !effectiveProduct) return { discountKobo: 0, discountRuleId: null, discountLabel: null };
    return previewOrderDiscount({
      rules: activeDiscounts,
      items: [{ productId: effectiveProduct.id, qty: 1, unitPriceKobo, compareAtPriceKobo: effectiveProduct.compareAtPriceKobo ?? null, isDigital: effectiveProduct.isDigital, isBoxPackaging: effectiveProduct.boxRole === "GIFT_BOX" }],
      hasCuratedBox: effectiveProduct.boxRole === "GIFT_BOX",
    });
  }, [isVtuProduct, effectiveProduct, activeDiscounts, unitPriceKobo]);

  const discountedGiftSubtotalKobo = Math.max(0, giftSubtotalKobo - discountPreview.discountKobo);
  const shippingFeeKobo = !isVtuProduct ? (selectedShippingZone?.priceKobo ?? 0) : 0;
  const vatCalc = React.useMemo(
    () =>
      isVtuProduct
        ? { giftVatKobo: 0, shippingVatKobo: 0, totalVatKobo: 0, totalKobo: giftSubtotalKobo }
        : calculateOrderVatAndTotal({ subtotalKobo: discountedGiftSubtotalKobo, shippingFeeKobo, applyVat: Boolean(taxSettings?.vatEnabled), vatRate: (taxSettings?.vatRatePercent ?? 7.5) / 100 }),
    [isVtuProduct, giftSubtotalKobo, discountedGiftSubtotalKobo, shippingFeeKobo, taxSettings?.vatEnabled, taxSettings?.vatRatePercent]
  );
  const smsFeeKobo = sendRecipientSms ? SMS_FEE_PER_RECIPIENT_KOBO * (isVtuProduct ? vtu.recipientsCount : 1) : 0;
  const totalKobo = vatCalc.totalKobo + wrappingKobo + smsFeeKobo;

  const handleSelectSavedAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.id);
    form.setValue("recipientName", addr.recipientName, { shouldValidate: true });
    form.setValue("recipientPhone", addr.recipientPhone, { shouldValidate: true });
    form.setValue("street", addr.street, { shouldValidate: true });
    form.setValue("area", addr.area, { shouldValidate: true });
    form.setValue("city", addr.city, { shouldValidate: true });
    form.setValue("state", addr.state, { shouldValidate: true });
    if (addr.buyerEmail && !form.getValues("buyerEmail")) form.setValue("buyerEmail", addr.buyerEmail, { shouldValidate: true });
  };

  const handleClearSelectedAddress = () => {
    setSelectedAddressId(null);
    form.setValue("recipientName", ""); form.setValue("recipientPhone", ""); form.setValue("street", ""); form.setValue("area", ""); form.setValue("city", "Lagos"); form.setValue("state", "Lagos");
  };

  const canSaveNow = Boolean(watchedStreet && watchedStreet.trim().length >= 3 && watchedPhone && watchedStreet !== "Instant VTU Digital Delivery");
  const handleSaveCurrentAddress = () => {
    const values = form.getValues();
    if (!values.street || values.street.trim().length < 3 || !values.recipientPhone || values.street === "Instant VTU Digital Delivery") {
      toast.error("Please enter a phone number and street address first.");
      return;
    }
    const saved = addAddress({ label: addressLabel.trim() || undefined, recipientName: values.recipientName || "Recipient", recipientPhone: values.recipientPhone, buyerEmail: values.buyerEmail || undefined, street: values.street, area: values.area || "Area", city: values.city || "Lagos", state: values.state || "Lagos" });
    setSelectedAddressId(saved.id);
    toast.success(`Saved "${saved.label || saved.recipientName}" to your address book!`);
  };

  const handlePaymentSuccess = (ref: string, orderId?: string) => {
    cartStore.clearCart();
    setIsPaymentModalOpen(false);
    toast.success(isVtuProduct ? `Instant ${vtu.vtuType === "data" ? "Data Bundle" : "Airtime"} dispatched!` : "Order confirmed! Preparing your gift for delivery.");
    router.push(`/checkout/success?orderId=${encodeURIComponent(orderId ?? createdOrder?.id ?? "")}&ref=${encodeURIComponent(ref)}`);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const buyerEmail = (values.buyerEmail?.trim() || user?.email || "").trim();
      if (!buyerEmail) {
        form.setError("buyerEmail", { message: "Please enter your email address to receive your order receipt and tracking updates." });
        toast.error("Please enter your email address to receive order confirmation & live tracking.");
        return;
      }
      if (isVtuProduct && vtu.vtuType === "data" && !vtu.selectedPlan) { toast.error("Please select a data bundle plan."); return; }
      if (isVtuProduct && vtu.mismatchedNetworkPhones.length > 0) { toast.error(`All bulk numbers must be on ${vtu.selectedProvider.toUpperCase()}. Please remove or fix mismatched numbers.`); return; }

      const resolvedRecipientName = values.recipientName?.trim() || values.recipientPhone.trim();
      rememberRecipientPhone(values.recipientPhone, values.recipientName);
      trackEvent("checkout_initiated", { productSlug, isVtuProduct, totalKobo, wrapping: Boolean(values.wrapping), paymentMethod });

      const result = await createOrderMutation.mutateAsync({
        productSlug, buyerEmail, recipientName: resolvedRecipientName, recipientPhone: values.recipientPhone,
        ...(isVtuProduct && vtu.parsedAllPhones.length > 1 ? { recipientPhones: vtu.parsedAllPhones } : {}),
        address: { street: values.street || "Instant VTU Digital Delivery", area: values.area || "Mobile Network", city: values.city || "Lagos", state: values.state || "Lagos" },
        giftNote: values.giftNote || undefined, personalizationText: personalizationText.trim() || undefined,
        isSurprise: Boolean(values.isSurprise), preferredDeliveryDate: !isVtuProduct ? values.preferredDeliveryDate?.trim() || undefined : undefined,
        deliveryTimingNote: !isVtuProduct ? values.deliveryTimingNote?.trim() || undefined : undefined,
        wrapping: isVtuProduct ? false : values.wrapping, shippingZoneId: !isVtuProduct ? selectedShippingZone?.id : undefined,
        sendRecipientSms, paymentMethod,
        ...(isVtuProduct ? { vtuType: vtu.vtuType, vtuProvider: vtu.selectedProvider, billItemIdentifier: vtu.vtuType === "data" ? vtu.selectedPlan?.bill_item_identifier : undefined, customAmountKobo: unitPriceKobo } : {}),
      });

      setCreatedOrder(result.order);
      if (!isVtuProduct && saveAddressEnabled && values.street && values.street !== "Instant VTU Digital Delivery" && values.recipientPhone) {
        if (!addresses.some((a) => a.recipientPhone === values.recipientPhone && a.street.toLowerCase() === values.street.toLowerCase())) {
          addAddress({ label: addressLabel.trim() || undefined, recipientName: resolvedRecipientName, recipientPhone: values.recipientPhone, buyerEmail, street: values.street, area: values.area || "Area", city: values.city || "Lagos", state: values.state || "Lagos" });
        }
      }

      if (paymentMethod === "wallet" && walletSummary) {
        if (!walletSummary.security.hasPin) { toast.error("Please set your 4-digit Wallet Transaction PIN in Wallet & Payout settings first."); return; }
        if (!/^\d{4}$/.test(walletPin)) { toast.error("Please enter your 4-digit Wallet Transaction PIN."); return; }
        if ((walletSummary.availableBalanceKobo ?? 0) < result.order.totalKobo) { toast.error("Insufficient Givvly Wallet balance for this order."); return; }
        const walletRes = await payWithWalletMutation.mutateAsync({ orderId: result.order.id, pin: walletPin, transaction_id: `ord_wal_${result.order.id}` });
        handlePaymentSuccess(walletRes.transaction_id, result.order.id);
        return;
      }

      setPaymentDetails({ reference: result.reference, accessCode: result.accessCode, authorizationUrl: result.authorizationUrl, amountKobo: result.order.totalKobo, email: buyerEmail });
      if (paymentMethod === "gateway") {
        const paystackRes = await openGatewayCheckout({
          email: buyerEmail, amountKobo: result.order.totalKobo, reference: result.reference, accessCode: result.accessCode, authorizationUrl: result.authorizationUrl,
          description: `Givvly Order ${result.order.number}`,
          onComplete: async (ref) => { try { await verifyOrderPayment(result.order.id); } catch {} handlePaymentSuccess(ref, result.order.id); },
          onDismiss: () => { setIsPaymentModalOpen(true); toast.info("Payment window dismissed. You can complete payment whenever you're ready."); },
        });
        if (!paystackRes.opened) { if (result.authorizationUrl) window.location.href = result.authorizationUrl; else setIsPaymentModalOpen(true); }
        return;
      }
      setIsPaymentModalOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not complete checkout.");
    }
  });

  const whatsAppLink = effectiveProduct
    ? createSingleProductWhatsAppLink({
        name: effectiveProduct.name, priceKobo: totalKobo, category: effectiveProduct.category, slug: effectiveProduct.slug,
        recipientName: isVtuProduct ? (watchedPhone ? (vtu.recipientsCount > 1 ? `${watchedPhone} (+${vtu.recipientsCount - 1} more)` : watchedPhone) : undefined) : watchedRecipient || undefined,
        deliveryAddress: isVtuProduct ? `Instant ${vtu.vtuType.toUpperCase()} (${vtu.selectedProvider.toUpperCase()})` : [watchedStreet, watchedCity, watchedState].filter(Boolean).join(", ") || undefined,
      })
    : "";

  return {
    router, form, user, isLoading, isVtuProduct, effectiveProduct, ...vtu, recentPhoneHistory, watchedPhone, watchedRecipient, watchedGiftNote, showEmailEditor, setShowEmailEditor, showPersonalTouch, setShowPersonalTouch, personalizationText, setPersonalizationText, pastOrders, selectedAddressId, handleSelectSavedAddress, handleClearSelectedAddress, saveAddressEnabled, setSaveAddressEnabled, addressLabel, setAddressLabel, handleSaveCurrentAddress, canSaveNow, shippingZones, selectedShippingZone, setSelectedShippingZoneId, unitPriceKobo, discountPreview, vatCalc, totalKobo, vatRatePercent: taxSettings?.vatRatePercent ?? 7.5, shippingFeeKobo, wrapping, sendRecipientSms, setSendRecipientSms, smsFeeKobo, walletSummary, paymentMethod, setPaymentMethod, walletPin, setWalletPin, isSubmitting: createOrderMutation.isPending || payWithWalletMutation.isPending, whatsAppLink, onSubmit, createdOrder, paymentDetails, isPaymentModalOpen, setIsPaymentModalOpen, handlePaymentSuccess,
  };
}
