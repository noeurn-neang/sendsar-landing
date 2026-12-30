import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/billing/config", () => ({
  isAbaPaywayEnabled: vi.fn(),
  getAbaPaywayConfig: vi.fn(),
}));

vi.mock("@/lib/billing/aba-payway", () => ({
  createAbaCheckout: vi.fn(),
}));

vi.mock("@/lib/control-plane/accounts", () => ({
  getTenantBrief: vi.fn(),
}));

vi.mock("@/lib/control-plane/billing", () => ({
  createBillingPayment: vi.fn(),
}));

// Pricing comes from PRICING_JSON_URL in production; resolveCheckout computes server-side amounts here.
vi.mock("@/lib/pricing-source", () => ({
  resolveCheckout: vi.fn(
    async (input: {
      planId: string;
      period: "monthly" | "annual";
      addons?: string[];
      purchaseKind?: "plan" | "addon";
    }) => {
      if (input.planId !== "plus" && input.planId !== "pro" && input.planId !== "scale") {
        return { ok: false as const, error: "Selected plan is not purchasable online" };
      }
      const addons = input.addons ?? [];
      if (input.purchaseKind === "addon" && addons.length === 0) {
        return { ok: false as const, error: "Select at least one call add-on" };
      }
      if (addons.some((a) => a !== "voice" && a !== "video")) {
        return { ok: false as const, error: "Unknown add-on" };
      }
      const base = input.purchaseKind === "addon" ? 0 : 19;
      const addonsAmt =
        (addons.includes("voice") ? 15 : 0) + (addons.includes("video") ? 29 : 0);
      return {
        ok: true as const,
        planId: input.planId,
        period: input.period,
        purchaseKind: input.purchaseKind ?? "plan",
        addons,
        baseAmountUsd: base,
        addonsAmountUsd: addonsAmt,
        totalAmountUsd: base + addonsAmt,
      };
    },
  ),
}));

import { auth } from "@/auth";
import { POST } from "@/app/api/billing/aba/create/route";
import { createAbaCheckout } from "@/lib/billing/aba-payway";
import { getAbaPaywayConfig, isAbaPaywayEnabled } from "@/lib/billing/config";
import { getTenantBrief } from "@/lib/control-plane/accounts";
import { createBillingPayment } from "@/lib/control-plane/billing";

