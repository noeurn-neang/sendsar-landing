import type {
  PricingAddon,
  PricingAddonColor,
  PricingAddonIcon,
  PricingData,
  PricingPlan,
} from "@/lib/pricing-types";
import { siteConfig } from "@/lib/site";

export type { PricingData };

export type BillingPeriod = keyof PricingData["billingPeriods"];

export type PurchaseKind = "plan" | "addon";

export const billingPeriodOrder: BillingPeriod[] = ["monthly", "annual"];

/** Normalizes, trims, lowercases, deduplicates, and sorts add-on keys deterministically. */
export function normalizeAddonKeys(addons?: readonly string[] | null): string[] {
  if (!Array.isArray(addons)) return [];
  const unique = new Set<string>();
  for (const raw of addons) {
    if (typeof raw !== "string") continue;
    const key = raw.trim().toLowerCase();
    if (key) unique.add(key);
  }
  return Array.from(unique).sort();
}

type PlanPrice = PricingPlan["price"];

type Plan = PricingPlan;

type PlanCalls = Plan["calls"];

export type PricingFeatureItem = {
  /** Primary metric or feature text, e.g. "Up to 5,000 MAU" */
  label: string;
  /** Optional subtle parenthetical or pill detail, e.g. "$1 / 10k extra" */
  detail?: string;
  /** True for included capabilities (check icon), false for excluded capabilities (X icon). */
  included: boolean;
};

export type PricingTier = {
  id: string;
  name: string;
  tag?: string | null;
  price: string;
  priceSuffix?: string | null;
  compareAt?: string;
  savingsBadge?: string;
  billingSubtext?: string;
  subPriceNote?: string | null;
  description: string;
  cta: string;
  ctaHref: string;
  highlighted?: boolean;
  badge?: string | null;
  features: string[];
  featureItems: PricingFeatureItem[];
  hidden?: boolean;
  /** Numeric base monthly price (null for custom/display-only plans). */
  baseMonthlyUsd: number | null;
  /** Numeric monthly-equivalent price when billed annually (null for custom/display-only plans). */
  baseAnnualMonthlyUsd: number | null;
  /** Numeric total billed per year on annual billing (null for custom/display-only plans). */
  baseAnnualTotalUsd: number | null;
  /** True if at least one add-on is available on this plan. */
  supportsAddons: boolean;
};

export type PricingAddonPlanView = {
  monthly: number;
  annualMonthly: number;
  annualTotal: number;
  includedMinutesPerMonth: number;
  note: string;
  packSummary: string;
};

export type CheckoutResolution =
  | {
      ok: true;
      planId: string;
      period: BillingPeriod;
      purchaseKind: PurchaseKind;
      addons: string[];
      baseAmountUsd: number;
      addonsAmountUsd: number;
      totalAmountUsd: number;
    }
  | {
      ok: false;
      error: string;
    };

export type PricingAddonView = {
  key: string;
  name: string;
  description: string;
  icon: PricingAddonIcon;
  color: PricingAddonColor;
  fromMonthly: number | null;
  fromAnnualMonthly: number | null;
  byPlan: Record<string, PricingAddonPlanView>;
};

export type PricingComparisonCell = {
  monthly: string;
  annual: string;
  muted?: boolean;
};

export type PricingComparisonRow = {
  id: string;
  label: string;
  sublabel?: string;
  addonKey?: string;
  values: Record<string, PricingComparisonCell>;
};

export type PricingComparisonSection = {
  id: string;
  title: string;
  rows: PricingComparisonRow[];
};

export type PricingFaq = {
  q: string;
  a: string;
};

export type PlanUsageLimits = {
  activeChatters: number;
  messages: number;
  storageGB: number;
  voiceMinutes: number;
  videoMinutes: number;
};

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Formats currency cleanly: integers as "$49" / "$2,724", decimals as "$39.17" / "$2,178.80" (with float-drift protection). */
export function formatCleanPrice(value: number, currency = "USD"): string {
  const rounded = roundMoney(value);
  const fractionDigits = Number.isInteger(rounded) ? 0 : 2;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(rounded);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatCompactCount(value: number): string {
  if (value >= 1000 && value % 1000 === 0) {
    return `${value / 1000}k`;
  }
  return formatNumber(value);
}

function renderTemplate(
  template: string | undefined | null,
  vars: Record<string, string>,
): string {
  if (!template) return "";
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? `{${key}}`);
}

function formatHistoryDays(days: number): string {
  if (days < 30) return `${days} days`;
  if (days === 365) return "1 year";
  if (days === 1095) return "3 years";
  if (days % 365 === 0) return `${days / 365} years`;
  return `${Math.round(days / 30)} months`;
}

function normalizeAddonIcon(icon?: string): PricingAddonIcon {
  if (icon === "video" || icon === "sparkles") return icon;
  return "phone";
}

function normalizeAddonColor(color?: string, fallback: PricingAddonColor = "brand"): PricingAddonColor {
  if (color === "brand" || color === "indigo" || color === "violet" || color === "emerald") {
    return color;
  }
  return fallback;
}

