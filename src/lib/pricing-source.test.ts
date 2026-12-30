import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildPricing, buildPricingView, formatCleanPrice } from "@/lib/pricing";
import type { PricingData } from "@/lib/pricing-types";
import fixture from "@/test-fixtures/pricing.fixture.json";

const REMOTE_URL = "https://pricing.example.test/pricings/latest.json";

function remoteDoc(overrides: Record<string, unknown> = {}) {
  return { ...structuredClone(fixture), ...overrides };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

async function loadSource() {
  vi.resetModules();
  return import("@/lib/pricing-source");
}

describe("pricing-source", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    process.env.PRICING_JSON_URL = REMOTE_URL;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete process.env.PRICING_JSON_URL;
  });

  it("throws without fetching when PRICING_JSON_URL is unset", async () => {
    delete process.env.PRICING_JSON_URL;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { loadPricingData } = await loadSource();

    await expect(loadPricingData()).rejects.toThrow("PRICING_JSON_URL is not set");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads the R2 document with a revalidate window and tag", async () => {
    const remote = remoteDoc({ updatedAt: "2099-01-01" });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(remote));
    vi.stubGlobal("fetch", fetchMock);
    const { loadPricingData, REVALIDATE_SECONDS } = await loadSource();

    expect(await loadPricingData()).toEqual(remote);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(REMOTE_URL);
    expect(init.next).toEqual({ revalidate: REVALIDATE_SECONDS, tags: ["pricing"] });
  });

  it("throws when R2 errors and no copy has ever loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 403 })));
    const { loadPricingData } = await loadSource();

    await expect(loadPricingData()).rejects.toThrow("could not load pricing");
  });

  it("serves the last good copy when a later R2 fetch fails", async () => {
    const good = remoteDoc({ updatedAt: "2099-01-01" });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(good))
      .mockRejectedValueOnce(new TypeError("fetch failed"));
    vi.stubGlobal("fetch", fetchMock);
    const { loadPricingData } = await loadSource();

    expect(await loadPricingData()).toEqual(good);
    // Same process, later request: R2 is down, so the previous copy is served.
    expect(await loadPricingData()).toEqual(good);
    expect(console.error).toHaveBeenCalled();
  });

  it("rejects a malformed document", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(remoteDoc({ plans: [] }))));
    const { loadPricingData } = await loadSource();

    await expect(loadPricingData()).rejects.toThrow("could not load pricing");
  });

  it("rejects non-JSON bodies", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 200 })));
    const { loadPricingData } = await loadSource();

    await expect(loadPricingData()).rejects.toThrow("could not load pricing");
  });

  it("serves remote prices through checkout and the pricing view", async () => {
    const remote = structuredClone(fixture);
    const pro = remote.plans.find((plan) => plan.id === "pro");
    if (!pro) throw new Error("fixture has no pro plan");
    pro.price = { monthly: 59 };
    // Outside React's request cache each call fetches again, so hand out a fresh Response per call.
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => jsonResponse(remote)));
    const { getCheckoutAmountUsd, getPricingView } = await loadSource();

    expect(await getCheckoutAmountUsd("pro", "monthly")).toBe(59);
    expect((await getPricingView()).checkoutUsd.monthly.pro).toBe(59);
  });
});

