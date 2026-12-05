"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Loader2,
  Package,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Money } from "@/components/shared/Money";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { deleteMediaFile, uploadMediaFile } from "@/features/events/api";
import {
  fetchPublicOrderPayment,
  initializePublicOrderGatewayPayment,
  submitManualBankTransfer,
  verifyOrderPayment,
} from "../api";

export function PublicOrderPaymentView({ token }: { token: string }) {
  const searchParams = useSearchParams();
  const gatewayStatus = searchParams.get("status")?.toLowerCase() ?? "";
  const hasGatewayRef = Boolean(
    searchParams.get("payment_ref") ||
      searchParams.get("tx_ref") ||
      searchParams.get("reference") ||
      searchParams.get("transaction_id")
  );
  const wasGatewayCancelled =
    gatewayStatus === "cancelled" || gatewayStatus === "failed";

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["public-order-payment", token],
    queryFn: () => fetchPublicOrderPayment(token),
    retry: 1,
  });

  const [isVerifyingReturn, setIsVerifyingReturn] = useState(false);
  const verifiedReturnRef = useRef(false);

  useEffect(() => {
    const orderId = data?.order?.id;
    const orderStatus = data?.order?.status;
    if (
      !orderId ||
      verifiedReturnRef.current ||
      wasGatewayCancelled ||
      !hasGatewayRef
    ) {
      return;
    }
    if (
      orderStatus === "CONFIRMED" ||
      orderStatus === "PACKED" ||
      orderStatus === "SHIPPED" ||
      orderStatus === "DELIVERED"
    ) {
      return;
    }

    verifiedReturnRef.current = true;
    setIsVerifyingReturn(true);
    verifyOrderPayment(orderId)
      .then(async (res) => {
        await refetch();
        if (res.verified || res.status === "CONFIRMED") {
          toast.success("Payment verified! Your order is confirmed.");
        }
      })
      .catch(() => {
        // Ignore; user can retry payment if still pending
      })
      .finally(() => {
        setIsVerifyingReturn(false);
      });
  }, [data?.order?.id, data?.order?.status, hasGatewayRef, wasGatewayCancelled, refetch]);
