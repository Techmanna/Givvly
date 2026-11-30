"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { isVideoMediaUrl } from "@/features/events/api";
import { cn } from "@/lib/cn";
import type { CatalogProduct } from "../types";

export type ProductGalleryProps = {
  product: CatalogProduct;
};

export function ProductGallery({ product }: ProductGalleryProps) {
  const mediaList = React.useMemo(() => {
    const raw =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images
        : product.imageUrl
          ? [product.imageUrl]
          : [];
    return Array.from(new Set(raw.filter(Boolean)));
  }, [product.images, product.imageUrl]);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [failedUrls, setFailedUrls] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    setActiveIndex(0);
    setFailedUrls({});
  }, [product.id]);

  const safeIndex =
    mediaList.length > 0 ? Math.min(activeIndex, mediaList.length - 1) : 0;
  const activeUrl = mediaList[safeIndex];
  const hasActiveMedia = Boolean(activeUrl && !failedUrls[activeUrl]);
  const isActiveVideo = activeUrl ? isVideoMediaUrl(activeUrl) : false;

  if (!hasActiveMedia || !activeUrl) {
    return (
      <div className="flex min-h-72 sm:min-h-80 flex-col items-center justify-center rounded-2xl border border-border bg-accent/10 p-8 text-center">
        <Badge variant="outline" className="mb-3">
          {product.category}
        </Badge>
        <h2 className="font-heading text-2xl font-bold text-foreground">
          {product.name}
        </h2>
        <p className="mt-2 text-xs text-muted-foreground">
          Curated and fulfilled by {product.vendorName}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="group relative aspect-square sm:aspect-[4/3] min-h-80 sm:min-h-96 w-full overflow-hidden rounded-2xl border border-border/80 bg-muted/20 shadow-soft">
        {isActiveVideo ? (
          <video
            key={activeUrl}
            src={activeUrl}
            controls
            playsInline
            className="h-full w-full bg-black object-contain"
          />
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={activeUrl}
            alt={`${product.name} — view ${safeIndex + 1}`}
            onError={() =>
              setFailedUrls((prev) => ({ ...prev, [activeUrl]: true }))
            }
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-102"
          />
        )}

        <div className="absolute top-4 left-4 z-10">
          <Badge
            variant={product.isCombo ? "default" : "outline"}
            className={
              product.isCombo
                ? "bg-[#D4A959] text-white border-none shadow-sm"
                : "bg-background/90 backdrop-blur-md"
            }
          >
            {product.isCombo ? "Curated Hamper" : product.category}
          </Badge>
        </div>

        {mediaList.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous media"
              onClick={() =>
                setActiveIndex((prev) =>
                  prev === 0 ? mediaList.length - 1 : prev - 1
                )
              }
              className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-border/70 bg-background/85 p-1.5 text-foreground shadow-sm backdrop-blur-sm transition hover:bg-background"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next media"
              onClick={() =>
                setActiveIndex((prev) =>
                  prev === mediaList.length - 1 ? 0 : prev + 1
                )
              }
              className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full border border-border/70 bg-background/85 p-1.5 text-foreground shadow-sm backdrop-blur-sm transition hover:bg-background"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-full bg-background/85 px-2.5 py-0.5 text-[11px] font-medium text-foreground backdrop-blur-sm">
              {safeIndex + 1} / {mediaList.length}
            </div>
          </>
        )}
      </div>

      {mediaList.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {mediaList.map((url, idx) => {
            const isVideo = isVideoMediaUrl(url);
            const isSelected = idx === safeIndex;
            return (
              <button
                key={`${url}-${idx}`}
                type="button"
                aria-label={`View media ${idx + 1}`}
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-muted/30 transition",
                  isSelected
                    ? "border-primary ring-1 ring-primary"
                    : "border-border/70 opacity-75 hover:opacity-100"
                )}
              >
                {isVideo ? (
                  <div className="flex h-full w-full items-center justify-center bg-black/80 text-white">
                    <Play className="h-5 w-5 fill-current" />
                  </div>
                ) : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={url}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
