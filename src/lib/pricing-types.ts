/**
 * Shape of the pricing document served from PRICING_JSON_URL (Cloudflare R2).
 * Fields that differ by plan (custom/enterprise values, optional add-ons) are optional or nullable.
 */

export type PricingPrice = {
  monthly: number | null;
  annual?: number | null;
  display?: string;
};

export type PricingPlan = {
  id: string;
  name: string;
  builtFor: string;
  highlighted?: boolean;
  badge?: string | null;
  hidden?: boolean;
  infra?: string;
  salesHighlights?: string[];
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
    recordingAvailable: boolean;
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
    recordingRetentionLabel: string;
    voiceCallLabel: string;
    videoCallLabel: string;
    recordingLabel: string;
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
      videoIncluded: string;
      recordingIncluded: string;
      noVoiceCall: string;
      noVideoCall: string;
      voiceUnlimited: string;
      videoUnlimited: string;
      noRecording: string;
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
  plans: PricingPlan[];
  faqs: { question: string; answer: string }[];
};