console.log({data, isLoading, error})
  const [paymentTab, setPaymentTab] = useState<"GATEWAY" | "BANK_TRANSFER">("GATEWAY");
  const [isInitializingGateway, setIsInitializingGateway] = useState(false);
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState(false);
  const [senderName, setSenderName] = useState("");
  const [bankReference, setBankReference] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofMediaId, setProofMediaId] = useState<string | undefined>(undefined);
  const [proofPreviewUrl, setProofPreviewUrl] = useState("");
  const [isUploadingProof, setIsUploadingProof] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [transferNote, setTransferNote] = useState("");
  const [copiedAccount, setCopiedAccount] = useState(false);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-sm text-muted-foreground gap-2">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
        <span>Loading order payment details...</span>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card className="border-border/80">
        <CardContent className="py-12 text-center space-y-3">
          <p className="font-heading text-lg font-semibold text-foreground">
            Payment link not found
          </p>
          <p className="text-xs text-muted-foreground">
            {error instanceof Error
              ? error.message
              : "Please verify the link you received or contact our support team."}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            className="rounded-full"
          >
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { order, payment, officialBankAccount } = data;
  const isPaid =
    order.status === "CONFIRMED" ||
    order.status === "PACKED" ||
    order.status === "SHIPPED" ||
    order.status === "DELIVERED";
  const isPendingBankVerification =
    !isPaid &&
    payment?.provider === "BANK_TRANSFER" &&
    payment?.status === "PENDING";

  const hasOfficialBank = Boolean(
    officialBankAccount?.bankName && officialBankAccount?.accountNumber
  );

  const handlePayGateway = async () => {
    setIsInitializingGateway(true);
    try {
      const res = await initializePublicOrderGatewayPayment(token);
      if (res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
      } else {
        toast.error("Could not initialize gateway checkout.");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not initialize payment"
      );
    } finally {
      setIsInitializingGateway(false);
    }
  };

  const handleSelectProofFile = async (file: File) => {
    const objectUrl = URL.createObjectURL(file);
    setProofPreviewUrl(objectUrl);
    setIsUploadingProof(true);
    setUploadProgress(10);
    try {
      const uploaded = await uploadMediaFile(file, "PRODUCT", (pct) =>
        setUploadProgress(pct)
      );
      setProofUrl(uploaded.url);
      setProofMediaId(uploaded.mediaId);
      toast.success("Receipt screenshot uploaded");
    } catch (err) {
      setProofPreviewUrl("");
      setProofUrl("");
      toast.error(
        err instanceof Error ? err.message : "Could not upload receipt screenshot"
      );
    } finally {
      setIsUploadingProof(false);
    }
  };

  const handleSubmitBankTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName.trim()) {
      toast.error("Please enter the sender account name.");
      return;
    }
    if (!bankReference.trim() && !proofUrl) {
      toast.error(
        "Please enter a transfer reference or upload a screenshot of your receipt."
      );
      return;
    }
    setIsSubmittingTransfer(true);
    try {
      const res = await submitManualBankTransfer(token, {
        senderName: senderName.trim(),
        bankReference: bankReference.trim() || undefined,
        proofUrl: proofUrl || undefined,
        note: transferNote.trim() || undefined,
      });
      toast.success(res.message);
      await refetch();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not submit bank transfer details"
      );
    } finally {
      setIsSubmittingTransfer(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Payment Action */}
      <div className="space-y-6 lg:col-span-7">
        {isPaid ? (
          <Card className="border-emerald-500/30 bg-emerald-500/5">
            <CardContent className="flex flex-col items-center py-10 text-center space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="font-heading text-xl font-bold text-foreground">
                Payment Confirmed
              </h2>
              <p className="text-xs text-muted-foreground max-w-md">
                Order #{order.number} has been paid and confirmed. You can track delivery progress anytime.
              </p>
              <Button asChild className="rounded-full">
                <Link href={`/track/${encodeURIComponent(order.trackingToken)}`}>
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Track Order
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : isPendingBankVerification ? (
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardContent className="flex flex-col items-center py-10 text-center space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600">
                <Clock className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h2 className="font-heading text-xl font-bold text-foreground">
                  Bank Transfer Submitted — Pending Verification
                </h2>
                <p className="text-xs text-muted-foreground max-w-md">
                  We&apos;ve received your transfer details for Order #{order.number}. Our finance team will verify the inflow and confirm your order shortly.
                </p>
              </div>
              {(() => {
                const sub = (payment?.metadata as any)?.transferSubmission;
                if (!sub) return null;
                return (
                  <div className="w-full max-w-md rounded-xl border border-border/80 bg-background p-4 text-left text-xs space-y-1.5">
                    {sub.senderName && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Sender</span>
                        <span className="font-semibold">{sub.senderName}</span>
                      </div>
                    )}
                    {sub.bankReference && (
                      <div className="flex justify-between gap-2">
                        <span className="text-muted-foreground">Reference</span>
                        <span className="font-mono font-semibold">{sub.bankReference}</span>
                      </div>
                    )}
                    {sub.proofUrl && (
                      <div className="pt-2">
                        <img
                          src={sub.proofUrl}
                          alt="Uploaded transfer receipt"
                          className="max-h-40 w-full rounded-lg object-contain border border-border/60"
                        />
                      </div>
                    )}
                  </div>
                );
              })()}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Button asChild className="rounded-full">
                  <Link href={`/track/${encodeURIComponent(order.trackingToken)}`}>
                    <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                    Track Order
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-xl">
                Choose Payment Method
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {isVerifyingReturn && (
                <div className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3.5 text-xs text-primary">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  <span>Verifying your gateway payment...</span>
                </div>
              )}

              {wasGatewayCancelled && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs">
                  <Clock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-foreground">
                      Gateway payment was cancelled
                    </p>
                    <p className="text-muted-foreground">
                      No charge was completed. You can try paying online again or switch to Official Bank Transfer below.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setPaymentTab("GATEWAY")}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                    paymentTab === "GATEWAY"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <CreditCard className="h-4 w-4" />
                  Pay Online (Gateway)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentTab("BANK_TRANSFER")}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-semibold transition-colors ${
                    paymentTab === "BANK_TRANSFER"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  Official Bank Transfer
                </button>
              </div>

              {paymentTab === "GATEWAY" ? (
                <div className="space-y-4 rounded-xl border border-border/80 bg-muted/20 p-5">
                  <p className="text-xs text-muted-foreground">
                    Pay securely with your debit card, bank transfer, or USSD via our payment gateway for instant order confirmation.
                  </p>
                  <Button
                    type="button"
                    size="lg"
                    onClick={handlePayGateway}
                    disabled={isInitializingGateway}
                    className="w-full rounded-full"
                  >
                    {isInitializingGateway ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Redirecting to Gateway...
                      </>
                    ) : (
                      <>
                        Pay <Money amountKobo={order.totalKobo} className="mx-1" /> Now
                      </>
                    )}
                  </Button>
                  <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                    Secured online checkout
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-primary/25 bg-primary/5 p-4 space-y-2.5 text-xs">
                    <p className="font-semibold text-foreground">
                      Transfer Exact Amount to Givvly Official Account
                    </p>
                    {hasOfficialBank ? (
                      <div className="space-y-1.5">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Bank Name</span>
                          <span className="font-semibold">{officialBankAccount.bankName}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Account Number</span>
                          <span className="inline-flex items-center gap-1.5 font-mono font-bold text-sm">
                            {officialBankAccount.accountNumber}
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(
                                  officialBankAccount.accountNumber
                                );
                                setCopiedAccount(true);
                                setTimeout(() => setCopiedAccount(false), 2000);
                                toast.success("Account number copied");
                              }}
                              className="text-primary hover:opacity-80"
                              aria-label="Copy account number"
                            >
                              {copiedAccount ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Account Name</span>
                          <span className="font-semibold">{officialBankAccount.accountName}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Amount</span>
                          <Money amountKobo={order.totalKobo} className="font-bold text-primary" />
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Narration / Reference</span>
                          <span className="font-mono font-semibold">{order.number}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-muted-foreground">
                        Official bank details have not been configured yet. Please use Pay Online or contact support for transfer details.
                      </p>
                    )}
                  </div>

                  <form onSubmit={handleSubmitBankTransfer} className="space-y-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="bt-sender" className="text-xs">
                        Sender Account Name *
                      </Label>
                      <Input
                        id="bt-sender"
                        required
                        placeholder="Name on the bank account you transferred from"
                        value={senderName}
                        onChange={(e) => setSenderName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="bt-ref" className="text-xs">
                        Transfer Reference / Session ID (if no screenshot)
                      </Label>
                      <Input
                        id="bt-ref"
                        placeholder="e.g. NIP/000013... or bank transaction ref"
                        value={bankReference}
                        onChange={(e) => setBankReference(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">
                        Or Upload Receipt Screenshot
                      </Label>
                      <FileDropzone
                        allowVideo={false}
                        previewUrl={proofPreviewUrl || proofUrl || undefined}
                        previewKind="IMAGE"
                        label="Tap or drag to upload transfer receipt screenshot"
                        isUploading={isUploadingProof}
                        uploadProgress={uploadProgress}
                        onSelectFile={handleSelectProofFile}
                        onRemove={() => {
                          if (proofMediaId) {
                            void deleteMediaFile(proofMediaId).catch(() => {});
                          }
                          setProofMediaId(undefined);
                          setProofPreviewUrl("");
                          setProofUrl("");
                          setUploadProgress(0);
                        }}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="bt-note" className="text-xs">
                        Additional Note (Optional)
                      </Label>
                      <Textarea
                        id="bt-note"
                        rows={2}
                        placeholder="Any helpful note for our verification team"
                        value={transferNote}
                        onChange={(e) => setTransferNote(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      disabled={isSubmittingTransfer}
                      className="w-full rounded-full"
                    >
                      {isSubmittingTransfer
                        ? "Submitting..."
                        : "I Have Made the Transfer — Submit for Verification"}
                    </Button>
                  </form>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right: Order Summary */}
      <div className="lg:col-span-5">
        <Card>
          <CardHeader className="border-b border-border/50 pb-3">
            <CardTitle className="font-heading text-base flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              Order #{order.number}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs">
            <div className="space-y-2">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2">
                  <span className="text-foreground font-medium">
                    {item.qty} × {item.title}
                  </span>
                  <Money
                    amountKobo={item.unitPriceKobo * item.qty}
                    className="font-semibold shrink-0"
                  />
                </div>
              ))}
            </div>

            <div className="border-t border-border/60 pt-3 space-y-1.5">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <Money amountKobo={order.subtotalKobo} />
              </div>
              {order.discountKobo > 0 && (
                <div className="flex justify-between text-emerald-600">
                  <span>Discount</span>
                  <span>
                    -<Money amountKobo={order.discountKobo} />
                  </span>
                </div>
              )}
              {order.vatKobo > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>VAT (7.5%)</span>
                  <Money amountKobo={order.vatKobo} />
                </div>
              )}
              <div className="flex justify-between text-muted-foreground">
                <span>Delivery{order.shippingZoneName ? ` (${order.shippingZoneName})` : ""}</span>
                <Money amountKobo={order.deliveryFeeKobo} />
              </div>
              <div className="flex justify-between border-t border-border/60 pt-2 text-sm font-bold text-foreground">
                <span>Total Due</span>
                <Money amountKobo={order.totalKobo} className="text-primary" />
              </div>
            </div>

            <div className="border-t border-border/60 pt-3 space-y-1 text-muted-foreground">
              <p className="font-semibold text-foreground">Delivery To</p>
              <p>{order.recipientName}</p>
              {order.recipientPhone && <p>{order.recipientPhone}</p>}
              {order.address && (
                <p>
                  {[
                    order.address.street,
                    order.address.area,
                    order.address.city,
                    order.address.state,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
