import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { CustomGiftRequestForm } from "@/features/orders";

export const metadata: Metadata = {
  title: "Request a Custom Gift — Personalized Jotters, Mugs & Bespoke Boxes",
  description:
    "Order a customized jotter, engraved mug, or bespoke gift package tailored to your recipient and budget. Delivered across Nigeria.",
};

export default function CustomGiftRequestPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
        <Link href="/gifts">
          <ArrowLeft className="h-4 w-4" />
          Back to gift catalog
        </Link>
      </Button>

      <PageHeader
        title="Request a Custom Gift"
        description="Looking for a customized birthday jotter, engraved mug, or something special not in our catalog? Tell us what you have in mind and we will source, personalize, wrap, and deliver it."
      />

      <CustomGiftRequestForm />
    </main>
  );
}
