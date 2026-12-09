"use client";

import * as React from "react";
import { Wallet } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Money } from "@/components/shared/Money";
import { formatNaira } from "@/lib/format";
import { getDefaultGatewayDisplayName } from "@/features/gifts/monnify";
import type { useWalletSummary } from "@/features/wallet";

type WalletSummaryData = NonNullable<ReturnType<typeof useWalletSummary>["data"]>;

interface PaymentMethodSelectorProps {
  walletSummary: WalletSummaryData;
  totalKobo: number;
  paymentMethod: "gateway" | "wallet";
  setPaymentMethod: (method: "gateway" | "wallet") => void;
  walletPin: string;
  setWalletPin: (pin: string) => void;
}

export function PaymentMethodSelector({
  walletSummary,
  totalKobo,
  paymentMethod,
  setPaymentMethod,
  walletPin,
  setWalletPin,
}: PaymentMethodSelectorProps) {
  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-secondary/20 p-3 text-xs">
      <p className="font-semibold text-ink">Payment Method</p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setPaymentMethod("gateway")}
          className={`rounded-lg border px-2.5 py-2 text-left transition ${
            paymentMethod === "gateway"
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
          className={`rounded-lg border px-2.5 py-2 text-left transition ${
            paymentMethod === "wallet"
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
              <a href="/wallet" className="font-semibold underline">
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
                  setWalletPin(e.target.value.replace(/\D/g, "").slice(0, 4))
                }
                placeholder="••••"
                className="h-8 font-mono tracking-widest"
              />
            </>
          ) : (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-700">
              You have not set a 4-digit Wallet PIN yet. Visit{" "}
              <a href="/wallet" className="font-semibold underline">
                Givvly Wallet
              </a>{" "}
              to configure your PIN before paying with your wallet.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
