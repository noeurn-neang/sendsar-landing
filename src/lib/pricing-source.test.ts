import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
    const plus = remote.plans.find((plan) => plan.id === "plus");
    if (!plus) throw new Error("fixture has no plus plan");
    plus.price = { monthly: 99 };
    // Outside React's request cache each call fetches again, so hand out a fresh Response per call.
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => jsonResponse(remote)));
    const { getCheckoutAmountUsd, getPricingView } = await loadSource();

    expect(await getCheckoutAmountUsd("plus", "monthly")).toBe(99);
    expect((await getPricingView()).checkoutUsd.monthly.plus).toBe(99);
  });
});
