import type { PurchaseKind } from "@/lib/pricing";
import { siteConfig } from "@/lib/site";

export function buildUpgradeTelegramUrl(input: {
  tenantId: string;
  slug: string | null;
  currentPlan: string;
  desiredPlan?: string;
  period?: string;
  addons?: string[];
  purchaseKind?: PurchaseKind;
}): string {
  const heading =
    input.purchaseKind === "addon"
      ? "Hi Sendsar — I'd like to add call add-ons to my workspace."
      : "Hi Sendsar — I'd like to upgrade my workspace.";
  const lines = [
    heading,
    "",
    `Tenant ID: ${input.tenantId}`,
    `Slug: ${input.slug ?? "n/a"}`,
    `Current plan: ${input.currentPlan}`,
  ];
  if (input.desiredPlan) {
    lines.push(`Desired plan: ${input.desiredPlan}`);
  }
  if (input.addons && input.addons.length > 0) {
    lines.push(`Call add-ons: ${input.addons.join(", ")}`);
  }
  if (input.period) {
    lines.push(`Period: ${input.period}`);
  }
  lines.push("", "Thanks!");

  const base = siteConfig.contactTelegram.replace(/\/$/, "");
  return `${base}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildUpgradeMailto(input: {
  tenantId: string;
  slug: string | null;
  currentPlan: string;
  desiredPlan?: string;
  period?: string;
  addons?: string[];
  purchaseKind?: PurchaseKind;
  /** Shown as the requested plan when none is chosen, e.g. "Pro or Scale". */
  defaultDesiredPlan?: string;
}): string {
  const subject = encodeURIComponent(
    input.purchaseKind === "addon"
      ? `Sendsar call add-on request — ${input.slug ?? input.tenantId}`
      : `Sendsar upgrade request — ${input.slug ?? input.tenantId}`,
  );
  const desired = input.desiredPlan
    ? `${input.desiredPlan}${input.period ? ` (${input.period})` : ""}`
    : (input.defaultDesiredPlan ?? "a paid plan");
  const addonsLine =
    input.addons && input.addons.length > 0
      ? `\nCall add-ons: ${input.addons.join(", ")}`
      : "";
  const intro =
    input.purchaseKind === "addon"
      ? "I'd like to add call add-ons to my workspace."
      : "I'd like to upgrade my workspace.";
  const body = encodeURIComponent(
    `Hi Sendsar team,\n\n${intro}\n\nTenant ID: ${input.tenantId}\nSlug: ${input.slug ?? "n/a"}\nCurrent plan: ${input.currentPlan}\nDesired plan: ${desired}${addonsLine}\n\nThanks!`,
  );
  return `mailto:${siteConfig.contactEmail}?subject=${subject}&body=${body}`;
}