const authMock = vi.mocked(auth);
const enabledMock = vi.mocked(isAbaPaywayEnabled);
const configMock = vi.mocked(getAbaPaywayConfig);
const checkoutMock = vi.mocked(createAbaCheckout);
const getBriefMock = vi.mocked(getTenantBrief);
const createPaymentMock = vi.mocked(createBillingPayment);

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/billing/aba/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/billing/aba/create", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enabledMock.mockReturnValue(true);
    configMock.mockReturnValue({
      enabled: true,
      apiBaseUrl: "https://link.payway.com.kh/api",
      paymentLinkId: "ABAPAY1",
      deviceId: "",
      merchantName: "Sendsar",
      pollIntervalSec: 3,
      defaultExpiresInSec: 180,
    });
    authMock.mockResolvedValue({
      user: { accountId: "acc_1", tenantId: "ten_1", plan: "free" },
    } as never);
    getBriefMock.mockResolvedValue({
      name: "Acme",
      slug: "acme",
      plan: "free",
      addons: [],
    });
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValue(null as never);
    const res = await POST(jsonRequest({ planId: "plus", period: "monthly" }));
    expect(res.status).toBe(401);
  });

  it("returns 503 when ABA disabled", async () => {
    enabledMock.mockReturnValue(false);
    const res = await POST(jsonRequest({ planId: "plus", period: "monthly" }));
    expect(res.status).toBe(503);
  });

  it("rejects invalid plan, period, purchaseKind, or addons", async () => {
    expect((await POST(jsonRequest({ planId: "free", period: "monthly" }))).status).toBe(
      400,
    );
    expect((await POST(jsonRequest({ planId: "plus", period: "weekly" }))).status).toBe(
      400,
    );
    expect(
      (await POST(jsonRequest({ planId: "pro", period: "monthly", purchaseKind: "invalid" })))
        .status,
    ).toBe(400);
    expect(
      (await POST(jsonRequest({ planId: "pro", period: "monthly", addons: "voice" }))).status,
    ).toBe(400);
  });

  it("creates checkout + billing payment and returns QR payload", async () => {
    checkoutMock.mockResolvedValue({
      qrString: "0002015907SENDSAR6304ABCD",
      token: "tok",
      clientId: "client_1",
      deviceId: "dev_1",
      merchantName: "Sendsar",
      expiresIn: 180,
      amount: "19.00",
      currency: "USD",
    });
    createPaymentMock.mockResolvedValue({ id: "pay_1" } as never);

    const res = await POST(jsonRequest({ planId: "plus", period: "monthly" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      paymentId: "pay_1",
      qrString: "0002015907SENDSAR6304ABCD",
      clientId: "client_1",
      amount: "19.00",
      currency: "USD",
      merchantName: "Sendsar",
      pollInterval: 3,
      planId: "plus",
      period: "monthly",
      addons: [],
      purchaseKind: "plan",
    });
    expect(createPaymentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        accountId: "acc_1",
        tenantId: "ten_1",
        plan: "plus",
        period: "monthly",
        addons: [],
        purchaseKind: "plan",
        amountUsd: 19,
        clientId: "client_1",
        abaToken: "tok",
      }),
    );
  });

  it("supports bundling plan + Voice & Video call add-ons in one checkout", async () => {
    checkoutMock.mockResolvedValue({
      qrString: "0002015907SENDSAR6304BUNDLE",
      token: "tok_b",
      clientId: "client_b",
      deviceId: "dev_b",
      merchantName: "Sendsar",
      expiresIn: 180,
      amount: "63.00",
      currency: "USD",
    });
    createPaymentMock.mockResolvedValue({ id: "pay_bundle" } as never);

    const res = await POST(
      jsonRequest({
        planId: "pro",
        period: "monthly",
        addons: ["video", "voice"],
        purchaseKind: "plan",
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      paymentId: "pay_bundle",
      planId: "pro",
      period: "monthly",
      addons: ["video", "voice"],
      purchaseKind: "plan",
    });
    expect(checkoutMock).toHaveBeenCalledWith(63);
    expect(createPaymentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: "pro",
        addons: ["video", "voice"],
        purchaseKind: "plan",
        amountUsd: 63,
      }),
    );
  });

  it("supports add-on-only checkout for an existing paid plan and prevents double-buying", async () => {
    getBriefMock.mockResolvedValue({
      name: "Acme",
      slug: "acme",
      plan: "pro",
      addons: ["voice"],
    });
    checkoutMock.mockResolvedValue({
      qrString: "0002015907SENDSAR6304ADDON",
      token: "tok_a",
      clientId: "client_a",
      deviceId: "dev_a",
      merchantName: "Sendsar",
      expiresIn: 180,
      amount: "29.00",
      currency: "USD",
    });
    createPaymentMock.mockResolvedValue({ id: "pay_addon" } as never);

    // Rejects buying an already-active add-on
    const dupRes = await POST(
      jsonRequest({
        planId: "pro",
        period: "monthly",
        addons: ["voice"],
        purchaseKind: "addon",
      }),
    );
    expect(dupRes.status).toBe(400);

    // Rejects mismatched plan on add-on-only checkout
    const mismatchRes = await POST(
      jsonRequest({
        planId: "scale",
        period: "monthly",
        addons: ["video"],
        purchaseKind: "addon",
      }),
    );
    expect(mismatchRes.status).toBe(400);

    // Succeeds buying a new add-on on current plan
    const okRes = await POST(
      jsonRequest({
        planId: "pro",
        period: "monthly",
        addons: ["video"],
        purchaseKind: "addon",
      }),
    );
    expect(okRes.status).toBe(200);
    expect(checkoutMock).toHaveBeenCalledWith(29);
    expect(createPaymentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: "pro",
        addons: ["video"],
        purchaseKind: "addon",
        amountUsd: 29,
      }),
    );
  });

  it("returns 502 when ABA checkout fails", async () => {
    checkoutMock.mockRejectedValue(new Error("ABA validate failed"));
    const res = await POST(jsonRequest({ planId: "pro", period: "annual" }));
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error).toMatch(/Failed to create ABA QR/i);
    expect(body.detail).toContain("ABA validate failed");
  });
});
