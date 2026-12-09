import type { MetadataRoute } from "next";
import { api } from "@/lib/api-client";
import type { CatalogProduct, EventSummary } from "@givvly/contracts";

export const revalidate = 300; // Refresh dynamic product & celebration URLs every 5 minutes

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "https://givvly.store"
  ).replace(/\/$/, "");

  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/celebrations`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/gifts`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/checkout/airtime`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/checkout/data`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${siteUrl}/help`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/signup`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/login`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.3,
    },
  ];

  let products: CatalogProduct[] = [];
  let events: EventSummary[] = [];

  try {
    const [prodRes, evtRes] = await Promise.allSettled([
      api<CatalogProduct[]>("/catalog/products?limit=200", {
        next: { revalidate: 300 },
      }),
      api<EventSummary[] | { events?: EventSummary[] }>(
        "/public/events?limit=100",
        { next: { revalidate: 300 } }
      ),
    ]);

    if (prodRes.status === "fulfilled" && Array.isArray(prodRes.value)) {
      products = prodRes.value;
    }
    if (evtRes.status === "fulfilled") {
      const val = evtRes.value;
      events = Array.isArray(val) ? val : (val?.events ?? []);
    }
  } catch {
    // Fall back to static routes if API is unreachable during build
  }

  const productRoutes: MetadataRoute.Sitemap = products
    .filter((p) => Boolean(p?.slug))
    .map((p) => ({
      url: `${siteUrl}/gifts/${encodeURIComponent(p.slug)}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  const eventRoutes: MetadataRoute.Sitemap = events
    .filter((e) => Boolean(e?.slug))
    .map((e) => ({
      url: `${siteUrl}/e/${encodeURIComponent(e.slug)}`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 0.8,
    }));

  return [...staticRoutes, ...productRoutes, ...eventRoutes];
}