/** Built-in Voice & Video call add-on defaults used when an older R2 JSON omits `addons`. */
function buildFallbackCallAddons(visiblePlans: Plan[]): PricingAddon[] {
  const paidPlans = visiblePlans.filter(
    (plan) => !plan.price.display && (plan.price.monthly ?? 0) > 0,
  );
  if (paidPlans.length === 0) return [];

  const voicePlans: PricingAddon["plans"] = {};
  const videoPlans: PricingAddon["plans"] = {};

  for (const plan of paidPlans) {
    const id = plan.id.toLowerCase();
    if (id === "scale" || id === "business") {
      voicePlans[plan.id] = {
        monthly: 49,
        includedMinutesPerMonth: 20000,
        note: "+20,000 voice mins/mo",
        packSummary: "+20,000 mins",
      };
      videoPlans[plan.id] = {
        monthly: 79,
        includedMinutesPerMonth: 10000,
        note: "+10,000 video mins/mo",
        packSummary: "+10,000 mins",
      };
    } else if (id === "pro" || id === "plus") {
      voicePlans[plan.id] = {
        monthly: 15,
        includedMinutesPerMonth: 5000,
        note: "+5,000 voice mins/mo",
        packSummary: "+5,000 mins",
      };
      videoPlans[plan.id] = {
        monthly: 29,
        includedMinutesPerMonth: 2000,
        note: "+2,000 video mins/mo",
        packSummary: "+2,000 mins",
      };
    }
  }

  if (Object.keys(voicePlans).length === 0 && Object.keys(videoPlans).length === 0) {
    return [];
  }

  return [
    {
      key: "voice",
      name: "Voice Call",
      description: "WebRTC audio rooms with low latency, 1-on-1 & group calling.",
      icon: "phone",
      color: "brand",
      plans: voicePlans,
    },
    {
      key: "video",
      name: "Video Call",
      description: "HD video conferencing, screen sharing & adaptive bitrate routing.",
      icon: "video",
      color: "violet",
      plans: videoPlans,
    },
  ];
}

function defaultPlanTag(plan: Plan): string | null {
  if (plan.tag) return plan.tag;
  const id = plan.id.toLowerCase();
  if (id === "free" || id === "starter") {
    const voice = plan.calls.includedVoiceCallMinutesPerMonth ?? 0;
    const video = plan.calls.includedVideoCallMinutesPerMonth ?? 0;
    return voice === 0 && video === 0 ? "Chat Only" : "Starter";
  }
  if (id === "plus") return "Starter";
  if (id === "pro") return "Growth";
  if (id === "scale" || id === "business") return "Platform";
  if (id === "enterprise") return "Custom";
  return null;
}

function defaultSupportChannel(plan: Plan): string {
  if (plan.supportChannel) return plan.supportChannel;
  const id = plan.id.toLowerCase();
  if (id === "free" || id === "starter") return "Community / Docs";
  if (id === "plus" || id === "pro") return "Telegram & Email";
  if (id === "scale" || id === "business") return "Priority SLA";
  return "Dedicated SLA";
}

function defaultMaxParticipants(plan: Plan): number | null {
  if (plan.calls.maxParticipantsPerRoom !== undefined) {
    return plan.calls.maxParticipantsPerRoom;
  }
  const id = plan.id.toLowerCase();
  if (id === "free" || id === "starter") return null;
  if (id === "plus" || id === "pro") return 10;
  if (id === "scale" || id === "business") return 50;
  return null;
}

