"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  Clock,
  Gift,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Smartphone,
  Truck,
  Users,
  Wallet,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Money } from "@/components/shared/Money";
import { formatNaira, SMS_FEE_PER_RECIPIENT_KOBO } from "@/lib/format";
import { getDefaultGatewayDisplayName } from "@/features/gifts/monnify";
import {
  useCatalogProduct,
  useVtuPlans,
  useVtuProviders,
  type BillSpotVtuType,
} from "@/features/catalog";
import {
  usePayOrderWithWalletMutation,
  useWalletSummary,
} from "@/features/wallet";
import { useCartStore } from "@/stores/cart-store";
import { useAuthStore } from "@/stores/auth-store";
import { PaymentGatewayModal } from "./PaymentGatewayModal";
import { openGatewayCheckout } from "@/features/gifts/monnify";
import { verifyOrderPayment } from "../api";
import {
  detectNigerianNetwork,
  normalizeNigerianPhoneDigits,
} from "../utils/nigerian-network";
import { directCheckoutSchema } from "../schemas";
import { useCreateDirectOrder, useOrdersList, useTaxSettings } from "../hooks/useOrders";
import { createSingleProductWhatsAppLink } from "@/lib/whatsapp";
import { trackEvent } from "@/lib/analytics";
import { WhatsAppOrderSection } from "@/components/shared/WhatsAppOrderSection";
import {
  SavedAddressSelector,
  SaveAddressToggle,
} from "./SavedAddressSelector";
import { useSavedAddressStore } from "@/stores/saved-address-store";
import type { DirectCheckoutInput, Order, SavedAddress } from "../types";
import {
  useActiveDiscounts,
  useShippingZones,
} from "@/features/catalog/hooks/useCatalog";
import { previewOrderDiscount } from "../discount.util";
import {
  DELIVERY_CHARGES_NOTE,
  calculateOrderVatAndTotal,
  type ShippingZone,
} from "@givvly/contracts";

type DirectCheckoutFormValues = Omit<DirectCheckoutInput, "wrapping"> & {
  wrapping?: boolean;
  buyerEmail?: string;
};

const WRAPPING_FEE_KOBO = 250_000; // ₦2,500
const AIRTIME_PRESETS_NAIRA = [500, 1000, 2000, 5000, 10000, 20000];

export type CheckoutFormProps = {
  productSlug: string;
};

