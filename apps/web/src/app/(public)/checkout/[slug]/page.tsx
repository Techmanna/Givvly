import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { CheckoutForm } from "@/features/orders";

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://givvly.store").replace(
  /\/$/,
  ""
);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const lower = slug.toLowerCase();

  if (lower === "airtime" || lower === "billspot-vtu-airtime-gift") {
    const canonicalUrl = `${siteUrl}/checkout/airtime`;
    const title = "Buy & Send Instant Airtime Online (MTN, Airtel, Glo, T2mobile)";
    const description =
      "Send instant Nigerian mobile airtime top-up to MTN, Airtel, Glo, or T2mobile numbers. Gift a single number or bulk top-up up to 50 recipients at once on Givvly.";
    return {
      title,
      description,
      keywords: [
        "buy airtime online Nigeria",
        "send airtime gift",
        "MTN airtime top up",
        "Airtel airtime Nigeria",
        "Glo airtime",
        "bulk airtime Nigeria",
        "Givvly VTU",
      ],
      alternates: { canonical: canonicalUrl },
      robots: { index: true, follow: true },
      openGraph: {
        title: `${title} | Givvly`,
        description,
        url: canonicalUrl,
        type: "website",
        siteName: "Givvly",
        images: [
          {
            url: `${siteUrl}/images/og-preview.jpg`,
            width: 1024,
            height: 614,
            alt: "Givvly Instant Airtime Gift",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | Givvly`,
        description,
        images: [`${siteUrl}/images/og-preview.jpg`],
      },
    };
  }

  if (lower === "data" || lower === "billspot-vtu-data-bundle-gift") {
    const canonicalUrl = `${siteUrl}/checkout/data`;
    const title = "Buy & Gift Mobile Data Bundles Online (MTN, Airtel, Glo, T2mobile)";
    const description =
      "Send instant Nigerian mobile data bundles (110MB to 1.5TB) across MTN, Airtel, Glo, and T2mobile. Top up one number or bulk-send to up to 50 numbers on Givvly.";
    return {
      title,
      description,
      keywords: [
        "buy data bundle Nigeria",
        "gift mobile data",
        "MTN data plans",
        "Airtel data bundle",
        "Glo data plan",
        "bulk data Nigeria",
        "Givvly VTU",
      ],
      alternates: { canonical: canonicalUrl },
      robots: { index: true, follow: true },
      openGraph: {
        title: `${title} | Givvly`,
        description,
        url: canonicalUrl,
        type: "website",
        siteName: "Givvly",
        images: [
          {
            url: `${siteUrl}/images/og-preview.jpg`,
            width: 1024,
            height: 614,
            alt: "Givvly Instant Mobile Data Gift",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: `${title} | Givvly`,
        description,
        images: [`${siteUrl}/images/og-preview.jpg`],
      },
    };
  }

  return {
    title: "Direct Gift Checkout",
    description: "Complete your gift order securely on Givvly.",
    robots: { index: false, follow: false },
  };
}

export default async function DirectCheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ event?: string }>;
}) {
  const { slug } = await params;
  const { event } = (await searchParams) ?? {};
  const lower = slug.toLowerCase();
  const eventQuery = event ? `?event=${encodeURIComponent(event)}` : "";

  if (lower === "billspot-vtu-data-bundle-gift") {
    redirect(`/checkout/data${eventQuery}`);
  }
  if (lower === "billspot-vtu-airtime-gift") {
    redirect(`/checkout/airtime${eventQuery}`);
  }

  const isVtuRoute = lower === "airtime" || lower === "data";
  const backHref = event
    ? `/e/${encodeURIComponent(event)}`
    : isVtuRoute
      ? `/digital${eventQuery}`
      : `/gifts/${encodeURIComponent(slug)}`;
  const backLabel = event
    ? "Back to celebration"
    : isVtuRoute
      ? "Back to digital gifts"
      : "Back to product";

  const vtuStructuredData = isVtuRoute
    ? {
        "@context": "https://schema.org",
        "@type": "Service",
        name:
          lower === "data"
            ? "Givvly Instant Mobile Data Bundle Gift"
            : "Givvly Instant Airtime Top-Up Gift",
        description:
          lower === "data"
            ? "Instant Nigerian mobile data bundle delivery for MTN, Airtel, Glo, and T2mobile (single or up to 50 numbers)."
            : "Instant Nigerian mobile airtime top-up delivery for MTN, Airtel, Glo, and T2mobile (single or up to 50 numbers).",
        provider: {
          "@type": "Organization",
          name: "Givvly",
          url: siteUrl,
        },
        areaServed: {
          "@type": "Country",
          name: "Nigeria",
        },
        url: `${siteUrl}/checkout/${lower}`,
      }
    : null;

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      {vtuStructuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(vtuStructuredData),
          }}
        />
      )}

      <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
        <Link href={backHref}>
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </Link>
      </Button>

      <PageHeader
        title={
          lower === "data"
            ? "Gift Mobile Data Bundle"
            : lower === "airtime"
              ? "Send Instant Airtime Gift"
              : "Send Gift Directly"
        }
        description={
          isVtuRoute
            ? "Choose a Nigerian network provider and send instant airtime or data to one or up to 50 phone numbers."
            : "Enter recipient details in Nigeria. We will send an SMS tracking link once dispatched."
        }
      />

      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-[24px] border border-border bg-muted/50" />
        }
      >
        <CheckoutForm productSlug={slug} />
      </Suspense>
    </main>
  );
}