/** Builds every customer-facing pricing value from one pricing document. Pure: no I/O. */
export function buildPricing(pricingData: PricingData) {
  const billingPeriods = pricingData.billingPeriods;
  const defaultBillingPeriod =
    (pricingData.display.defaultBillingPeriod as BillingPeriod) ?? "annual";
  const sectionIntro = pricingData.display.pricingSectionIntro;
  const copy = {
    eyebrow: pricingData.display.pricingEyebrow ?? "Transparent Pricing",
    headline: pricingData.display.pricingHeadline ?? "Simple, predictable pricing",
    highlightIntro:
      pricingData.display.pricingHighlightIntro ??
      "Pay for active chatters — not your total registered users. Add modular Voice & Video calling whenever you're ready.",
    monthlyNote: pricingData.display.monthlyBillingNote ?? "Prices below are billed monthly.",
    billedMonthly: pricingData.display.billedMonthlyLabel ?? "Billed monthly",
    addonsTitle: pricingData.display.addonsTitle ?? "Optional Call Add-ons",
    addonsSubtitle:
      pricingData.display.addonsSubtitle ??
      "Toggle add-ons to preview real-time pricing on eligible paid plans.",
    addonsEligibleNote:
      pricingData.display.addonsEligibleNote ?? "Call add-ons — Pro & Scale only",
    comparisonTitle: pricingData.display.comparisonTitle ?? "Compare plans in detail",
    participantMinutesNote:
      pricingData.display.participantMinutesNote ??
      "Participant minutes = 2 users talking for 10 mins equals 20 participant minutes.",
  };

  const voiceCallLabel = pricingData.display.voiceCallLabel;
  const videoCallLabel = pricingData.display.videoCallLabel ?? "Video call";
  const recordingLabel = pricingData.display.recordingLabel ?? "Call recording";
  const chatLines = pricingData.display.chatLines;
  const callLines = pricingData.display.callLines;
  const priceLabels = pricingData.display.priceLabels;
  const monthSuffix = priceLabels.monthSuffix;

  const planById = Object.fromEntries(
    pricingData.plans.map((plan) => [plan.id, plan]),
  ) as Record<string, Plan>;

  const visiblePlans = pricingData.plans.filter(
    (plan) => !("hidden" in plan && Boolean(plan.hidden)),
  );

  const planDisplayNames = Object.fromEntries(
    pricingData.plans.map((plan) => [plan.id, plan.name]),
  ) as Record<string, string>;

  const annualDiscount = billingPeriods.annual.discount;

  function formatUsd(value: number): string {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: pricingData.currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: roundMoney(value) % 1 === 0 ? 0 : 2,
    }).format(roundMoney(value));
  }

  function resolveAnnualAmount(monthly: number, explicitAnnual?: number | null): number {
    if (explicitAnnual != null) return explicitAnnual;
    return Math.round(monthly * 12 * (1 - annualDiscount));
  }

  function getPlanAmount(plan: Plan, period: BillingPeriod): number | null {
    const priceData = plan.price as PlanPrice;

    if (priceData.display) return null;

    if (period === "monthly") {
      return priceData.monthly;
    }

    const monthly = priceData.monthly;
    if (monthly == null) return priceData.annual ?? null;

    return resolveAnnualAmount(monthly, priceData.annual);
  }

  function getAnnualDiscountPercent(): number {
    return Math.round(annualDiscount * 100);
  }

  function getPlanYearlySavings(planId: string): string {
    const plan = planById[planId];
    const monthly = (plan?.price as PlanPrice | undefined)?.monthly;
    if (monthly == null || monthly === 0) return formatUsd(0);

    const annual = getPlanAmount(plan, "annual");
    if (annual == null) return formatUsd(0);

    return formatUsd(monthly * 12 - annual);
  }

  function getGlobalTemplateVars(): Record<string, string> {
    const dynamicSavings: Record<string, string> = {};
    for (const plan of pricingData.plans) {
      dynamicSavings[`${plan.id}YearlySavings`] = getPlanYearlySavings(plan.id);
    }

    return {
      discount: String(getAnnualDiscountPercent()),
      annualLabel: billingPeriods.annual.label,
      plusYearlySavings: getPlanYearlySavings("plus"),
      proYearlySavings: getPlanYearlySavings("pro"),
      scaleYearlySavings: getPlanYearlySavings("scale"),
      ...dynamicSavings,
    };
  }

  function getBillingPromoHeadline(): string {
    return renderTemplate(billingPeriods.annual.promoHeadline, getGlobalTemplateVars());
  }

  function getBillingMonthlyHint(): string {
    return renderTemplate(billingPeriods.monthly.monthlyHint, getGlobalTemplateVars());
  }

  function getBillingActiveNote(period: BillingPeriod): string {
    if (period === "monthly") return "";
    return renderTemplate(billingPeriods.annual.activeNote, getGlobalTemplateVars());
  }

  function getBillingDiscountBadge(period: BillingPeriod): string | null {
    if (period === "monthly") return null;
    const badge = renderTemplate(billingPeriods.annual.badge, getGlobalTemplateVars());
    return badge || null;
  }

  function getSchemaHighPrice(): string {
    const planId = pricingData.display.schemaHighPricePlanId;
    const plan = planById[planId];
    if (!plan) return "0";

    const annual = getPlanAmount(plan, "annual");
    return annual == null ? "0" : String(annual);
  }

  /** Resolves modular call add-ons from R2 JSON (or built-in Voice & Video defaults if omitted). */
  const rawAddons: PricingAddon[] =
    pricingData.addons !== undefined
      ? pricingData.addons
      : buildFallbackCallAddons(visiblePlans);

  const addons: PricingAddonView[] = rawAddons
    .map((addon): PricingAddonView | null => {
      const byPlan: Record<string, PricingAddonPlanView> = {};
      let minMonthly: number | null = null;
      let minAnnualMonthly: number | null = null;

      for (const plan of visiblePlans) {
        const offer = addon.plans?.[plan.id];
        if (!offer || offer.monthly == null || offer.monthly <= 0) continue;

        const monthly = roundMoney(offer.monthly);
        const annualMonthly = roundMoney(
          offer.annualMonthly != null
            ? offer.annualMonthly
            : monthly * (1 - annualDiscount),
        );
        const annualTotal = roundMoney(annualMonthly * 12);

        byPlan[plan.id] = {
          monthly,
          annualMonthly,
          annualTotal,
          includedMinutesPerMonth:
            offer.includedMinutesPerMonth != null && offer.includedMinutesPerMonth > 0
              ? offer.includedMinutesPerMonth
              : 0,
          note: offer.note ?? "",
          packSummary: offer.packSummary ?? offer.note ?? "",
        };

        if (minMonthly === null || monthly < minMonthly) minMonthly = monthly;
        if (minAnnualMonthly === null || annualMonthly < minAnnualMonthly) {
          minAnnualMonthly = annualMonthly;
        }
      }

      if (Object.keys(byPlan).length === 0) return null;

      const defaultColor: PricingAddonColor =
        addon.key === "video" ? "violet" : addon.key === "ai" ? "emerald" : "brand";

      return {
        key: addon.key,
        name: addon.name,
        description: addon.description,
        icon: normalizeAddonIcon(addon.icon ?? (addon.key === "video" ? "video" : "phone")),
        color: normalizeAddonColor(addon.color, defaultColor),
        fromMonthly: minMonthly,
        fromAnnualMonthly: minAnnualMonthly,
        byPlan,
      };
    })
    .filter((item): item is PricingAddonView => item !== null);

  const eligibleAddonPlanNames = formatAndList(
    visiblePlans
      .filter((plan) => addons.some((addon) => Boolean(addon.byPlan[plan.id])))
      .map((plan) => plan.name),
  );

  const resolvedCopy = {
    ...copy,
    addonsEligibleNote:
      pricingData.display.addonsEligibleNote ??
      (eligibleAddonPlanNames
        ? `${addons.map((a) => a.name).join(" & ")} add-ons — ${eligibleAddonPlanNames} only`
        : copy.addonsEligibleNote),
  };

  function formatPrice(
    plan: Plan,
    period: BillingPeriod,
  ): {
    price: string;
    priceSuffix: string | null;
    compareAt?: string;
    savingsBadge?: string;
    billingSubtext?: string;
    baseMonthlyUsd: number | null;
    baseAnnualMonthlyUsd: number | null;
    baseAnnualTotalUsd: number | null;
  } {
    const priceData = plan.price as PlanPrice;

    if (priceData.display) {
      return {
        price: priceData.display,
        priceSuffix: null,
        baseMonthlyUsd: null,
        baseAnnualMonthlyUsd: null,
        baseAnnualTotalUsd: null,
      };
    }

    const amount = getPlanAmount(plan, period);
    if (amount === null || amount === undefined) {
      return {
        price: "Custom",
        priceSuffix: null,
        baseMonthlyUsd: null,
        baseAnnualMonthlyUsd: null,
        baseAnnualTotalUsd: null,
      };
    }

    const monthlyList = priceData.monthly;
    const annualTotal = getPlanAmount(plan, "annual");
    const baseMonthlyUsd = monthlyList ?? null;
    const baseAnnualTotalUsd = annualTotal ?? null;
    const baseAnnualMonthlyUsd =
      annualTotal != null ? roundMoney(annualTotal / 12) : null;

    if (amount === 0) {
      return {
        price: formatUsd(0),
        priceSuffix: monthSuffix,
        baseMonthlyUsd: 0,
        baseAnnualMonthlyUsd: 0,
        baseAnnualTotalUsd: 0,
      };
    }

    if (monthlyList === null || monthlyList === undefined) {
      return {
        price: formatUsd(amount),
        priceSuffix: monthSuffix,
        baseMonthlyUsd,
        baseAnnualMonthlyUsd,
        baseAnnualTotalUsd,
      };
    }

    if (period === "monthly") {
      return {
        price: formatUsd(amount),
        priceSuffix: monthSuffix,
        baseMonthlyUsd,
        baseAnnualMonthlyUsd,
        baseAnnualTotalUsd,
      };
    }

    const monthlyEquivalent = roundMoney(amount / 12);
    const yearlyAtMonthlyRate = monthlyList * 12;
    const savingsAmount = yearlyAtMonthlyRate - amount;
    const discountPercent = Math.round((savingsAmount / yearlyAtMonthlyRate) * 100);
    const templateVars = {
      ...getGlobalTemplateVars(),
      discount: String(discountPercent),
      yearlySavings: formatUsd(savingsAmount),
      annualTotal: formatUsd(amount),
      monthlyYearTotal: formatUsd(yearlyAtMonthlyRate),
    };

    return {
      price: formatUsd(monthlyEquivalent),
      priceSuffix: monthSuffix,
      compareAt: renderTemplate(priceLabels.monthCompare, {
        price: formatUsd(monthlyList),
      }),
      savingsBadge:
        savingsAmount > 0
          ? renderTemplate(billingPeriods.annual.savingsBadge, templateVars)
          : undefined,
      billingSubtext: renderTemplate(billingPeriods.annual.billingSubtext, templateVars),
      baseMonthlyUsd,
      baseAnnualMonthlyUsd,
      baseAnnualTotalUsd,
    };
  }

  function formatStorage(plan: Plan): string {
    const { includedGB, display } = plan.storage;
    if (display) return display;
    if (includedGB === null) return "Custom";
    const overage = plan.storage.overage;
    if (overage) {
      return `${includedGB} GB included (+ ${renderTemplate(priceLabels.storageOverage, {
        price: formatUsd(overage.pricePerBlock),
        blockGB: String(overage.blockGB),
      })} extra)`;
    }
    return `${includedGB} GB`;
  }

  function formatVoiceCallLine(calls: PlanCalls): string {
    const included =
      "includedVoiceCallMinutesPerMonth" in calls ? calls.includedVoiceCallMinutesPerMonth : null;
    const rate = "voiceCallPricePerMin" in calls ? calls.voiceCallPricePerMin : null;

    if (included != null && included > 0) {
      return renderTemplate(callLines.voiceIncluded, {
        minutes: formatNumber(included),
        voiceCallLabel,
      });
    }

    if (rate === "custom") {
      return renderTemplate(callLines.voiceUnlimited, { voiceCallLabel });
    }

    return renderTemplate(callLines.noVoiceCall, { voiceCallLabel });
  }

  function formatVideoCallLine(calls: PlanCalls): string {
    const included =
      "includedVideoCallMinutesPerMonth" in calls ? calls.includedVideoCallMinutesPerMonth : null;
    const rate = "videoCallPricePerMin" in calls ? calls.videoCallPricePerMin : null;

    if (included != null && included > 0 && callLines.videoIncluded) {
      return renderTemplate(callLines.videoIncluded, {
        minutes: formatNumber(included),
        videoCallLabel,
      });
    }

    if (rate === "custom" && callLines.videoUnlimited) {
      return renderTemplate(callLines.videoUnlimited, { videoCallLabel });
    }

    if (callLines.noVideoCall) {
      return renderTemplate(callLines.noVideoCall, { videoCallLabel });
    }

    return "";
  }

  function formatRecordingLine(calls: PlanCalls): string {
    if (calls.recordingDisplay) return calls.recordingDisplay;
    if (calls.recordingAvailable === undefined) return "";
    if (!calls.recordingAvailable) return callLines.noRecording ?? "";

    const included =
      "includedRecordingMinutesPerMonth" in calls ? calls.includedRecordingMinutesPerMonth : null;

    if (included != null && included > 0 && callLines.recordingIncluded) {
      return renderTemplate(callLines.recordingIncluded, {
        minutes: formatNumber(included),
        recordingLabel,
      });
    }

    if (calls.recordingPricePerMin === 0) return "Included, unlimited";

    return callLines.noRecording ?? "";
  }

  function formatCallFeatures(plan: Plan): string[] {
    const { calls } = plan;
    const lines = [
      formatVoiceCallLine(calls),
      formatVideoCallLine(calls),
      formatRecordingLine(calls),
    ].filter(Boolean);

    if (
      "afterIncludedMinutes" in calls &&
      calls.afterIncludedMinutes === "calls_paused_until_next_month" &&
      (calls.includedVoiceCallMinutesPerMonth ?? 0) > 0
    ) {
      lines.push(callLines.callsPauseAfterIncluded);
    }

    return lines;
  }

  function formatChat(plan: Plan): string[] {
    const { chat } = plan;
    const lines: string[] = [];

    if (chat.display) {
      lines.push(chatLines.unlimitedMessages);
    } else if (chat.messagesIncludedPerMonth !== null) {
      lines.push(
        renderTemplate(chatLines.messages, {
          count: formatNumber(chat.messagesIncludedPerMonth),
        }),
      );
    }

    if ("messageOverage" in chat && chat.messageOverage) {
      lines.push(
        renderTemplate(chatLines.messageOverage, {
          price: formatUsd(chat.messageOverage.pricePerBlock),
          blockMessages: formatNumber(chat.messageOverage.blockMessages),
        }),
      );
    }

    if (chat.display && chat.messageHistoryDays === null) {
      lines.push(chatLines.unlimitedHistory);
    } else if (chat.messageHistoryDays !== null) {
      lines.push(
        renderTemplate(chatLines.history, {
          duration: formatHistoryDays(chat.messageHistoryDays),
        }),
      );
    }

    return lines;
  }

  function formatActiveChatters(plan: Plan): string {
    const { activeChatters } = plan;
    if (activeChatters.display) return activeChatters.display;
    if (activeChatters.maxPerMonth === null) return "Custom";
    return renderTemplate(chatLines.activeChatters, {
      count: formatNumber(activeChatters.maxPerMonth),
    });
  }

  function buildFeatures(plan: Plan): string[] {
    const features = [
      formatActiveChatters(plan),
      ...formatChat(plan),
      formatStorage(plan),
      ...formatCallFeatures(plan),
    ].filter(Boolean);

    if ("infra" in plan && plan.infra === "dedicated") {
      features.push("Dedicated infrastructure");
    }

    if ("salesHighlights" in plan && Array.isArray(plan.salesHighlights)) {
      features.push(...plan.salesHighlights);
    }

    return features;
  }

  /** Builds structured, scannable feature bullets for the marketing pricing cards. */
  function buildFeatureItems(plan: Plan, supportsAddons: boolean): PricingFeatureItem[] {
    const items: PricingFeatureItem[] = [];

    // 1. Active chatters (MAU)
    if (plan.activeChatters.display) {
      items.push({ label: `${plan.activeChatters.display} active chatters`, included: true });
    } else if (plan.activeChatters.maxPerMonth != null) {
      items.push({
        label: `Up to ${formatNumber(plan.activeChatters.maxPerMonth)} MAU`,
        detail: "active chatters",
        included: true,
      });
    }

    // 2. Text messages / month + overage pill
    if (plan.chat.display) {
      items.push({ label: "Unlimited chat messages", included: true });
    } else if (plan.chat.messagesIncludedPerMonth != null) {
      const overage = plan.chat.messageOverage;
      items.push({
        label: `${formatNumber(plan.chat.messagesIncludedPerMonth)} messages / mo`,
        detail: overage
          ? `${formatUsd(overage.pricePerBlock)} / ${formatCompactCount(overage.blockMessages)} extra`
          : undefined,
        included: true,
      });
    }

    // 3. History retention
    if (plan.chat.display && plan.chat.messageHistoryDays === null) {
      items.push({ label: "Unlimited chat history", included: true });
    } else if (plan.chat.messageHistoryDays != null) {
      items.push({
        label: `${formatHistoryDays(plan.chat.messageHistoryDays)} chat history retention`,
        included: true,
      });
    }

    // 4. Storage + overage pill
    if (plan.storage.display) {
      items.push({ label: plan.storage.display, included: true });
    } else if (plan.storage.includedGB != null) {
      const overage = plan.storage.overage;
      items.push({
        label: `${plan.storage.includedGB} GB file & media storage`,
        detail: overage
          ? `+${formatUsd(overage.pricePerBlock)} / ${overage.blockGB} GB extra`
          : undefined,
        included: true,
      });
    }

    // 5. Voice / calls line
    const includedVoice = plan.calls.includedVoiceCallMinutesPerMonth ?? 0;
    if (includedVoice > 0) {
      const isPaused = plan.calls.afterIncludedMinutes === "calls_paused_until_next_month";
      items.push({
        label: `Includes ${formatNumber(includedVoice)} Voice mins / mo`,
        detail: supportsAddons
          ? "+ optional call add-ons"
          : isPaused
            ? "pauses at limit"
            : undefined,
        included: true,
      });
    } else if (plan.calls.voiceCallPricePerMin === "custom") {
      items.push({ label: "Custom voice & video call rates", included: true });
    }

    // 6. Included video if any
    const includedVideo = plan.calls.includedVideoCallMinutesPerMonth ?? 0;
    if (includedVideo > 0) {
      items.push({
        label: `Includes ${formatNumber(includedVideo)} Video mins / mo`,
        included: true,
      });
    }

    if ("infra" in plan && plan.infra === "dedicated") {
      items.push({ label: "Dedicated infrastructure", included: true });
    }

    if (Array.isArray(plan.salesHighlights)) {
      for (const highlight of plan.salesHighlights) {
        items.push({ label: highlight, included: true });
      }
    }

    // 7. Excluded items (explicit from R2, or automatic for plans that don't support add-ons when add-ons exist)
    if (Array.isArray(plan.excludedFeatures) && plan.excludedFeatures.length > 0) {
      for (const excluded of plan.excludedFeatures) {
        items.push({ label: excluded, included: false });
      }
    } else if (!supportsAddons && addons.length > 0 && !plan.price.display) {
      items.push({
        label: `No ${addons.map((a) => a.name).join(" or ")} add-ons`,
        included: false,
      });
    }

    return items;
  }

  function resolveCtaHref(channel: string | undefined): string {
    switch (channel) {
      case "start":
        return "/start";
      case "email":
        return siteConfig.contactMailto;
      case "telegram":
      default:
        return siteConfig.contactTelegram;
    }
  }

  function tierMeta(plan: Plan): Pick<PricingTier, "highlighted" | "badge" | "cta" | "ctaHref"> {
    const cta = "cta" in plan && plan.cta ? plan.cta : { label: "Contact us", channel: "email" };

    return {
      highlighted: "highlighted" in plan ? Boolean(plan.highlighted) : false,
      badge: "badge" in plan ? (plan.badge ?? null) : null,
      cta: cta.label,
      ctaHref: resolveCtaHref(cta.channel),
    };
  }

  function getPricingTiers(
    period: BillingPeriod = defaultBillingPeriod,
    options?: { includeHidden?: boolean },
  ): PricingTier[] {
    return pricingData.plans
      .filter((plan) => options?.includeHidden || !("hidden" in plan && Boolean(plan.hidden)))
      .map((plan) => {
        const pricing = formatPrice(plan, period);
        const meta = tierMeta(plan);
        const supportsAddons = addons.some((addon) => Boolean(addon.byPlan[plan.id]));
        const isFree = !plan.price.display && (plan.price.monthly ?? 0) === 0;
        const subPriceNote =
          plan.subPriceNote ??
          (isFree ? "No credit card required · Start in minutes" : null);

        return {
          id: plan.id,
          name: plan.name,
          tag: defaultPlanTag(plan),
          price: pricing.price,
          priceSuffix: pricing.priceSuffix,
          compareAt: pricing.compareAt,
          savingsBadge: pricing.savingsBadge,
          billingSubtext: pricing.billingSubtext,
          subPriceNote,
          description: plan.builtFor,
          features: buildFeatures(plan),
          featureItems: buildFeatureItems(plan, supportsAddons),
          hidden: "hidden" in plan ? Boolean(plan.hidden) : false,
          baseMonthlyUsd: pricing.baseMonthlyUsd,
          baseAnnualMonthlyUsd: pricing.baseAnnualMonthlyUsd,
          baseAnnualTotalUsd: pricing.baseAnnualTotalUsd,
          supportsAddons,
          ...meta,
        };
      });
  }

  function buildComparisonSections(): PricingComparisonSection[] {
    const staticCell = (value: string, muted = false): PricingComparisonCell => ({
      monthly: value,
      annual: value,
      muted,
    });

    const mapVisible = (
      fn: (plan: Plan) => PricingComparisonCell,
    ): Record<string, PricingComparisonCell> =>
      Object.fromEntries(visiblePlans.map((plan) => [plan.id, fn(plan)]));

    const coreRows: PricingComparisonRow[] = [
      {
        id: "mau",
        label: pricingData.display.activeChattersLabel || "Monthly Active Chatters (MAU)",
        values: mapVisible((plan) => {
          if (plan.activeChatters.display) return staticCell(plan.activeChatters.display);
          if (plan.activeChatters.maxPerMonth == null) return staticCell("Custom");
          return staticCell(formatNumber(plan.activeChatters.maxPerMonth));
        }),
      },
      {
        id: "messages",
        label: "Messages / Month",
        values: mapVisible((plan) => {
          if (plan.chat.display) return staticCell(plan.chat.display);
          if (plan.chat.messagesIncludedPerMonth == null) return staticCell("Custom");
          const base = formatNumber(plan.chat.messagesIncludedPerMonth);
          const ov = plan.chat.messageOverage;
          if (!ov) return staticCell(base);
          return staticCell(
            `${base} (${formatUsd(ov.pricePerBlock)}/${formatCompactCount(ov.blockMessages)})`,
          );
        }),
      },
      {
        id: "history",
        label: "Message History Retention",
        values: mapVisible((plan) => {
          if (plan.chat.display && plan.chat.messageHistoryDays == null) {
            return staticCell("Unlimited");
          }
          if (plan.chat.messageHistoryDays == null) return staticCell("Custom");
          return staticCell(formatHistoryDays(plan.chat.messageHistoryDays));
        }),
      },
      {
        id: "concurrency",
        label: pricingData.display.concurrentConnectionsLabel || "Peak Concurrent Connections",
        values: mapVisible((plan) => {
          if (plan.chat.display && plan.chat.peakConcurrentConnections == null) {
            return staticCell("Unlimited");
          }
          if (plan.chat.peakConcurrentConnections == null) return staticCell("Custom");
          return staticCell(formatNumber(plan.chat.peakConcurrentConnections));
        }),
      },
      {
        id: "storage",
        label: "File & Media Storage",
        values: mapVisible((plan) => {
          if (plan.storage.display) return staticCell(plan.storage.display);
          if (plan.storage.includedGB == null) return staticCell("Custom");
          const ov = plan.storage.overage;
          if (!ov) return staticCell(`${plan.storage.includedGB} GB`);
          return staticCell(
            `${plan.storage.includedGB} GB (+${formatUsd(ov.pricePerBlock)}/${ov.blockGB} GB)`,
          );
        }),
      },
    ];

    const voiceAddon = addons.find((a) => a.key === "voice");
    const voiceRows: PricingComparisonRow[] = [
      {
        id: "voice-included",
        label: "Included Voice Mins / Month",
        values: mapVisible((plan) => {
          const mins = plan.calls.includedVoiceCallMinutesPerMonth;
          if (mins == null || mins <= 0) return staticCell("—", true);
          return staticCell(`${formatNumber(mins)} mins`);
        }),
      },
    ];

    if (voiceAddon) {
      voiceRows.push({
        id: "voice-addon",
        label: `${voiceAddon.name} Add-on Pack`,
        addonKey: voiceAddon.key,
        values: mapVisible((plan) => {
          const offer = voiceAddon.byPlan[plan.id];
          if (!offer) return staticCell("—", true);
          const suffix = offer.packSummary ? ` (${offer.packSummary})` : "";
          return {
            monthly: `+${formatCleanPrice(offer.monthly, pricingData.currency)}/mo${suffix}`,
            annual: `+${formatCleanPrice(offer.annualMonthly, pricingData.currency)}/mo${suffix}`,
          };
        }),
      });
    }

    voiceRows.push(
      {
        id: "voice-overage",
        label: "Voice Overage Rate",
        values: mapVisible((plan) => {
          const rate = plan.calls.voiceCallPricePerMin;
          if (rate == null) return staticCell("—", true);
          if (typeof rate === "string") return staticCell(rate);
          return staticCell(`$${rate} / min`);
        }),
      },
      {
        id: "voice-max-participants",
        label: "Max Participants / Room",
        values: mapVisible((plan) => {
          const max = defaultMaxParticipants(plan);
          if (max == null) return staticCell("—", true);
          return staticCell(`Up to ${max}`);
        }),
      },
    );

    const extraAddons = addons.filter((a) => a.key !== "voice");
    const extraAddonRows: PricingComparisonRow[] = extraAddons.map((addon) => ({
      id: `addon-${addon.key}`,
      label: `${addon.name} Add-on`,
      addonKey: addon.key,
      values: mapVisible((plan) => {
        const offer = addon.byPlan[plan.id];
        if (!offer) return staticCell("—", true);
        const suffix = offer.packSummary ? ` (${offer.packSummary})` : "";
        return {
          monthly: `+${formatCleanPrice(offer.monthly, pricingData.currency)}/mo${suffix}`,
          annual: `+${formatCleanPrice(offer.annualMonthly, pricingData.currency)}/mo${suffix}`,
        };
      }),
    }));

    const supportRows: PricingComparisonRow[] = [
      {
        id: "sdks",
        label: "JavaScript, Angular & Flutter SDKs",
        values: mapVisible((plan) => staticCell(plan.sdks ?? "Included")),
      },
      {
        id: "support",
        label: "Support Channel",
        values: mapVisible((plan) => staticCell(defaultSupportChannel(plan))),
      },
    ];

    const sections: PricingComparisonSection[] = [
      { id: "core", title: "Core Headless Chat", rows: coreRows },
      { id: "voice", title: "Voice Calls & Add-on", rows: voiceRows },
    ];

    if (extraAddonRows.length > 0) {
      sections.push({
        id: "extra-addons",
        title:
          extraAddons.length === 1
            ? `${extraAddons[0].name} Add-on`
            : `${extraAddons.map((a) => a.name).join(" & ")} Add-ons`,
        rows: extraAddonRows,
      });
    }

    sections.push({
      id: "support",
      title: "SDKs, UI Kits & Support",
      rows: supportRows,
    });

    return sections;
  }

  const faqs: PricingFaq[] = pricingData.faqs.map((faq) => ({
    q: faq.question,
    a: renderTemplate(faq.answer, getGlobalTemplateVars()),
  }));

  const addonByKey = Object.fromEntries(
    addons.map((addon) => [addon.key.toLowerCase(), addon]),
  ) as Record<string, PricingAddonView>;

  /** Server-side checkout resolver for base plans, plan + add-on bundles, and add-on-only purchases. */
  function resolveCheckout(input: {
    planId: string;
    period: BillingPeriod;
    addons?: readonly string[] | null;
    purchaseKind?: PurchaseKind;
  }): CheckoutResolution {
    const planId = input.planId.trim().toLowerCase();
    const period = input.period;
    const purchaseKind: PurchaseKind = input.purchaseKind === "addon" ? "addon" : "plan";
    const plan = planById[planId];

    if (!plan) {
      return { ok: false, error: "Could not resolve plan price" };
    }

    const basePlanPrice = getPlanAmount(plan, period);
    if (basePlanPrice == null || basePlanPrice <= 0) {
      return { ok: false, error: "Selected plan is not purchasable online" };
    }

    const requestedAddons = normalizeAddonKeys(input.addons);

    if (purchaseKind === "addon" && requestedAddons.length === 0) {
      return { ok: false, error: "Select at least one call add-on" };
    }

    let addonsAmountUsd = 0;
    for (const key of requestedAddons) {
      const addon = addonByKey[key];
      if (!addon) {
        return { ok: false, error: `Unknown add-on: ${key}` };
      }
      const offer = addon.byPlan[plan.id];
      if (!offer) {
        return { ok: false, error: `${addon.name} add-on is not available on ${plan.name}` };
      }
      addonsAmountUsd = roundMoney(
        addonsAmountUsd + (period === "annual" ? offer.annualTotal : offer.monthly),
      );
    }

    const baseAmountUsd = purchaseKind === "addon" ? 0 : roundMoney(basePlanPrice);
    const totalAmountUsd = roundMoney(baseAmountUsd + addonsAmountUsd);
    if (totalAmountUsd <= 0) {
      return { ok: false, error: "Could not resolve checkout amount" };
    }

    return {
      ok: true,
      planId: plan.id,
      period,
      purchaseKind,
      addons: requestedAddons,
      baseAmountUsd,
      addonsAmountUsd,
      totalAmountUsd,
    };
  }

  /** Checkout amount in USD for any plan (with optional add-ons). Null if invalid or not purchasable. */
  function getCheckoutAmountUsd(
    planId: string,
    period: BillingPeriod,
    selectedAddons?: readonly string[] | null,
    options?: { purchaseKind?: PurchaseKind },
  ): number | null {
    const resolved = resolveCheckout({
      planId,
      period,
      addons: selectedAddons,
      purchaseKind: options?.purchaseKind,
    });
    return resolved.ok ? resolved.totalAmountUsd : null;
  }

  function getPlanUsageLimits(
    planId: string,
    activeAddons?: readonly string[] | null,
  ): PlanUsageLimits {
    const normalizedPlanId = planId.trim().toLowerCase();
    const plan = planById[normalizedPlanId];
    if (!plan) {
      return { activeChatters: 0, messages: 0, storageGB: 0, voiceMinutes: 0, videoMinutes: 0 };
    }

    let voiceMinutes = plan.calls.includedVoiceCallMinutesPerMonth ?? 0;
    let videoMinutes = plan.calls.includedVideoCallMinutesPerMonth ?? 0;

    for (const key of normalizeAddonKeys(activeAddons)) {
      const offer = addonByKey[key]?.byPlan[plan.id];
      if (!offer || offer.includedMinutesPerMonth <= 0) continue;
      if (key === "voice") voiceMinutes += offer.includedMinutesPerMonth;
      if (key === "video") videoMinutes += offer.includedMinutesPerMonth;
    }

    return {
      activeChatters: plan.activeChatters.maxPerMonth ?? 0,
      messages: plan.chat.messagesIncludedPerMonth ?? 0,
      storageGB: plan.storage.includedGB ?? 0,
      voiceMinutes,
      videoMinutes,
    };
  }

  return {
    billingPeriods,
    defaultBillingPeriod,
    sectionIntro,
    planDisplayNames,
    copy: resolvedCopy,
    currency: pricingData.currency,
    annualDiscountPercent: getAnnualDiscountPercent(),
    paidPlanNames: formatOrList(
      Object.keys(planDisplayNames)
        .filter((id) => getCheckoutAmountUsd(id, "monthly") != null)
        .map((id) => planDisplayNames[id]),
    ),
    addons,
    comparison: buildComparisonSections(),
    faqs,
    getPricingTiers,
    getBillingPromoHeadline,
    getBillingMonthlyHint,
    getBillingActiveNote,
    getBillingDiscountBadge,
    getSchemaHighPrice,
    resolveCheckout,
    getCheckoutAmountUsd,
    getPlanUsageLimits,
    getPlanDisplayName: (planId: string) => planDisplayNameFrom(planDisplayNames, planId),
  };
}

