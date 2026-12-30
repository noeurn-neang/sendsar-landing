/**
 * Shape of the pricing document served from PRICING_JSON_URL (Cloudflare R2).
 * Fields that differ by plan (custom/enterprise values, optional add-ons) are optional or nullable.
 */

export type PricingPrice = {
  monthly: number | null;
  annual?: number | null;
  display?: string;
};

export type PricingAddonIcon = "phone" | "video" | "sparkles";
export type PricingAddonColor = "brand" | "indigo" | "violet" | "emerald";

export type PricingAddonPlanOffer = {
  /** Monthly add-on price in currency units (e.g. 15, 29). Null/0 means unavailable on this plan. */
  monthly: number | null;
  /** Optional explicit annual monthly-equivalent price. Defaults to monthly * (1 - annual.discount). */
  annualMonthly?: number | null;
  /** Monthly participant-minutes (or quota units) added when this add-on is active. */
  includedMinutesPerMonth?: number | null;
  /** Allowance note shown on the add-on card and plan card, e.g. "+5,000 voice mins/mo". */
  note?: string;
  /** Concise allowance summary for the comparison table, e.g. "+5,000 mins". */
  packSummary?: string;
};

export type PricingAddon = {
  key: string;
  name: string;
  description: string;
  icon?: PricingAddonIcon | string;
  color?: PricingAddonColor;
  /** Per-plan pricing and allowance offers keyed by plan id (e.g. "pro", "scale"). */
  plans: Record<string, PricingAddonPlanOffer | null>;
};

export type PricingPlan = {
  id: string;
  name: string;
  /** Short category pill shown next to the plan name (e.g. "Chat Only", "Growth", "Platform"). */
  tag?: string;
  builtFor: string;
  /** Optional short line below the price on free/custom plans (e.g. "Core chat only · No credit card required"). */
  subPriceNote?: string;
  highlighted?: boolean;
  badge?: string | null;
  hidden?: boolean;
  infra?: string;
  salesHighlights?: string[];
  /** Optional list of excluded capabilities rendered with muted X icons (e.g. on Free). */
  excludedFeatures?: string[];
  /** Optional comparison table values for SDKs & Support section. */
  sdks?: string;
  supportChannel?: string;
  internalNote?: string;
  price: PricingPrice;
  cta?: { label: string; channel: string };
  activeChatters: {
    maxPerMonth: number | null;
    display?: string;
  };
  chat: {
    messagesIncludedPerMonth: number | null;
    messageHistoryDays: number | null;
    peakConcurrentConnections: number | null;
    messageOverage?: { pricePerBlock: number; blockMessages: number } | null;
    display?: string;
  };
  storage: {
    includedGB: number | null;
    overage?: { pricePerBlock: number; blockGB: number } | null;
    display?: string;
  };
  calls: {
    includedVoiceCallMinutesPerMonth?: number | null;
    includedVideoCallMinutesPerMonth?: number | null;
    includedRecordingMinutesPerMonth?: number | null;
    voiceCallPricePerMin?: number | string | null;
    videoCallPricePerMin?: number | string | null;
    recordingPricePerMin?: number | null;
    maxParticipantsPerRoom?: number | null;
    recordingAvailable?: boolean;
    recordingRetentionDays?: number | null;
    recordingRetentionDisplay?: string;
    recordingDisplay?: string;
    afterIncludedMinutes?: string;
  };
};

export type PricingData = {
  version: string;
  updatedAt: string;
  currency: string;
  notes?: string;
  display: {
    comparisonTitle: string;
    comparisonSectionUsage: string;
    comparisonSectionTechnical: string;
    faqsTitle: string;
    defaultBillingPeriod: string;
    schemaHighPricePlanId: string;
    textChatLabel: string;
    textChatMessagesLabel: string;
    textChatHistoryLabel: string;
    activeChattersLabel: string;
    concurrentConnectionsLabel: string;
    messageOverageLabel: string;
    recordingRetentionLabel?: string;
    voiceCallLabel: string;
    videoCallLabel?: string;
    recordingLabel?: string;
    priceLabels: {
      monthSuffix: string;
      monthCompare: string;
      messagesPerMonth: string;
      storageOverage: string;
      messageOverage: string;
      concurrentConnections: string;
    };
    pricingPageIntro: string;
    pricingSectionIntro: string;
    /** Optional homepage copy. Missing keys fall back to the defaults in pricing.ts. */
    pricingEyebrow?: string;
    pricingHeadline?: string;
    pricingHighlightIntro?: string;
    monthlyBillingNote?: string;
    billedMonthlyLabel?: string;
    addonsTitle?: string;
    addonsSubtitle?: string;
    addonsEligibleNote?: string;
    participantMinutesNote?: string;
    chatLines: {
      messages: string;
      messageOverage: string;
      history: string;
      activeChatters: string;
      concurrentConnections: string;
      unlimitedMessages: string;
      unlimitedHistory: string;
      unlimitedActiveChatters: string;
      unlimitedConcurrentConnections: string;
    };
    callLines: {
      voiceIncluded: string;
      videoIncluded?: string;
      recordingIncluded?: string;
      noVoiceCall: string;
      noVideoCall?: string;
      voiceUnlimited: string;
      videoUnlimited?: string;
      noRecording?: string;
      callsPauseAfterIncluded: string;
    };
  };
  billingPeriods: {
    monthly: {
      discount: number;
      label: string;
      monthlyHint: string;
    };
    annual: {
      discount: number;
      label: string;
      promoHeadline: string;
      activeNote: string;
      badge: string;
      savingsBadge: string;
      billingSubtext: string;
    };
  };
  /** Optional modular add-ons (e.g. Voice Call, Video Call). Omit to use built-in call add-on defaults, or pass [] to disable. */
  addons?: PricingAddon[];
  plans: PricingPlan[];
  faqs: { question: string; answer: string }[];
};
