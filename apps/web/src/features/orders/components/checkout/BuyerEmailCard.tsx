"use client";

import * as React from "react";
import { Mail } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CheckoutFormHandle } from "./checkout-types";

interface BuyerEmailCardProps {
  form: CheckoutFormHandle;
  userEmail?: string | null;
  isVtuProduct: boolean;
  showEmailEditor: boolean;
  setShowEmailEditor: (show: boolean) => void;
}

export function BuyerEmailCard({
  form,
  userEmail,
  isVtuProduct,
  showEmailEditor,
  setShowEmailEditor,
}: BuyerEmailCardProps) {
  if (isVtuProduct && userEmail && !showEmailEditor) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card px-4 py-3 text-xs shadow-2xs">
        <div className="flex items-center gap-2 text-ink-muted">
          <Mail className="h-4 w-4 text-primary shrink-0" />
          <span>
            Receipt &amp; updates will be sent to{" "}
            <strong className="text-ink">
              {form.watch("buyerEmail") || userEmail}
            </strong>
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowEmailEditor(true)}
          className="font-medium text-primary hover:underline"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <Card className="border-border/80 bg-card shadow-soft">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            <CardTitle className="font-display text-xl">
              Your Details &amp; Receipt Email
            </CardTitle>
          </div>
          {isVtuProduct && userEmail && (
            <button
              type="button"
              onClick={() => setShowEmailEditor(false)}
              className="text-xs font-medium text-primary hover:underline"
            >
              Done
            </button>
          )}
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
          {userEmail ? (
            <p className="text-[11px] text-ink-muted">
              Signed in as <strong className="text-ink">{userEmail}</strong>. Order confirmation and private delivery updates will be sent here.
            </p>
          ) : (
            <p className="text-[11px] text-ink-muted">
              No account needed. Your digital receipt and live tracking link (<span className="font-mono text-primary">/track/&lt;token&gt;</span>) will be delivered to this email.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