export function CheckoutForm({ productSlug }: CheckoutFormProps) {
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
  const [selectedShippingZoneId, setSelectedShippingZoneId] = React.useState("");

  React.useEffect(() => {
    if (!selectedShippingZoneId && shippingZones.length > 0) {
      setSelectedShippingZoneId(shippingZones[0]!.id);
    }
  }, [shippingZones, selectedShippingZoneId]);

  const selectedShippingZone: ShippingZone | undefined = React.useMemo(
    () =>
      shippingZones.find((z) => z.id === selectedShippingZoneId) ??
      shippingZones[0],
    [shippingZones, selectedShippingZoneId]
  );
  const payWithWalletMutation = usePayOrderWithWalletMutation();
  const [walletPin, setWalletPin] = React.useState("");
  const [paymentMethod, setPaymentMethod] = React.useState<"gateway" | "wallet">("gateway");
  const [savedPhones, setSavedPhones] = React.useState<
    Array<{ phone: string; name?: string }>
  >([]);

  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem("givvly_recent_recipient_phones_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedPhones(parsed);
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const recentPhoneHistory = React.useMemo(() => {
    const map = new Map<string, { phone: string; name?: string }>();
    for (const item of savedPhones) {
      const clean = (item.phone || "").trim();
      if (clean && !map.has(clean)) {
        map.set(clean, { phone: clean, name: item.name });
      }
    }
    for (const ord of pastOrders) {
      const phone = (ord.recipientPhone || "").trim();
      if (phone && !map.has(phone)) {
        const name =
          ord.recipientName && ord.recipientName !== phone
            ? ord.recipientName
            : undefined;
        map.set(phone, { phone, name });
      }
    }
    return Array.from(map.values()).slice(0, 6);
  }, [savedPhones, pastOrders]);

  const rememberRecipientPhone = React.useCallback(
    (phone: string, name?: string) => {
      const cleanPhone = phone.trim();
      if (!cleanPhone) return;
      const cleanName = name?.trim() || undefined;
      setSavedPhones((prev) => {
        const next = [
          { phone: cleanPhone, name: cleanName },
          ...prev.filter((p) => p.phone !== cleanPhone),
        ].slice(0, 8);
        try {
          window.localStorage.setItem(
            "givvly_recent_recipient_phones_v1",
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage write errors
        }
        return next;
      });
    },
    []
  );

  // Presaved Addresses state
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

  const effectiveProduct = React.useMemo(() => {
    if (product) return product;
    if (isVtuProduct) {
      const isData = productSlug.includes("data");
      return {
        id: isData ? "prod_vtu_data_01" : "prod_vtu_airtime_01",
        slug: productSlug,
        name: isData
          ? "Instant Mobile Data Bundle Gift"
          : "Instant Airtime Top-Up Gift",
        description:
          "Instant VTU top-up delivered directly to Nigerian mobile numbers.",
        priceKobo: 500_000,
        category: "Airtime & Data",
        vendorName: "Instant VTU",
        inStock: true,
        rating: 5.0,
        reviewCount: 0,
        occasions: ["BIRTHDAY", "APPRECIATION"],
        relationships: ["FRIEND", "FAMILY"],
        isDigital: true,
        digitalKind: isData ? ("DATA" as const) : ("AIRTIME" as const),
      };
    }
    return null;
  }, [product, isVtuProduct, productSlug]);

  const initialVtuType: BillSpotVtuType =
    effectiveProduct?.digitalKind === "DATA" || productSlug.includes("data")
      ? "data"
      : "airtime";

  const [vtuType, setVtuType] = React.useState<BillSpotVtuType>(initialVtuType);
  const [selectedProvider, setSelectedProvider] = React.useState<string>("mtn");
  const [airtimeAmountNaira, setAirtimeAmountNaira] = React.useState<number>(5000);
  const [selectedPlanId, setSelectedPlanId] = React.useState<string>("");
  const [planSearch, setPlanSearch] = React.useState<string>("");
  const [planDurationFilter, setPlanDurationFilter] = React.useState<
    "ALL" | "DAILY" | "WEEKLY" | "MONTHLY" | "OTHER"
  >("ALL");
  const [multiPhoneMode, setMultiPhoneMode] = React.useState<boolean>(false);
  const [sendRecipientSms, setSendRecipientSms] = React.useState<boolean>(false);
  const [extraPhonesInput, setExtraPhonesInput] = React.useState<string>("");
  const [manualNetworkOverride, setManualNetworkOverride] =
    React.useState<boolean>(false);
  const lastPhonePrefixRef = React.useRef<string>("");

  React.useEffect(() => {
    if (product?.digitalKind === "DATA" || productSlug.includes("data")) {
      setVtuType("data");
    }
  }, [product?.digitalKind, productSlug]);

  const providersQuery = useVtuProviders(vtuType);
  const plansQuery = useVtuPlans(
    selectedProvider,
    isVtuProduct && vtuType === "data"
  );

  const providers = providersQuery.data?.providers ?? [];
  const allPlans = React.useMemo(
    () => plansQuery.data?.plans ?? [],
    [plansQuery.data?.plans]
  );

  React.useEffect(() => {
    if (vtuType === "data" && allPlans.length > 0) {
      const exists = allPlans.some(
        (p) => p.bill_item_identifier === selectedPlanId
      );
      if (!exists) {
        setSelectedPlanId(allPlans[0]!.bill_item_identifier);
      }
    }
  }, [vtuType, allPlans, selectedPlanId]);

  const selectedPlan = React.useMemo(
    () => allPlans.find((p) => p.bill_item_identifier === selectedPlanId) ?? allPlans[0],
    [allPlans, selectedPlanId]
  );

  const filteredPlans = React.useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    if (!q) return allPlans;
    return allPlans.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        String(p.amount).includes(q) ||
        p.bill_item_identifier.toLowerCase().includes(q)
    );
  }, [allPlans, planSearch]);

  const groupedPlans = React.useMemo(() => {
    type PlanGroupKey = "DAILY" | "WEEKLY" | "MONTHLY" | "OTHER";
    const classify = (name: string): PlanGroupKey => {
      const n = name.toLowerCase();
      if (
        /\b(daily|hourly|night|binge|weekend)\b/.test(n) ||
        /\b[1-6]\s*-?\s*days?\b/.test(n) ||
        /\b(24|48|72)\s*hrs?\b/.test(n)
      ) {
        return "DAILY";
      }
      if (
        /\b(weekly|week|2\s*weeks?)\b/.test(n) ||
        /\b(7|14)\s*-?\s*days?\b/.test(n)
      ) {
        return "WEEKLY";
      }
      if (
        /\b(monthly|month|months|annual|yearly|year)\b/.test(n) ||
        /\b(28|29|30|31|60|90|180|365)\s*-?\s*days?\b/.test(n)
      ) {
        return "MONTHLY";
      }
      return "OTHER";
    };

    const buckets: Record<PlanGroupKey, typeof filteredPlans> = {
      DAILY: [],
      WEEKLY: [],
      MONTHLY: [],
      OTHER: [],
    };
    for (const plan of filteredPlans) {
      buckets[classify(plan.name)].push(plan);
    }
    for (const key of Object.keys(buckets) as PlanGroupKey[]) {
      buckets[key].sort((a, b) => a.amount - b.amount);
    }
    return buckets;
  }, [filteredPlans]);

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
      wrapping: cartStore.draft.wrapping ?? false,
      buyerEmail: user?.email || cartStore.draft.buyerEmail || "",
    },
  });

  React.useEffect(() => {
    if (user?.email && !form.getValues("buyerEmail")) {
      form.setValue("buyerEmail", user.email);
    }
  }, [user?.email, form]);

  // For digital VTU products, populate default address fields so schema validation succeeds seamlessly
  React.useEffect(() => {
    if (isVtuProduct) {
      if (!form.getValues("street")) {
        form.setValue("street", "Instant VTU Digital Delivery");
      }
      if (!form.getValues("area")) {
        form.setValue("area", "Mobile Network");
      }
      if (!form.getValues("city")) {
        form.setValue("city", "Lagos");
      }
      if (!form.getValues("state")) {
        form.setValue("state", "Lagos");
      }
      form.setValue("wrapping", false);
    }
  }, [isVtuProduct, form]);

  const wrapping =
    useWatch({ control: form.control, name: "wrapping" }) ?? false;
  const watchedRecipient =
    useWatch({ control: form.control, name: "recipientName" });
  const watchedPhone =
    useWatch({ control: form.control, name: "recipientPhone" });
  const detectedNetwork = React.useMemo(
    () => (isVtuProduct ? detectNigerianNetwork(watchedPhone || "") : null),
    [isVtuProduct, watchedPhone]
  );

  React.useEffect(() => {
    if (!isVtuProduct) return;
    const prefix = normalizeNigerianPhoneDigits(watchedPhone || "").slice(0, 5);
    if (prefix !== lastPhonePrefixRef.current) {
      lastPhonePrefixRef.current = prefix;
      setManualNetworkOverride(false);
      if (detectedNetwork) {
        setSelectedProvider(detectedNetwork);
      }
    } else if (detectedNetwork && !manualNetworkOverride) {
      setSelectedProvider(detectedNetwork);
    }
  }, [isVtuProduct, watchedPhone, detectedNetwork, manualNetworkOverride]);
  const watchedStreet =
    useWatch({ control: form.control, name: "street" });
  const watchedCity =
    useWatch({ control: form.control, name: "city" });
  const watchedState =
    useWatch({ control: form.control, name: "state" });

  const handleSelectSavedAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.id);
    form.setValue("recipientName", addr.recipientName, { shouldValidate: true });
    form.setValue("recipientPhone", addr.recipientPhone, { shouldValidate: true });
    form.setValue("street", addr.street, { shouldValidate: true });
    form.setValue("area", addr.area, { shouldValidate: true });
    form.setValue("city", addr.city, { shouldValidate: true });
    form.setValue("state", addr.state, { shouldValidate: true });
    if (addr.buyerEmail && !form.getValues("buyerEmail")) {
      form.setValue("buyerEmail", addr.buyerEmail, { shouldValidate: true });
    }
  };

  const handleClearSelectedAddress = () => {
    setSelectedAddressId(null);
    form.setValue("recipientName", "");
    form.setValue("recipientPhone", "");
    form.setValue("street", "");
    form.setValue("area", "");
    form.setValue("city", "Lagos");
    form.setValue("state", "Lagos");
  };

  const canSaveNow = Boolean(
    watchedStreet &&
      watchedStreet.trim().length >= 3 &&
      watchedPhone &&
      watchedStreet !== "Instant VTU Digital Delivery"
  );

  const handleSaveCurrentAddress = () => {
    const values = form.getValues();
    if (
      !values.street ||
      values.street.trim().length < 3 ||
      !values.recipientPhone ||
      values.street === "Instant VTU Digital Delivery"
    ) {
      toast.error("Please enter a phone number and street address first.");
      return;
    }
    const saved = addAddress({
      label: addressLabel.trim() || undefined,
      recipientName: values.recipientName || "Recipient",
      recipientPhone: values.recipientPhone,
      buyerEmail: values.buyerEmail || undefined,
      street: values.street,
      area: values.area || "Area",
      city: values.city || "Lagos",
      state: values.state || "Lagos",
    });
    setSelectedAddressId(saved.id);
    toast.success(`Saved "${saved.label || saved.recipientName}" to your address book!`);
  };

  const parsedAllPhones = React.useMemo(() => {
    const primary = (watchedPhone || "").trim();
    if (!multiPhoneMode || !extraPhonesInput.trim()) {
      return primary ? [primary] : [];
    }
    const extras = extraPhonesInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.replace(/\D/g, "").length >= 10);
    return Array.from(new Set([primary, ...extras].filter(Boolean))).slice(0, 50);
  }, [watchedPhone, multiPhoneMode, extraPhonesInput]);

  const recipientsCount = Math.max(1, parsedAllPhones.length);

  const unitPriceKobo = React.useMemo(() => {
    if (!isVtuProduct) {
      return effectiveProduct?.priceKobo ?? 0;
    }
    if (vtuType === "data") {
      return (selectedPlan?.amount ?? 1000) * 100;
    }
    return Math.max(50, airtimeAmountNaira) * 100;
  }, [isVtuProduct, effectiveProduct?.priceKobo, vtuType, selectedPlan, airtimeAmountNaira]);

  const wrappingKobo = !isVtuProduct && wrapping ? WRAPPING_FEE_KOBO : 0;
  const giftSubtotalKobo = unitPriceKobo * (isVtuProduct ? recipientsCount : 1);
  const discountPreview = React.useMemo(() => {
    if (isVtuProduct || !effectiveProduct) {
      return { discountKobo: 0, discountRuleId: null, discountLabel: null };
    }
    return previewOrderDiscount({
      rules: activeDiscounts,
      items: [
        {
          productId: effectiveProduct.id,
          qty: 1,
          unitPriceKobo,
          compareAtPriceKobo: effectiveProduct.compareAtPriceKobo ?? null,
          isDigital: effectiveProduct.isDigital,
          isBoxPackaging: effectiveProduct.boxRole === "GIFT_BOX",
        },
      ],
      hasCuratedBox: effectiveProduct.boxRole === "GIFT_BOX",
    });
  }, [isVtuProduct, effectiveProduct, activeDiscounts, unitPriceKobo]);

  const discountedGiftSubtotalKobo = Math.max(
    0,
    giftSubtotalKobo - discountPreview.discountKobo
  );
  const shippingFeeKobo = !isVtuProduct ? (selectedShippingZone?.priceKobo ?? 0) : 0;
  const vatCalc = React.useMemo(
    () =>
      isVtuProduct
        ? { giftVatKobo: 0, shippingVatKobo: 0, totalVatKobo: 0, totalKobo: giftSubtotalKobo }
        : calculateOrderVatAndTotal({
            subtotalKobo: discountedGiftSubtotalKobo,
            shippingFeeKobo,
            applyVat: Boolean(taxSettings?.vatEnabled),
            vatRate: (taxSettings?.vatRatePercent ?? 7.5) / 100,
          }),
    [
      isVtuProduct,
      giftSubtotalKobo,
      discountedGiftSubtotalKobo,
      shippingFeeKobo,
      taxSettings?.vatEnabled,
      taxSettings?.vatRatePercent,
    ]
  );
  const smsFeeKobo = sendRecipientSms
    ? SMS_FEE_PER_RECIPIENT_KOBO * (isVtuProduct ? recipientsCount : 1)
    : 0;
  const totalKobo = vatCalc.totalKobo + wrappingKobo + smsFeeKobo;

  const deliveryAddress = [watchedStreet, watchedCity, watchedState]
    .filter(Boolean)
    .join(", ");

  const vtuRecipientDisplay = React.useMemo(() => {
    const phones = parsedAllPhones.join(", ");
    const name = (watchedRecipient || "").trim();
    if (phones && name) return `${phones} (${name})`;
    return phones || name || undefined;
  }, [parsedAllPhones, watchedRecipient]);

  const whatsAppLink = effectiveProduct
    ? createSingleProductWhatsAppLink({
      name: effectiveProduct.name,
      priceKobo: totalKobo,
      category: effectiveProduct.category,
      slug: effectiveProduct.slug,
      recipientName: isVtuProduct
        ? vtuRecipientDisplay
        : watchedRecipient || undefined,
      deliveryAddress: isVtuProduct
        ? `Instant ${vtuType.toUpperCase()} (${selectedProvider.toUpperCase()})`
        : deliveryAddress || undefined,
    })
    : "";

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const buyerEmail = (values.buyerEmail?.trim() || user?.email || "").trim();
      if (!buyerEmail) {
        form.setError("buyerEmail", {
          message:
            "Please enter your email address to receive your order receipt and tracking updates.",
        });
        toast.error(
          "Please enter your email address to receive order confirmation & live tracking."
        );
        return;
      }

      if (isVtuProduct && vtuType === "data" && !selectedPlan) {
        toast.error("Please select a data bundle plan.");
        return;
      }

      const resolvedRecipientName =
        values.recipientName?.trim() || values.recipientPhone.trim();

      rememberRecipientPhone(values.recipientPhone, values.recipientName);
      trackEvent("checkout_initiated", {
        productSlug,
        isVtuProduct,
        totalKobo,
        wrapping: Boolean(values.wrapping),
        paymentMethod,
      });

      const result = await createOrderMutation.mutateAsync({
        productSlug,
        buyerEmail,
        recipientName: resolvedRecipientName,
        recipientPhone: values.recipientPhone,
        ...(isVtuProduct && parsedAllPhones.length > 1
          ? { recipientPhones: parsedAllPhones }
          : {}),
        address: {
          street: values.street || "Instant VTU Digital Delivery",
          area: values.area || "Mobile Network",
          city: values.city || "Lagos",
          state: values.state || "Lagos",
        },
        giftNote: values.giftNote || undefined,
        personalizationText: personalizationText.trim() || undefined,
        isSurprise: Boolean(values.isSurprise),
        preferredDeliveryDate: !isVtuProduct
          ? values.preferredDeliveryDate?.trim() || undefined
          : undefined,
        deliveryTimingNote: !isVtuProduct
          ? values.deliveryTimingNote?.trim() || undefined
          : undefined,
        wrapping: isVtuProduct ? false : values.wrapping,
        shippingZoneId: !isVtuProduct ? selectedShippingZone?.id : undefined,
        sendRecipientSms,
        paymentMethod,
        ...(isVtuProduct
          ? {
            vtuType,
            vtuProvider: selectedProvider,
            billItemIdentifier:
              vtuType === "data"
                ? selectedPlan?.bill_item_identifier
                : undefined,
            customAmountKobo: unitPriceKobo,
          }
          : {}),
      });

      setCreatedOrder(result.order);

      // Auto-save delivery address for future checkouts if requested
      if (
        !isVtuProduct &&
        saveAddressEnabled &&
        values.street &&
        values.street !== "Instant VTU Digital Delivery" &&
        values.recipientPhone
      ) {
        const exists = addresses.some(
          (a) =>
            a.recipientPhone === values.recipientPhone &&
            a.street.toLowerCase() === values.street.toLowerCase()
        );
        if (!exists) {
          addAddress({
            label: addressLabel.trim() || undefined,
            recipientName: resolvedRecipientName,
            recipientPhone: values.recipientPhone,
            buyerEmail: buyerEmail || undefined,
            street: values.street,
            area: values.area || "Area",
            city: values.city || "Lagos",
            state: values.state || "Lagos",
          });
        }
      }

      if (paymentMethod === "wallet" && walletSummary) {
        if (!walletSummary.security.hasPin) {
          toast.error(
            "Please set your 4-digit Wallet Transaction PIN in Wallet & Payout settings first."
          );
          return;
        }
        if (!/^\d{4}$/.test(walletPin)) {
          toast.error("Please enter your 4-digit Wallet Transaction PIN.");
          return;
        }
        if ((walletSummary.availableBalanceKobo ?? 0) < result.order.totalKobo) {
          toast.error("Insufficient Givvly Wallet balance for this order.");
          return;
        }
        const walletRes = await payWithWalletMutation.mutateAsync({
          orderId: result.order.id,
          pin: walletPin,
          transaction_id: `ord_wal_${result.order.id}`,
        });
        handlePaymentSuccess(walletRes.transaction_id);
        return;
      }

      setPaymentDetails({
        reference: result.reference,
        accessCode: result.accessCode,
        authorizationUrl: result.authorizationUrl,
        amountKobo: result.order.totalKobo,
        email: buyerEmail,
      });

      if (paymentMethod === "gateway") {
        const paystackRes = await openGatewayCheckout({
          email: buyerEmail,
          amountKobo: result.order.totalKobo,
          reference: result.reference,
          accessCode: result.accessCode,
          authorizationUrl: result.authorizationUrl,
          description: `Givvly Order ${result.order.number}`,
          onComplete: async (ref) => {
            try {
              await verifyOrderPayment(result.order.id);
            } catch {
              // Webhook or polling handles backend capture
            }
            handlePaymentSuccess(ref);
          },
          onDismiss: () => {
            setIsPaymentModalOpen(true);
            toast.info(
              "Payment window dismissed. You can complete payment whenever you're ready."
            );
          },
        });

        if (!paystackRes.opened) {
          if (result.authorizationUrl) {
            window.location.href = result.authorizationUrl;
          } else {
            setIsPaymentModalOpen(true);
          }
        }
        return;
      }

      setIsPaymentModalOpen(true);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not complete checkout."
      );
    }
  });

  const handlePaymentSuccess = (ref: string) => {
    cartStore.clearCart();
    setIsPaymentModalOpen(false);
    toast.success(
      isVtuProduct
        ? `Instant ${vtuType === "data" ? "Data Bundle" : "Airtime"} dispatched!`
        : "Order confirmed! Preparing your gift for delivery."
    );
    router.push(
      `/checkout/success?orderId=${encodeURIComponent(createdOrder?.id || "")}&ref=${encodeURIComponent(ref)}`
    );
  };

  if (isLoading && !isVtuProduct) {
    return (
      <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface-subtle" />
    );
  }

  if (!effectiveProduct) {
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
      onSubmit={onSubmit}
      className="grid gap-8 lg:grid-cols-[1fr_380px]"
      noValidate
    >
      <div className="space-y-6">
        {isVtuProduct && (
          <Card className="border-primary/30 bg-gradient-to-br from-card via-card to-primary/5">
            <CardHeader className="pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                    Instant VTU Fulfillment
                  </span>
                  <CardTitle className="mt-1 font-display text-xl">
                    Configure Airtime or Data Top-Up
                  </CardTitle>
                </div>

                {/* VTU Type Toggle */}
                <div className="inline-flex rounded-xl border border-border bg-surface-subtle p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setVtuType("airtime");
                      if (
                        productSlug === "data" ||
                        productSlug.includes("billspot-vtu")
                      ) {
                        router.replace("/checkout/airtime", { scroll: false });
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${vtuType === "airtime"
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "text-ink-muted hover:text-ink"
                      }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    Airtime
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setVtuType("data");
                      if (
                        productSlug === "airtime" ||
                        productSlug.includes("billspot-vtu")
                      ) {
                        router.replace("/checkout/data", { scroll: false });
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${vtuType === "data"
                        ? "bg-primary text-primary-foreground shadow-2xs"
                        : "text-ink-muted hover:text-ink"
                      }`}
                  >
                    <Wifi className="h-3.5 w-3.5" />
                    Mobile Data
                  </button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* 1. Recipient Phone Number (Auto-detects Nigerian Network) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="vtuRecipientPhone"
                    className="text-xs font-semibold uppercase tracking-wider text-ink-muted"
                  >
                    1. Recipient Phone Number (NG) *
                  </Label>
                  {detectedNetwork && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                      <Check className="h-3 w-3" />
                      {manualNetworkOverride
                        ? `Detected ${detectedNetwork.toUpperCase()} (Overridden)`
                        : `Auto-detected: ${detectedNetwork.toUpperCase()}`}
                    </span>
                  )}
                </div>

                <Input
                  id="vtuRecipientPhone"
                  type="tel"
                  inputMode="tel"
                  placeholder="08031234567"
                  {...form.register("recipientPhone")}
                />
                {form.formState.errors.recipientPhone && (
                  <p role="alert" className="text-xs text-danger">
                    {form.formState.errors.recipientPhone.message}
                  </p>
                )}

                {recentPhoneHistory.length > 0 && (
                  <div className="pt-1">
                    <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                      <Clock className="h-3 w-3 text-primary" />
                      <span>Recent numbers (tap to auto-fill &amp; detect network):</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {recentPhoneHistory.map((item) => {
                        const isSelected = watchedPhone === item.phone;
                        return (
                          <button
                            key={item.phone}
                            type="button"
                            onClick={() => {
                              form.setValue("recipientPhone", item.phone, {
                                shouldValidate: true,
                              });
                              if (item.name && !form.getValues("recipientName")) {
                                form.setValue("recipientName", item.name);
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition ${isSelected
                                ? "border-primary bg-primary/10 font-semibold text-primary"
                                : "border-border bg-surface-subtle text-ink hover:border-primary/40"
                              }`}
                          >
                            <span className="font-mono">{item.phone}</span>
                            {item.name && (
                              <span className="text-ink-muted">
                                • {item.name}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Network Provider Selection (Auto-selected from phone prefix, editable for ported numbers) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    2. Network Provider
                  </Label>
                  <span className="text-[11px] text-ink-muted">
                    Tap to change if number is ported
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {providers.map((prov) => {
                    const isSelected =
                      selectedProvider.toLowerCase() === prov.slug.toLowerCase();
                    return (
                      <button
                        key={prov.id}
                        type="button"
                        onClick={() => {
                          setSelectedProvider(prov.slug);
                          setManualNetworkOverride(
                            Boolean(
                              detectedNetwork &&
                                detectedNetwork !== prov.slug.toLowerCase()
                            )
                          );
                        }}
                        className={`relative flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${isSelected
                            ? "border-primary bg-primary/10 ring-1 ring-primary"
                            : "border-border bg-card hover:border-primary/40"
                          }`}
                      >
                        <img
                          src={prov.logo}
                          alt={prov.name}
                          className="h-8 w-8 shrink-0 rounded-full border border-border object-cover bg-white"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">
                            {prov.name}
                          </p>
                          <p className="text-[10px] uppercase tracking-wider text-ink-muted">
                            {prov.slug}
                          </p>
                        </div>
                        {isSelected && (
                          <Check className="h-4 w-4 shrink-0 text-primary" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Airtime Amount or Data Bundle Plan Selection */}
              {vtuType === "airtime" ? (
                <div className="space-y-3">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    3. Choose Airtime Top-Up Amount (NGN)
                  </Label>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                    {AIRTIME_PRESETS_NAIRA.map((preset) => {
                      const active = airtimeAmountNaira === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAirtimeAmountNaira(preset)}
                          className={`rounded-xl border py-2.5 text-xs font-semibold transition-all ${active
                              ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                              : "border-border bg-card text-ink hover:border-primary/40"
                            }`}
                        >
                          ₦{preset.toLocaleString()}
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-1">
                    <Label htmlFor="customAirtimeNaira" className="text-xs text-ink-muted">
                      Or enter custom amount in Naira (min ₦50)
                    </Label>
                    <Input
                      id="customAirtimeNaira"
                      type="number"
                      min={50}
                      max={500000}
                      placeholder="e.g. 5000"
                      value={airtimeAmountNaira === 0 ? "" : airtimeAmountNaira}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") {
                          setAirtimeAmountNaira(0);
                          return;
                        }
                        const parsed = Math.floor(Number(raw));
                        if (!Number.isNaN(parsed)) {
                          setAirtimeAmountNaira(
                            Math.min(500000, Math.max(0, parsed))
                          );
                        }
                      }}
                      onBlur={() => {
                        if (airtimeAmountNaira < 50) {
                          setAirtimeAmountNaira(50);
                        }
                      }}
                      className="mt-1 max-w-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      3. Select {selectedProvider.toUpperCase()} Data Plan (
                      {filteredPlans.length} plans available)
                    </Label>
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-ink-muted" />
                      <Input
                        value={planSearch}
                        onChange={(e) => setPlanSearch(e.target.value)}
                        placeholder="Search e.g. Monthly, 10GB, Router..."
                        className="h-8 pl-8 text-xs"
                      />
                    </div>
                  </div>

                  {plansQuery.isLoading ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="h-14 animate-pulse rounded-xl bg-surface-subtle" />
                      <div className="h-14 animate-pulse rounded-xl bg-surface-subtle" />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { key: "ALL", label: "All", count: filteredPlans.length },
                            { key: "DAILY", label: "Daily", count: groupedPlans.DAILY.length },
                            { key: "WEEKLY", label: "Weekly", count: groupedPlans.WEEKLY.length },
                            { key: "MONTHLY", label: "Monthly", count: groupedPlans.MONTHLY.length },
                            ...(groupedPlans.OTHER.length > 0
                              ? [{ key: "OTHER" as const, label: "Other", count: groupedPlans.OTHER.length }]
                              : []),
                          ] satisfies Array<{
                            key: "ALL" | "DAILY" | "WEEKLY" | "MONTHLY" | "OTHER";
                            label: string;
                            count: number;
                          }>
                        ).map((tab) => (
                          <button
                            key={tab.key}
                            type="button"
                            onClick={() => setPlanDurationFilter(tab.key)}
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                              planDurationFilter === tab.key
                                ? "bg-primary text-primary-foreground"
                                : "border border-border bg-card text-ink-muted hover:text-ink"
                            }`}
                          >
                            {tab.label} ({tab.count})
                          </button>
                        ))}
                      </div>

                      <div className="max-h-72 space-y-4 overflow-y-auto pr-1">
                        {(
                          [
                            { key: "DAILY", label: "Daily Plans" },
                            { key: "WEEKLY", label: "Weekly Plans" },
                            { key: "MONTHLY", label: "Monthly Plans" },
                            { key: "OTHER", label: "Other Plans" },
                          ] as const
                        )
                          .filter(
                            (sec) =>
                              (planDurationFilter === "ALL" ||
                                planDurationFilter === sec.key) &&
                              groupedPlans[sec.key].length > 0
                          )
                          .map((section) => (
                            <div key={section.key} className="space-y-2">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                                {section.label} ({groupedPlans[section.key].length})
                              </p>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {groupedPlans[section.key].map((plan) => {
                                  const isSelected =
                                    selectedPlan?.bill_item_identifier ===
                                    plan.bill_item_identifier;
                                  return (
                                    <button
                                      key={plan.bill_item_identifier}
                                      type="button"
                                      onClick={() =>
                                        setSelectedPlanId(plan.bill_item_identifier)
                                      }
                                      className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition-all ${
                                        isSelected
                                          ? "border-primary bg-primary/10 ring-1 ring-primary"
                                          : "border-border bg-card hover:border-primary/40"
                                      }`}
                                    >
                                      <div className="min-w-0 flex-1">
                                        <p className="truncate text-xs font-semibold text-ink">
                                          {plan.name}
                                        </p>
                                        <p className="text-[10px] font-mono text-ink-muted">
                                          {plan.bill_item_identifier}
                                        </p>
                                      </div>
                                      <div className="text-right">
                                        <span className="text-xs font-bold text-primary">
                                          ₦{plan.amount.toLocaleString()}
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Buyer Information & Order Confirmation Email */}
        <Card className="border-border/80 bg-card shadow-soft">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              <CardTitle className="font-display text-xl">
                Your Details & Receipt Email
              </CardTitle>
            </div>
            <p className="text-xs text-ink-muted">
              We will send your order confirmation, digital payment receipt, and live tracking link to this email address.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="buyerEmail">
                Your email address <span className="text-danger">*</span>
              </Label>
              <Input
                id="buyerEmail"
                type="email"
                autoComplete="email"
                enterKeyHint="next"
                placeholder="you@example.com"
                {...form.register("buyerEmail")}
              />
              {form.formState.errors.buyerEmail && (
                <p role="alert" className="text-xs text-danger">
                  {form.formState.errors.buyerEmail.message}
                </p>
              )}
              {user ? (
                <p className="text-[11px] text-ink-muted">
                  Signed in as <strong className="text-ink">{user.email}</strong>. Order confirmation and private delivery updates will be sent here.
                </p>
              ) : (
                <p className="text-[11px] text-ink-muted">
                  No account needed. Your digital receipt and live tracking link (<span className="font-mono text-primary">/track/&lt;token&gt;</span>) will be delivered to this email.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">
              {isVtuProduct
                ? "Recipient Phone & Multi-Number Dispatch"
                : "Recipient & Delivery Details"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!isVtuProduct && (
              <SavedAddressSelector
                selectedAddressId={selectedAddressId}
                onSelectAddress={handleSelectSavedAddress}
                onClearSelection={handleClearSelectedAddress}
                pastOrders={pastOrders}
              />
            )}
            <div className={isVtuProduct ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"}>
              {!isVtuProduct && (
                <div className="space-y-1.5">
                  <Label htmlFor="recipientPhone">
                    Recipient phone (NG) *
                  </Label>
                  <Input
                    id="recipientPhone"
                    placeholder="08031234567"
                    {...form.register("recipientPhone")}
                  />
                  {form.formState.errors.recipientPhone && (
                    <p role="alert" className="text-xs text-danger">
                      {form.formState.errors.recipientPhone.message}
                    </p>
                  )}

                  {recentPhoneHistory.length > 0 && (
                    <div className="pt-1.5">
                      <p className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-ink-muted">
                        <Clock className="h-3 w-3 text-primary" />
                        <span>Sent to in the past (click to use):</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {recentPhoneHistory.map((item) => {
                          const isSelected = watchedPhone === item.phone;
                          return (
                            <button
                              key={item.phone}
                              type="button"
                              onClick={() => {
                                form.setValue("recipientPhone", item.phone, {
                                  shouldValidate: true,
                                });
                                if (item.name && !form.getValues("recipientName")) {
                                  form.setValue("recipientName", item.name);
                                }
                              }}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] transition ${isSelected
                                  ? "border-primary bg-primary/10 font-semibold text-primary"
                                  : "border-border bg-surface-subtle text-ink hover:border-primary/40"
                                }`}
                            >
                              <span className="font-mono">{item.phone}</span>
                              {item.name && (
                                <span className="text-ink-muted">
                                  • {item.name}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="recipientName">
                  Recipient name / label{" "}
                  <span className="font-normal text-ink-muted">(optional)</span>
                </Label>
                <Input
                  id="recipientName"
                  autoComplete="name"
                  enterKeyHint="next"
                  placeholder="e.g. Chidinma Eze (Optional)"
                  {...form.register("recipientName")}
                />
                {form.formState.errors.recipientName && (
                  <p role="alert" className="text-xs text-danger">
                    {form.formState.errors.recipientName.message}
                  </p>
                )}
              </div>
            </div>

            {isVtuProduct ? (
              <div className="space-y-3 rounded-xl border border-border bg-surface-subtle p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    <div>
                      <p className="text-xs font-semibold text-ink">
                        Bulk Top-Up for Multiple Numbers (Up to 50 numbers)
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Send the same {vtuType} amount to several numbers at once
                      </p>
                    </div>
                  </div>
                  <Checkbox
                    id="multiPhoneMode"
                    checked={multiPhoneMode}
                    onCheckedChange={(checked) =>
                      setMultiPhoneMode(Boolean(checked))
                    }
                  />
                </div>

                {multiPhoneMode && (
                  <div className="space-y-1.5 pt-2">
                    <Label htmlFor="extraPhones" className="text-xs">
                      Additional Nigerian phone numbers (comma or newline separated)
                    </Label>
                    <Textarea
                      id="extraPhones"
                      rows={3}
                      value={extraPhonesInput}
                      onChange={(e) => setExtraPhonesInput(e.target.value)}
                      placeholder="08166551496, 08023456789, 09051234567"
                    />
                    <p className="text-[11px] text-ink-muted">
                      Active recipients:{" "}
                      <strong className="text-ink">{recipientsCount}</strong>{" "}
                      number{recipientsCount === 1 ? "" : "s"} (max 50)
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="street">Street address</Label>
                  <Input
                    id="street"
                    autoComplete="street-address"
                    enterKeyHint="next"
                    placeholder="14 Admiralty Way"
                    {...form.register("street")}
                  />
                  {form.formState.errors.street && (
                    <p role="alert" className="text-xs text-danger">
                      {form.formState.errors.street.message}
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="area">Area / Neighbourhood</Label>
                    <Input
                      id="area"
                      enterKeyHint="next"
                      placeholder="Lekki Phase 1"
                      {...form.register("area")}
                    />
                    {form.formState.errors.area && (
                      <p role="alert" className="text-xs text-danger">
                        {form.formState.errors.area.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      autoComplete="address-level2"
                      enterKeyHint="next"
                      placeholder="Lagos"
                      {...form.register("city")}
                    />
                    {form.formState.errors.city && (
                      <p role="alert" className="text-xs text-danger">
                        {form.formState.errors.city.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="state">State</Label>
                    <Input
                      id="state"
                      autoComplete="address-level1"
                      enterKeyHint="next"
                      placeholder="Lagos"
                      {...form.register("state")}
                    />
                    {form.formState.errors.state && (
                      <p role="alert" className="text-xs text-danger">
                        {form.formState.errors.state.message}
                      </p>
                    )}
                  </div>
                </div>

                {/* Save Address Toggle for future orders */}
                <SaveAddressToggle
                  enabled={saveAddressEnabled}
                  onToggle={setSaveAddressEnabled}
                  label={addressLabel}
                  onLabelChange={setAddressLabel}
                  onSaveNow={handleSaveCurrentAddress}
                  canSaveNow={canSaveNow}
                />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-xl">
              Personal Touch
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {effectiveProduct?.allowPersonalization && (
              <div className="space-y-1.5 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                <Label htmlFor="personalizationText">
                  {effectiveProduct.personalizationLabel ||
                    "Custom text / name to print or engrave"}{" "}
                  (optional)
                </Label>
                <Input
                  id="personalizationText"
                  maxLength={200}
                  placeholder="e.g. Happy Birthday Adaobi"
                  value={personalizationText}
                  onChange={(e) => setPersonalizationText(e.target.value)}
                  className="bg-background"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="giftNote">
                {isVtuProduct
                  ? "SMS / Notification gift message (optional)"
                  : "Printed gift card note (optional)"}
              </Label>
              <Textarea
                id="giftNote"
                rows={3}
                maxLength={300}
                placeholder={
                  isVtuProduct
                    ? "Write a sweet message to accompany your airtime/data gift..."
                    : "Write a warm note to include inside the package..."
                }
                {...form.register("giftNote")}
              />
              {form.formState.errors.giftNote && (
                <p role="alert" className="text-xs text-danger">
                  {form.formState.errors.giftNote.message}
                </p>
              )}
            </div>

            {!isVtuProduct && (
              <>
                <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/30 p-3.5">
                  <Checkbox
                    id="isSurprise"
                    checked={Boolean(form.watch("isSurprise"))}
                    onCheckedChange={(checked) =>
                      form.setValue("isSurprise", Boolean(checked))
                    }
                  />
                  <div className="space-y-0.5">
                    <Label htmlFor="isSurprise" className="cursor-pointer font-medium">
                      Keep my identity hidden (Surprise / Mystery Gift)
                    </Label>
                    <p className="text-xs text-ink-muted">
                      We won&apos;t reveal your name on the gift card, packaging, or delivery coordination call.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="preferredDeliveryDate" className="text-xs font-medium">
                      Preferred delivery date (optional)
                    </Label>
                    <Input
                      id="preferredDeliveryDate"
                      type="date"
                      min={new Date().toISOString().split("T")[0]}
                      {...form.register("preferredDeliveryDate")}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="deliveryTimingNote" className="text-xs font-medium">
                      Preferred time / surprise note (optional)
                    </Label>
                    <Input
                      id="deliveryTimingNote"
                      maxLength={200}
                      placeholder="e.g. Birthday morning 9–11am, workplace drop-off"
                      {...form.register("deliveryTimingNote")}
                    />
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3.5">
                  <Checkbox
                    id="wrapping"
                    checked={wrapping}
                    onCheckedChange={(checked) => {
                      const nextVal = Boolean(checked);
                      form.setValue("wrapping", nextVal);
                      trackEvent("checkout_wrapping_toggled", {
                        productSlug,
                        wrapping: nextVal,
                      });
                    }}
                  />
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Label htmlFor="wrapping" className="cursor-pointer font-medium">
                        Add Blush & Gold luxury gift wrapping (+
                        <Money amountKobo={WRAPPING_FEE_KOBO} />)
                      </Label>
                      <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        Celebration Ready
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted">
                      Hand-wrapped in Lagos with satin ribbon, gold wax seal, and your printed keepsake card.
                    </p>
                  </div>
                </div>
              </>
            )}
              {!isVtuProduct && shippingZones.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <Label className="text-xs font-semibold text-ink">
                    Delivery Zone &amp; Shipping
                  </Label>
                  <div className="space-y-2">
                    {shippingZones.map((zone) => {
                      const isSelected = selectedShippingZone?.id === zone.id;
                      return (
                        <button
                          key={zone.id}
                          type="button"
                          onClick={() => setSelectedShippingZoneId(zone.id)}
                          className={`w-full rounded-xl border p-3 text-left transition-all ${
                            isSelected
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-border hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-ink">
                                {zone.name}
                                {zone.etaLabel ? ` (${zone.etaLabel})` : ""}
                              </p>
                              <p className="text-[11px] text-ink-muted">{zone.areas}</p>
                              {zone.deliveryNote && (
                                <p className="text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                  {zone.deliveryNote}
                                </p>
                              )}
                            </div>
                            <Money
                              amountKobo={zone.priceKobo}
                              className="shrink-0 text-xs font-bold text-ink"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="rounded-xl border border-border/70 bg-muted/40 p-3 space-y-1">
                    <p className="text-[11px] font-bold text-ink">
                      A note about delivery charges
                    </p>
                    <p className="text-[11px] leading-relaxed text-ink-muted">
                      {DELIVERY_CHARGES_NOTE}
                    </p>
                  </div>
                </div>
              )}
          </CardContent>
        </Card>
      </div>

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
                <p className="text-xs text-ink-muted">
                  {isVtuProduct
                    ? ` Instant VTU${selectedPlan && vtuType === "data" ? ` • ${selectedPlan.bill_item_identifier}` : ""}`
                    : `By ${effectiveProduct.vendorName}`}
                </p>
              </div>
              <Money
                amountKobo={unitPriceKobo}
                className="font-medium text-ink"
              />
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
                  <span>
                    Discount ({discountPreview.discountLabel ?? "Promo"})
                  </span>
                  <span>
                    -<Money amountKobo={discountPreview.discountKobo} />
                  </span>
                </div>
              )}
              {!isVtuProduct && vatCalc.giftVatKobo > 0 && (
                <div className="flex items-center justify-between text-ink-muted">
                  <span>VAT ({taxSettings?.vatRatePercent ?? 7.5}% on gift)</span>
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
                      Notifies the recipient by SMS with your name, gift
                      note, and gift card link.
                    </span>
                  </Label>
                </div>
              </div>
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
              <div className="space-y-2.5 rounded-xl border border-border bg-secondary/20 p-3 text-xs">
                <p className="font-semibold text-ink">Payment Method</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("gateway")}
                    className={`rounded-lg border px-2.5 py-2 text-left transition ${paymentMethod === "gateway"
                        ? "border-primary bg-primary/10 font-semibold text-primary"
                        : "border-border bg-background text-ink-muted"
                      }`}
                  >
                    <div>{getDefaultGatewayDisplayName()}</div>
                    <div className="text-[10px] opacity-80">Card / Bank / USSD</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("wallet")}
                    className={`rounded-lg border px-2.5 py-2 text-left transition ${paymentMethod === "wallet"
                        ? "border-primary bg-primary/10 font-semibold text-primary"
                        : "border-border bg-background text-ink-muted"
                      }`}
                  >
                    <div className="flex items-center gap-1">
                      <Wallet className="h-3 w-3" />
                      <span>Givvly Wallet</span>
                    </div>
                    <div className="text-[10px] opacity-80">
                      Bal: <Money amountKobo={walletSummary.availableBalanceKobo} />
                    </div>
                  </button>
                </div>

                {paymentMethod === "wallet" && (
                  <div className="space-y-2 pt-1">
                    {walletSummary.availableBalanceKobo < totalKobo && (
                      <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-700">
                        Your wallet balance ({formatNaira(walletSummary.availableBalanceKobo)}) is below the total.{" "}
                        <a
                          href="/wallet"
                          className="font-semibold underline"
                        >
                          Add money to Wallet →
                        </a>
                      </p>
                    )}
                    {walletSummary.security.hasPin ? (
                      <>
                        <label className="mb-1 block text-[11px] font-medium text-ink">
                          4-Digit Wallet PIN *
                        </label>
                        <Input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={walletPin}
                          onChange={(e) =>
                            setWalletPin(
                              e.target.value.replace(/\D/g, "").slice(0, 4)
                            )
                          }
                          placeholder="••••"
                          className="h-8 font-mono tracking-widest"
                        />
                      </>
                    ) : (
                      <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-700">
                        You have not set a 4-digit Wallet PIN yet. Visit{" "}
                        <a
                          href="/wallet"
                          className="font-semibold underline"
                        >
                          Givvly Wallet
                        </a>{" "}
                        to configure your PIN before paying with your wallet.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <Button
              type="submit"
              className="w-full gap-2 rounded-xl"
              size="lg"
              disabled={
                createOrderMutation.isPending || payWithWalletMutation.isPending
              }
            >
              {paymentMethod === "wallet" ? (
                <Wallet className="h-4 w-4" />
              ) : isVtuProduct ? (
                <Phone className="h-4 w-4" />
              ) : (
                <Gift className="h-4 w-4" />
              )}
              {createOrderMutation.isPending || payWithWalletMutation.isPending
                ? "Processing payment..."
                : paymentMethod === "wallet"
                  ? "Pay Instantly with Wallet"
                  : isVtuProduct
                    ? `Pay & Top-Up Now`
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

      <PaymentGatewayModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        order={createdOrder}
        paymentDetails={paymentDetails}
        onPaymentSuccess={handlePaymentSuccess}
      />
    </form>
  );
}