export type Pricing = ReturnType<typeof buildPricing>;

/** "A", "A or B", "A, B or C" */
function formatOrList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

/** "A", "A & B", "A, B & C" */
function formatAndList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

/** Resolves a display name from a plan-name map. Unknown plans fall back to "Free". */
export function planDisplayNameFrom(planNames: Record<string, string>, planId: string): string {
  const id = planId.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(planNames, id)) return planNames[id];
  // Unknown plan IDs show as-is; only the legacy "free" ID maps to the Free label.
  return id === "free" ? "Free" : planId.trim();
}

/** Plain-data snapshot of pricing, safe to pass from server to client components as props. */
export type PricingView = {
  defaultBillingPeriod: BillingPeriod;
  sectionIntro: string;
  copy: Pricing["copy"];
  currency: string;
  annualDiscountPercent: number;
  /** Display names of purchasable plans, e.g. "Pro or Scale". */
  paidPlanNames: string;
  toggle: Record<
    BillingPeriod,
    {
      label: string;
      discountBadge: string | null;
      /** Pill shown above the toggle while this period is selected. */
      hint: string;
      activeNote: string;
    }
  >;
  tiers: Record<BillingPeriod, PricingTier[]>;
  addons: PricingAddonView[];
  comparison: PricingComparisonSection[];
  planNames: Record<string, string>;
  /** Checkout amount in USD for every plan with a positive price, keyed by period then plan id. */
  checkoutUsd: Record<BillingPeriod, Record<string, number | null>>;
  /** Exact checkout USD charged for each add-on (monthly price on monthly, annual total on annual), keyed by period -> plan id -> addon key. */
  addonCheckoutUsd: Record<BillingPeriod, Record<string, Record<string, number>>>;
};

