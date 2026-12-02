"use client";

import * as React from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { formatNaira } from "@/lib/format";
import { cn } from "@/lib/cn";
import { useWalletSummary } from "../hooks/useWallet";

export interface WalletBalancePillProps {
  className?: string;
}

export function WalletBalancePill({ className }: WalletBalancePillProps) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  const { data: wallet } = useWalletSummary(1, 1);

  const balanceLabel =
    mounted && wallet
      ? formatNaira(wallet.availableBalanceKobo)
      : "Wallet";

  return (
    <Link
      href="/wallet"
      aria-label={`Open Givvly Wallet (${balanceLabel})`}
      title="Open Givvly Wallet"
      className={cn(
        "inline-flex shrink-0 whitespace-nowrap items-center gap-1 sm:gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-2 py-1 text-[11px] sm:px-2.5 sm:py-1.5 sm:text-xs font-semibold text-primary transition-all duration-200 hover:border-primary/60 hover:bg-primary/10 shadow-2xs",
        className
      )}
    >
      <Wallet className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
      <span className="font-mono tracking-tight">{balanceLabel}</span>
    </Link>
  );
}
