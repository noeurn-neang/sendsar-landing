import type { PricingData, PricingPlan } from "@/lib/pricing-types";
import { siteConfig } from "@/lib/site";

export type { PricingData };

export type BillingPeriod = keyof PricingData["billingPeriods"];

export const billingPeriodOrder: BillingPeriod[] = ["monthly", "annual"];

type PlanPrice = PricingPlan["price"];

type Plan = PricingPlan;

type PlanCalls = Plan["calls"];

export type PricingTier = {
  id: string;
  name: string;
  price: string;
  priceSuffix?: string | null;
  compareAt?: string;
  savingsBadge?: string;
  billingSubtext?: string;
  description: string;
  cta: string;
  ctaHref: string;
  highlighted?: boolean;
  badge?: string | null;
  features: string[];
  hidden?: boolean;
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

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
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
      "Pay for active chatters — not your total registered users. Voice and video included in every plan.",
    monthlyNote: pricingData.display.monthlyBillingNote ?? "Prices below are billed monthly.",
    billedMonthly: pricingData.display.billedMonthlyLabel ?? "Billed monthly",
  };

  const voiceCallLabel = pricingData.display.voiceCallLabel;
  const videoCallLabel = pricingData.display.videoCallLabel;
  const recordingLabel = pricingData.display.recordingLabel;
  const chatLines = pricingData.display.chatLines;
  const callLines = pricingData.display.callLines;
  const priceLabels = pricingData.display.priceLabels;
  const monthSuffix = priceLabels.monthSuffix;

  const planById = Object.fromEntries(
    pricingData.plans.map((plan) => [plan.id, plan]),
  ) as Record<string, Plan>;

  const planDisplayNames = Object.fromEntries(
    pricingData.plans.map((plan) => [plan.id, plan.name]),
  ) as Record<string, string>;

  function formatUsd(value: number): string {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: pricingData.currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: value % 1 === 0 ? 0 : 2,
    }).format(value);
  }

  function resolveAnnualAmount(monthly: number, explicitAnnual?: number | null): number {
    if (explicitAnnual != null) return explicitAnnual;
    const discount = billingPeriods.annual.discount;
    return Math.round(monthly * 12 * (1 - discount));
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
    return Math.round(billingPeriods.annual.discount * 100);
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
    return {
      discount: String(getAnnualDiscountPercent()),
      annualLabel: billingPeriods.annual.label,
      plusYearlySavings: getPlanYearlySavings("plus"),
      proYearlySavings: getPlanYearlySavings("pro"),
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

  function formatPrice(
    plan: Plan,
    period: BillingPeriod,
  ): {
    price: string;
    priceSuffix: string | null;
    compareAt?: string;
    savingsBadge?: string;
    billingSubtext?: string;
  } {
    const priceData = plan.price as PlanPrice;

    if (priceData.display) {
      return { price: priceData.display, priceSuffix: null };
    }

    const amount = getPlanAmount(plan, period);
    if (amount === null || amount === undefined) {
      return { price: "Custom", priceSuffix: null };
    }

    if (amount === 0) {
      return { price: formatUsd(0), priceSuffix: monthSuffix };
    }

    const monthlyList = priceData.monthly;
    if (monthlyList === null || monthlyList === undefined) {
      return { price: formatUsd(amount), priceSuffix: monthSuffix };
    }

    if (period === "monthly") {
      return { price: formatUsd(amount), priceSuffix: monthSuffix };
    }

    const monthlyEquivalent = amount / 12;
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
    const included = "includedVoiceCallMinutesPerMonth" in calls ? calls.includedVoiceCallMinutesPerMonth : null;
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
    const included = "includedVideoCallMinutesPerMonth" in calls ? calls.includedVideoCallMinutesPerMonth : null;
    const rate = "videoCallPricePerMin" in calls ? calls.videoCallPricePerMin : null;

    if (included != null && included > 0) {
      return renderTemplate(callLines.videoIncluded, {
        minutes: formatNumber(included),
        videoCallLabel,
      });
    }

    if (rate === "custom") {
      return renderTemplate(callLines.videoUnlimited, { videoCallLabel });
    }

    return renderTemplate(callLines.noVideoCall, { videoCallLabel });
  }

  function formatRecordingLine(calls: PlanCalls): string {
    if (calls.recordingDisplay) return calls.recordingDisplay;
    if (!calls.recordingAvailable) return callLines.noRecording;

    const included =
      "includedRecordingMinutesPerMonth" in calls ? calls.includedRecordingMinutesPerMonth : null;

    if (included != null && included > 0) {
      return renderTemplate(callLines.recordingIncluded, {
        minutes: formatNumber(included),
        recordingLabel,
      });
    }

    if (calls.recordingPricePerMin === 0) return "Included, unlimited";

    return callLines.noRecording;
  }

  function formatCallFeatures(plan: Plan): string[] {
    const { calls } = plan;
    const lines = [
      formatVoiceCallLine(calls),
      formatVideoCallLine(calls),
      formatRecordingLine(calls),
    ];

    if (
      "afterIncludedMinutes" in calls &&
      calls.afterIncludedMinutes === "calls_paused_until_next_month"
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
    ];

    if ("infra" in plan && plan.infra === "dedicated") {
      features.push("Dedicated infrastructure");
    }

    if ("salesHighlights" in plan && Array.isArray(plan.salesHighlights)) {
      features.push(...plan.salesHighlights);
    }

    return features;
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

        return {
          id: plan.id,
          name: plan.name,
          price: pricing.price,
          priceSuffix: pricing.priceSuffix,
          compareAt: pricing.compareAt,
          savingsBadge: pricing.savingsBadge,
          billingSubtext: pricing.billingSubtext,
          description: plan.builtFor,
          features: buildFeatures(plan),
          hidden: "hidden" in plan ? Boolean(plan.hidden) : false,
          ...meta,
        };
      });
  }

  const faqs: PricingFaq[] = pricingData.faqs.map((faq) => ({
    q: faq.question,
    a: renderTemplate(faq.answer, getGlobalTemplateVars()),
  }));

  /** Checkout amount in USD for any plan with a positive price. Null if not purchasable. */
  function getCheckoutAmountUsd(planId: string, period: BillingPeriod): number | null {
    const plan = planById[planId];
    if (!plan) return null;
    const amount = getPlanAmount(plan, period);
    return amount != null && amount > 0 ? amount : null;
  }

  function getPlanUsageLimits(planId: string): PlanUsageLimits {
    const plan = planById[planId];
    if (!plan) {
      return { activeChatters: 0, messages: 0, storageGB: 0, voiceMinutes: 0, videoMinutes: 0 };
    }

    return {
      activeChatters: plan.activeChatters.maxPerMonth ?? 0,
      messages: plan.chat.messagesIncludedPerMonth ?? 0,
      storageGB: plan.storage.includedGB ?? 0,
      voiceMinutes: plan.calls.includedVoiceCallMinutesPerMonth ?? 0,
      videoMinutes: plan.calls.includedVideoCallMinutesPerMonth ?? 0,
    };
  }

  return {
    billingPeriods,
    defaultBillingPeriod,
    sectionIntro,
    planDisplayNames,
    copy,
    currency: pricingData.currency,
    paidPlanNames: formatOrList(
      Object.keys(planDisplayNames).filter((id) => getCheckoutAmountUsd(id, "monthly") != null)
        .map((id) => planDisplayNames[id]),
    ),
    faqs,
    getPricingTiers,
    getBillingPromoHeadline,
    getBillingMonthlyHint,
    getBillingActiveNote,
    getBillingDiscountBadge,
    getSchemaHighPrice,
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
  /** Display names of purchasable plans, e.g. "Plus or Pro". */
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
  planNames: Record<string, string>;
  /** Checkout amount in USD for every plan with a positive price, keyed by period then plan id. */
  checkoutUsd: Record<BillingPeriod, Record<string, number | null>>;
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

  return {
    defaultBillingPeriod: pricing.defaultBillingPeriod,
    sectionIntro: pricing.sectionIntro,
    copy: pricing.copy,
    currency: pricing.currency,
    paidPlanNames: pricing.paidPlanNames,
    toggle,
    tiers,
    planNames: pricing.planDisplayNames,
    checkoutUsd,
  };
}
