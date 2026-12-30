import "server-only";

import { cache } from "react";

import {
  buildPricing,
  buildPricingView,
  type BillingPeriod,
  type CheckoutResolution,
  type Pricing,
  type PricingView,
  type PurchaseKind,
} from "@/lib/pricing";
import type { PricingData } from "@/lib/pricing-types";

/**
 * Pricing is read from `PRICING_JSON_URL` (a public Cloudflare R2 object), so prices
 * change by re-uploading the file, without a redeploy.
 *
 * `REVALIDATE_SECONDS` must match `export const revalidate` in
 * `src/app/(marketing)/page.tsx`: the homepage is static and only regenerates on that window.
 */
export const REVALIDATE_SECONDS = 300;
const FETCH_TIMEOUT_MS = 3000;

/** Last successfully loaded document, used when R2 is briefly unreachable. */
let lastGoodPricing: PricingData | null = null;

function isPricingData(value: unknown): value is PricingData {
  if (!value || typeof value !== "object") return false;
  const doc = value as Record<string, unknown>;
  const billing = doc.billingPeriods as Record<string, unknown> | undefined;
  const display = doc.display as Record<string, unknown> | undefined;
  return (
    typeof doc.currency === "string" &&
    Array.isArray(doc.plans) &&
    doc.plans.length > 0 &&
    Array.isArray(doc.faqs) &&
    Boolean(billing?.monthly) &&
    Boolean(billing?.annual) &&
    Boolean(display)
  );
}

async function fetchRemotePricing(url: string): Promise<PricingData> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    next: { revalidate: REVALIDATE_SECONDS, tags: ["pricing"] },
  });
  if (!response.ok) {
    throw new Error(`pricing source responded ${response.status}`);
  }
  const json: unknown = await response.json();
  if (!isPricingData(json)) {
    throw new Error("pricing source payload failed shape check");
  }
  return json;
}

/**
 * Loads the pricing document once per request. If R2 fails, the last good copy is
 * served. The error is thrown only when no copy has ever loaded in this process.
 */
export const loadPricingData = cache(async (): Promise<PricingData> => {
  const url = process.env.PRICING_JSON_URL?.trim();
  if (!url) {
    throw new Error("PRICING_JSON_URL is not set; pricing cannot be loaded.");
  }

  try {
    lastGoodPricing = await fetchRemotePricing(url);
    return lastGoodPricing;
  } catch (error) {
    if (lastGoodPricing) {
      console.error("[pricing] R2 unavailable, serving last good copy:", error);
      return lastGoodPricing;
    }
    throw new Error("[pricing] could not load pricing from PRICING_JSON_URL", { cause: error });
  }
});

export const getPricing = cache(async (): Promise<Pricing> => {
  return buildPricing(await loadPricingData());
});

export const getPricingView = cache(async (): Promise<PricingView> => {
  return buildPricingView(await getPricing());
});

export async function getPlanDisplayName(planId: string): Promise<string> {
  return (await getPricing()).getPlanDisplayName(planId);
}

/** Server-side checkout resolver for plans, plan + add-on bundles, and add-on-only orders. */
export async function resolveCheckout(input: {
  planId: string;
  period: BillingPeriod;
  addons?: readonly string[] | null;
  purchaseKind?: PurchaseKind;
}): Promise<CheckoutResolution> {
  return (await getPricing()).resolveCheckout(input);
}

/** Server-side checkout amount in USD for paid plans (with optional add-ons). Null if not purchasable. */
export async function getCheckoutAmountUsd(
  planId: string,
  period: BillingPeriod,
  addons?: readonly string[] | null,
  options?: { purchaseKind?: PurchaseKind },
): Promise<number | null> {
  return (await getPricing()).getCheckoutAmountUsd(planId, period, addons, options);
}

export async function getPlanUsageLimits(
  planId: string,
  activeAddons?: readonly string[] | null,
) {
  return (await getPricing()).getPlanUsageLimits(planId, activeAddons);
}