export function buildPricingView(pricing: Pricing): PricingView {
  const periods = billingPeriodOrder;
  const purchasable = Object.keys(pricing.planDisplayNames);

  const toggle = Object.fromEntries(
    periods.map((period) => [
      period,
      {
        label: pricing.billingPeriods[period].label,
        discountBadge: pricing.getBillingDiscountBadge(period),
        hint:
          period === "monthly"
            ? pricing.getBillingMonthlyHint()
            : pricing.getBillingPromoHeadline(),
        activeNote:
          period === "monthly"
            ? pricing.copy.monthlyNote
            : pricing.getBillingActiveNote(period),
      },
    ]),
  ) as PricingView["toggle"];

  const tiers = Object.fromEntries(
    periods.map((period) => [period, pricing.getPricingTiers(period)]),
  ) as PricingView["tiers"];

  const checkoutUsd = Object.fromEntries(
    periods.map((period) => [
      period,
      Object.fromEntries(
        purchasable.map((planId) => [planId, pricing.getCheckoutAmountUsd(planId, period)]),
      ),
    ]),
  ) as PricingView["checkoutUsd"];

  const addonCheckoutUsd = Object.fromEntries(
    periods.map((period) => [
      period,
      Object.fromEntries(
        purchasable.map((planId) => [
          planId,
          Object.fromEntries(
            pricing.addons
              .filter((addon) => Boolean(addon.byPlan[planId]))
              .map((addon) => [
                addon.key,
                period === "annual"
                  ? addon.byPlan[planId].annualTotal
                  : addon.byPlan[planId].monthly,
              ]),
          ),
        ]),
      ),
    ]),
  ) as PricingView["addonCheckoutUsd"];

  return {
    defaultBillingPeriod: pricing.defaultBillingPeriod,
    sectionIntro: pricing.sectionIntro,
    copy: pricing.copy,
    currency: pricing.currency,
    annualDiscountPercent: pricing.annualDiscountPercent,
    paidPlanNames: pricing.paidPlanNames,
    toggle,
    tiers,
    addons: pricing.addons,
    comparison: pricing.comparison,
    planNames: pricing.planDisplayNames,
    checkoutUsd,
    addonCheckoutUsd,
  };
}
