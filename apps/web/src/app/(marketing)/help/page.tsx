import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/PageHeader";
import { HelpFaqAccordion, type FaqItem } from "./HelpFaqAccordion";

export const metadata: Metadata = {
  title: "Help Center & FAQ — Registries, Cash Payouts & Gifting",
  description:
    "Find clear answers on creating wedding registries, receiving Naira cash payouts at 07:00 WAT, diaspora payments (USD, GBP, EUR), pooled funds, and physical gift delivery.",
  openGraph: {
    title: "Help Center & FAQ — Givvly",
    description:
      "Frequently asked questions about Givvly's registries, cash gifts, diaspora payments, and delivery across Nigeria.",
    images: [
      {
        url: "/images/og-preview.jpg",
        width: 1024,
        height: 614,
        alt: "Givvly Help Center & FAQ",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Help Center & FAQ — Givvly",
    description:
      "Find answers on wedding registries, 07:00 WAT cash payouts, and diaspora gifting.",
    images: ["/images/og-preview.jpg"],
  },
};

const FAQS: FaqItem[] = [
  {
    question: "Can I customise my gift box?",
    answer:
      "Yes! Every gift box can be made personal. Choose the items you want, add a handwritten-style note, and pick packaging that suits the occasion, whether it's a birthday, anniversary, wedding, or just because. Tell us who it's for and what they love, and we'll help you build something that feels like you.",
  },
  {
    question: "Can you deliver gifts on behalf of someone?",
    answer:
      "Absolutely. Add the recipient's details and your personal message at checkout, and we'll deliver the gift for you. You can send it with your name on it, or keep things mysterious. It works even if you're in a different city or country from the person you're gifting.",
  },
  {
    question: "Do you offer surprise deliveries?",
    answer:
      "Yes, surprises are what we do best. We can keep the sender's identity hidden, coordinate delivery to a time that works for the recipient (a workplace drop-off, a birthday morning), and make sure the gift arrives without spoiling the moment. Just tell us the details when you order.",
  },
  {
    question: "Can I work with a specific budget?",
    answer:
      "Of course. Tell us how much you'd like to spend and we'll show you thoughtful options that fit. Great gifts aren't about the price tag, and we'll help you get the most heart out of whatever you set aside.",
  },
  {
    question: "How early should I place an order?",
    answer:
      "We recommend ordering at least a few days ahead, and earlier for customised boxes or peak seasons like Valentine's, Christmas, and wedding season. Ordering early gives us time to personalise, package, and deliver with care. Need something last-minute? Reach out and we'll do our best to make it happen.",
  },
  {
    question: "Do you handle events?",
    answer:
      "Yes! Whether it's a birthday, wedding, baby shower, corporate celebration, or a group gift for someone special, Givvly can help you plan and deliver the gifting side. Guests can contribute gifts, messages, and more, and we take care of the details so you can enjoy the celebration.",
  },
  {
    question: "What is Givvly and how does it work?",
    answer:
      "Givvly is Nigeria's premier events-first gifting and registry platform. Hosts create customized celebration websites for weddings, milestone birthdays, baby showers, and send-forths. Guests can view the love story, RSVP, contribute cash gifts in Naira or foreign currencies, fund group items, or purchase curated physical keepsakes that are delivered directly to the celebrant.",
  },
  {
    question: "When and how do cash gifts arrive in my Nigerian bank account?",
    answer:
      "All cash gifts are automatically settled to your verified Nigerian bank account every morning at 07:00 WAT (Africa/Lagos) via Paystack. There is no manual withdrawal fee or delay—your funds land securely and punctually.",
  },
  {
    question: "Can guests abroad in the UK, US, Canada, or Europe send gifts?",
    answer:
      "Yes! Diaspora guests can easily contribute using international debit or credit cards (Visa and Mastercard). On the give screen, guests can preview real-time approximate conversions in USD ($), GBP (£), and EUR (€). Transactions are processed securely by Paystack and settled in Nigerian Naira (NGN) to the celebrant.",
  },
  {
    question: "How do group gift pools and honeymoon funds work?",
    answer:
      "Hosts can create pooled funds for high-ticket items—such as a dream honeymoon, a new home appliance, or a master bedroom makeover. Multiple guests can contribute any amount towards the target. Once the pool is funded, the money settles directly into the celebrant's verified bank account.",
  },
  {
    question: "How does physical gift registry and delivery work in Nigeria?",
    answer:
      "Celebrants can select luxury items, bespoke hampers, and kitchenware from verified Nigerian vendors. When a guest purchases a physical gift, Givvly coordinates with the merchant for premium packaging, custom gift cards, and insured doorstep delivery across major Nigerian cities including Lagos, Abuja, and Port Harcourt.",
  },
  {
    question: "Can guests gift mobile airtime or data bundles on Givvly?",
    answer:
      "Yes! Givvly provides instant VTU airtime and mobile data gifting for all major Nigerian networks—MTN, Airtel, Glo, and 9mobile/T2Mobile. It is an instant, thoughtful gift that delivers value straight to the recipient's phone number.",
  },
  {
    question: "How does Givvly protect my privacy and financial security?",
    answer:
      "Givvly adheres strictly to the Nigeria Data Protection Act (NDPA) and PCI-DSS compliance standards through Paystack. We never store full bank credentials or card numbers. Event hosts can also password-protect their events with private access codes, and guests can choose to give completely anonymously on public feeds.",
  },
  {
    question: "What is the Wall of Love?",
    answer:
      "The Wall of Love is a digital guestbook attached to each celebration. Friends and family can leave heartfelt prayers, memorable stories, and congratulatory photos. After the event, hosts can cherish these messages forever or export them into a commemorative keepsake.",
  },
];

export default function HelpCenterPage() {
  const faqStructuredData = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqStructuredData),
        }}
      />

      <PageHeader
        title="Help & Concierge Support"
        description="Answers to common questions about cash gifts, daily bank payouts, diaspora payments, and gift deliveries."
      />

      <HelpFaqAccordion faqs={FAQS} />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/5 p-5">
        <div className="space-y-1">
          <h2 className="font-heading text-base font-semibold text-foreground">
            Need a customized jotter, mug, or bespoke gift?
          </h2>
          <p className="text-xs text-muted-foreground">
            Tell our gifting concierge what you want printed or sourced and we&apos;ll send you a quote.
          </p>
        </div>
        <Link
          href="/gifts/custom"
          className="inline-flex items-center rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm hover:opacity-95 shrink-0"
        >
          Request a Custom Gift
        </Link>
      </div>
    </div>
  );
}