describe("buildPricing & buildPricingView", () => {
  it("loads Voice and Video call add-ons from R2 JSON and derives annual prices", () => {
    const view = buildPricingView(buildPricing(structuredClone(fixture) as PricingData));

    expect(view.addons.map((a) => a.key)).toEqual(["voice", "video"]);

    const voice = view.addons.find((a) => a.key === "voice")!;
    expect(voice.fromMonthly).toBe(15);
    expect(voice.fromAnnualMonthly).toBe(12);
    expect(voice.byPlan.free).toBeUndefined();
    expect(voice.byPlan.pro).toMatchObject({ monthly: 15, annualMonthly: 12 });
    expect(voice.byPlan.scale).toMatchObject({ monthly: 49, annualMonthly: 39.2 });

    const video = view.addons.find((a) => a.key === "video")!;
    expect(video.fromMonthly).toBe(29);
    expect(video.fromAnnualMonthly).toBe(23.2);
    expect(video.byPlan.pro).toMatchObject({ monthly: 29, annualMonthly: 23.2 });
    expect(video.byPlan.scale).toMatchObject({ monthly: 79, annualMonthly: 63.2 });

    const freeTier = view.tiers.monthly.find((t) => t.id === "free")!;
    const proTier = view.tiers.monthly.find((t) => t.id === "pro")!;
    expect(freeTier.supportsAddons).toBe(false);
    expect(proTier.supportsAddons).toBe(true);
    expect(proTier.baseMonthlyUsd).toBe(49);
    expect(proTier.baseAnnualMonthlyUsd).toBe(39.17);
  });

  it("falls back cleanly to Voice & Video add-ons when older R2 JSON omits addons, and hides when addons is []", () => {
    const legacy = structuredClone(fixture) as PricingData;
    delete legacy.addons;
    delete legacy.display.videoCallLabel;
    delete legacy.display.recordingLabel;

    const legacyView = buildPricingView(buildPricing(legacy));
    expect(legacyView.addons.map((a) => a.key)).toEqual(["voice", "video"]);
    for (const tier of legacyView.tiers.monthly) {
      expect(tier.features.every((f) => f.trim().length > 0)).toBe(true);
    }

    const noAddonsDoc = structuredClone(fixture) as PricingData;
    noAddonsDoc.addons = [];
    const noAddonsView = buildPricingView(buildPricing(noAddonsDoc));
    expect(noAddonsView.addons).toEqual([]);
  });

  it("builds comparison sections and resolves dynamic FAQ savings templates", () => {
    const pricing = buildPricing(structuredClone(fixture) as PricingData);
    const view = buildPricingView(pricing);

    expect(view.comparison.map((s) => s.title)).toEqual([
      "Core Headless Chat",
      "Voice Calls & Add-on",
      "Video Call Add-on",
      "SDKs, UI Kits & Support",
    ]);

    const voiceAddonRow = view.comparison[1].rows.find((r) => r.id === "voice-addon")!;
    expect(voiceAddonRow.values.free.monthly).toBe("—");
    expect(voiceAddonRow.values.pro.monthly).toBe("+$15/mo (+5,000 mins)");
    expect(voiceAddonRow.values.pro.annual).toBe("+$12/mo (+5,000 mins)");

    const annualFaq = pricing.faqs.find((f) => f.q.includes("annual billing"))!;
    expect(annualFaq.a).not.toContain("{proYearlySavings}");
    expect(annualFaq.a).not.toContain("{scaleYearlySavings}");
  });

  it("formats prices cleanly without floating-point drift", () => {
    expect(formatCleanPrice(49)).toBe("$49");
    expect(formatCleanPrice(39.17)).toBe("$39.17");
    expect(formatCleanPrice(39.17 + 12 + 23.2)).toBe("$74.37");
    expect(formatCleanPrice(79.17 + 39.2 + 63.2)).toBe("$181.57");
    expect(formatCleanPrice(2178.8)).toBe("$2,178.80");
    expect(formatCleanPrice(2724)).toBe("$2,724");
  });

  it("resolves server-side checkout amounts for plan + add-on bundles and add-on-only orders", () => {
    const pricing = buildPricing(structuredClone(fixture) as PricingData);

    // Monthly bundle: Pro ($49) + Voice ($15) + Video ($29) = $93
    const monthlyBundle = pricing.resolveCheckout({
      planId: "pro",
      period: "monthly",
      addons: ["video", "voice"],
      purchaseKind: "plan",
    });
    expect(monthlyBundle).toEqual({
      ok: true,
      planId: "pro",
      period: "monthly",
      purchaseKind: "plan",
      addons: ["video", "voice"],
      baseAmountUsd: 49,
      addonsAmountUsd: 44,
      totalAmountUsd: 93,
    });

    // Annual bundle: Pro ($470) + Voice ($144) + Video ($278.40) = $892.40
    const annualBundle = pricing.resolveCheckout({
      planId: "pro",
      period: "annual",
      addons: ["voice", "video"],
      purchaseKind: "plan",
    });
    expect(annualBundle).toMatchObject({
      ok: true,
      baseAmountUsd: 470,
      addonsAmountUsd: 422.4,
      totalAmountUsd: 892.4,
    });

    // Add-on-only on Scale (monthly): Video ($79)
    const addonOnly = pricing.resolveCheckout({
      planId: "scale",
      period: "monthly",
      addons: ["video"],
      purchaseKind: "addon",
    });
    expect(addonOnly).toEqual({
      ok: true,
      planId: "scale",
      period: "monthly",
      purchaseKind: "addon",
      addons: ["video"],
      baseAmountUsd: 0,
      addonsAmountUsd: 79,
      totalAmountUsd: 79,
    });

    // Rejects Free + add-ons, unknown add-ons, and empty add-on-only orders
    expect(
      pricing.resolveCheckout({ planId: "free", period: "monthly", addons: ["voice"] }).ok,
    ).toBe(false);
    expect(
      pricing.resolveCheckout({ planId: "pro", period: "monthly", addons: ["ai"] }).ok,
    ).toBe(false);
    expect(
      pricing.resolveCheckout({
        planId: "pro",
        period: "monthly",
        addons: [],
        purchaseKind: "addon",
      }).ok,
    ).toBe(false);
  });

  it("adds active Voice & Video add-on minutes to tenant usage limits", () => {
    const pricing = buildPricing(structuredClone(fixture) as PricingData);

    expect(pricing.getPlanUsageLimits("pro")).toMatchObject({
      voiceMinutes: 500,
      videoMinutes: 0,
    });
    expect(pricing.getPlanUsageLimits("pro", ["voice", "video"])).toMatchObject({
      voiceMinutes: 5500,
      videoMinutes: 2000,
    });
    expect(pricing.getPlanUsageLimits("scale", ["voice", "video"])).toMatchObject({
      voiceMinutes: 21500,
      videoMinutes: 10000,
    });
  });
});
