import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { createAbaCheckout } from "@/lib/billing/aba-payway";
import { isAbaPaywayEnabled, getAbaPaywayConfig } from "@/lib/billing/config";
import { ConsoleApiError } from "@/lib/console-api";
import { getTenantBrief } from "@/lib/control-plane/accounts";
import { createBillingPayment } from "@/lib/control-plane/billing";
import {
  normalizeAddonKeys,
  type BillingPeriod,
  type PurchaseKind,
} from "@/lib/pricing";
import { resolveCheckout } from "@/lib/pricing-source";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.accountId || !session.user.tenantId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAbaPaywayEnabled()) {
    return NextResponse.json(
      { error: "ABA PayWay is not available. Please contact us on Telegram." },
      { status: 503 },
    );
  }

  let body: {
    planId?: string;
    period?: string;
    addons?: unknown;
    purchaseKind?: string;
  };
  try {
    body = (await request.json()) as {
      planId?: string;
      period?: string;
      addons?: unknown;
      purchaseKind?: string;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const planId = (body.planId ?? "").trim().toLowerCase();
  const period = (body.period ?? "").trim().toLowerCase() as BillingPeriod;
  const rawKind = (body.purchaseKind ?? "plan").trim().toLowerCase();

  if (!planId) {
    return NextResponse.json({ error: "Plan is required" }, { status: 400 });
  }
  if (period !== "monthly" && period !== "annual") {
    return NextResponse.json({ error: "Period must be monthly or annual" }, { status: 400 });
  }
  if (rawKind !== "plan" && rawKind !== "addon") {
    return NextResponse.json(
      { error: "purchaseKind must be plan or addon" },
      { status: 400 },
    );
  }
  if (body.addons !== undefined && !Array.isArray(body.addons)) {
    return NextResponse.json({ error: "addons must be an array" }, { status: 400 });
  }

  const purchaseKind = rawKind as PurchaseKind;
  const requestedAddons = normalizeAddonKeys(
    Array.isArray(body.addons) ? (body.addons as string[]) : [],
  );

  if (purchaseKind === "addon") {
    const brief = await getTenantBrief(session.user.accountId, session.user.tenantId).catch(
      () => null,
    );
    const currentPlan = (brief?.plan ?? session.user.plan ?? "free").trim().toLowerCase();
    if (currentPlan !== planId) {
      return NextResponse.json(
        { error: "Add-on-only checkout requires matching your current paid plan." },
        { status: 400 },
      );
    }

    const activeAddons = new Set(normalizeAddonKeys(brief?.addons));
    const alreadyOwned = requestedAddons.filter((key) => activeAddons.has(key));
    if (alreadyOwned.length > 0) {
      return NextResponse.json(
        { error: `Add-on already active on this workspace: ${alreadyOwned.join(", ")}` },
        { status: 400 },
      );
    }
  }

  const resolved = await resolveCheckout({
    planId,
    period,
    addons: requestedAddons,
    purchaseKind,
  });
  if (!resolved.ok) {
    return NextResponse.json({ error: resolved.error }, { status: 400 });
  }

  const amountUsd = resolved.totalAmountUsd;
  const config = getAbaPaywayConfig();

  try {
    const checkout = await createAbaCheckout(amountUsd);
    const payment = await createBillingPayment({
      accountId: session.user.accountId,
      tenantId: session.user.tenantId,
      plan: resolved.planId,
      period: resolved.period,
      addons: resolved.addons,
      purchaseKind: resolved.purchaseKind,
      amountUsd,
      currency: "USD",
      clientId: checkout.clientId,
      deviceId: checkout.deviceId,
      abaToken: checkout.token,
      expiresIn: checkout.expiresIn,
    });

    return NextResponse.json({
      paymentId: payment.id,
      qrString: checkout.qrString,
      clientId: checkout.clientId,
      amount: checkout.amount,
      currency: checkout.currency,
      expiresIn: checkout.expiresIn,
      merchantName: checkout.merchantName,
      pollInterval: config.pollIntervalSec,
      planId: resolved.planId,
      period: resolved.period,
      addons: resolved.addons,
      purchaseKind: resolved.purchaseKind,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const consoleStatus = err instanceof ConsoleApiError ? err.status : undefined;
    console.error("[billing/aba/create] FAILED", {
      message,
      consoleStatus,
      planId: resolved.planId,
      period: resolved.period,
      addons: resolved.addons,
      purchaseKind: resolved.purchaseKind,
      amountUsd,
      paymentLinkId: config.paymentLinkId,
    });

    let detail = message;
    if (consoleStatus === 404) {
      detail =
        "Console API 404 — deploy gateway with billing routes + migration 000010_billing_payments.";
    }

    return NextResponse.json(
      {
        error: "Failed to create ABA QR. Please try again or contact us.",
        detail,
      },
      { status: 502 },
    );
  }
}
