import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/PageHeader";
import { PublicOrderPaymentView } from "@/features/orders";

export const metadata: Metadata = {
  title: "Complete Order Payment — Givvly",
  description:
    "Review your Givvly gift order and complete payment securely online or via official bank transfer.",
};

export default async function PublicOrderPaymentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title="Complete Your Order Payment"
        description="Review your order breakdown and pay securely via our payment gateway or direct bank transfer."
      />

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-[24px] border border-border bg-muted/50" />
        }
      >
        <PublicOrderPaymentView token={token} />
      </Suspense>
    </main>
  );
}
