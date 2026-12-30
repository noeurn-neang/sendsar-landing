"use client";

import Link from "next/link";
import { useState } from "react";

import {
  AddonIcon,
  getAddonPillClass,
  PricingAddonPicker,
} from "@/components/landing/PricingAddonPicker";
import { PricingBillingToggle } from "@/components/landing/PricingBillingToggle";
import { PricingComparisonTable } from "@/components/landing/PricingComparisonTable";
import {
  formatCleanPrice,
  roundMoney,
  type BillingPeriod,
  type PricingAddonView,
  type PricingTier,
  type PricingView,
} from "@/lib/pricing";

function gridColumns(count: number): string {
  if (count <= 1) return "md:grid-cols-1 max-w-md mx-auto";
  if (count === 2) return "md:grid-cols-2 max-w-4xl mx-auto";
  if (count === 3) return "md:grid-cols-2 lg:grid-cols-3";
  return "md:grid-cols-2 xl:grid-cols-4";
}

type ComputedPlanPricing = {
  displayPrice: string;
  compareAtMonthly: string | null;
  savingsLabel: string | null;
  billingNote: string | null;
  activeAddons: Array<{
    addon: PricingAddonView;
    monthly: number;
    effectiveMonthly: number;
    annualTotal: number;
    note: string;
  }>;
};

function computePlanPricing(
  plan: PricingTier,
  period: BillingPeriod,
  addons: PricingAddonView[],
  selectedAddonKeys: string[],
  currency: string,
  annualDiscountPercent: number,
  billedMonthlyLabel: string,
): ComputedPlanPricing {
  const isAnnual = period === "annual";
  const activeAddons = addons
    .filter((addon) => selectedAddonKeys.includes(addon.key))
    .map((addon) => {
      const offer = addon.byPlan[plan.id];
      if (!offer) return null;
      return {
        addon,
        monthly: offer.monthly,
        effectiveMonthly: isAnnual ? offer.annualMonthly : offer.monthly,
        annualTotal: offer.annualTotal,
        note: offer.note,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  // Custom/display-only plans or plans without numeric base pricing keep their formatted strings.
  if (plan.baseMonthlyUsd == null) {
    return {
      displayPrice: plan.price,
      compareAtMonthly: null,
      savingsLabel: null,
      billingNote: plan.subPriceNote ?? null,
      activeAddons: [],
    };
  }

  // Free plan ($0)
  if (plan.baseMonthlyUsd === 0 && activeAddons.length === 0) {
    return {
      displayPrice: formatCleanPrice(0, currency),
      compareAtMonthly: null,
      savingsLabel: null,
      billingNote: plan.subPriceNote ?? billedMonthlyLabel,
      activeAddons: [],
    };
  }

  // No add-ons selected: use exact base plan figures
  if (activeAddons.length === 0) {
    const baseEffective =
      isAnnual && plan.baseAnnualMonthlyUsd != null
        ? plan.baseAnnualMonthlyUsd
        : plan.baseMonthlyUsd;

    return {
      displayPrice: formatCleanPrice(baseEffective, currency),
      compareAtMonthly: isAnnual ? plan.compareAt ?? null : null,
      savingsLabel: isAnnual ? plan.savingsBadge ?? null : null,
      billingNote: isAnnual
        ? plan.billingSubtext ?? null
        : plan.priceSuffix
          ? billedMonthlyLabel
          : null,
      activeAddons: [],
    };
  }

  // Paid plan with one or more add-ons toggled on
  const baseEffective =
    isAnnual && plan.baseAnnualMonthlyUsd != null
      ? plan.baseAnnualMonthlyUsd
      : plan.baseMonthlyUsd;

  const addonMonthlyListSum = activeAddons.reduce((sum, item) => sum + item.monthly, 0);
  const addonEffectiveSum = activeAddons.reduce((sum, item) => sum + item.effectiveMonthly, 0);

  const totalEffectiveMonthly = roundMoney(baseEffective + addonEffectiveSum);
  const totalMonthlyList = roundMoney(plan.baseMonthlyUsd + addonMonthlyListSum);

  if (!isAnnual) {
    return {
      displayPrice: formatCleanPrice(totalEffectiveMonthly, currency),
      compareAtMonthly: null,
      savingsLabel: null,
      billingNote: billedMonthlyLabel,
      activeAddons,
    };
  }

  const baseAnnualTotal = plan.baseAnnualTotalUsd ?? roundMoney(baseEffective * 12);
  const addonsAnnualTotal = activeAddons.reduce((sum, item) => sum + item.annualTotal, 0);
  const combinedAnnualTotal = roundMoney(baseAnnualTotal + addonsAnnualTotal);
  const combinedMonthlyYearTotal = roundMoney(totalMonthlyList * 12);
  const combinedSavings = roundMoney(combinedMonthlyYearTotal - combinedAnnualTotal);

  return {
    displayPrice: formatCleanPrice(totalEffectiveMonthly, currency),
    compareAtMonthly: `${formatCleanPrice(totalMonthlyList, currency)}/month`,
    savingsLabel:
      combinedSavings > 0
        ? `Save ${annualDiscountPercent}% · ${formatCleanPrice(combinedSavings, currency)}/year`
        : null,
    billingNote: `${formatCleanPrice(combinedAnnualTotal, currency)} billed once per year (${formatCleanPrice(combinedMonthlyYearTotal, currency)} if paid monthly)`,
    activeAddons,
  };
}

export function PricingHighlight({ pricing }: { pricing: PricingView }) {
  const [period, setPeriod] = useState<BillingPeriod>(pricing.defaultBillingPeriod);
  const [selectedAddonKeys, setSelectedAddonKeys] = useState<string[]>([]);

  const plans = pricing.tiers[period];
  const isAnnual = period === "annual";
  const hasSelectedAddons = selectedAddonKeys.length > 0;

  function toggleAddon(key: string) {
    setSelectedAddonKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }

  function clearAddons() {
    setSelectedAddonKeys([]);
  }

  return (
    <section
      id="pricing"
      className="relative scroll-mt-24 overflow-hidden py-20 lg:py-28"
      style={{
        backgroundColor: "rgb(var(--bs-body-bg-rgb))",
      }}
    >
      {/* Subtle ambient atmospheric glow matching Sendsar brand palette */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[520px] opacity-75 dark:opacity-45"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(ellipse 65% 45% at 50% 0%, rgba(0, 150, 200, 0.13), transparent 72%)",
        }}
      />

      <div className="container relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
        {/* Section Heading */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#0096c8]/25 bg-[#0096c8]/[0.08] px-3.5 py-1 text-xs font-semibold text-[#007ba4] dark:border-[#38bdf8]/25 dark:bg-[#0096c8]/15 dark:text-[#38bdf8]">
            <span>{pricing.copy.eyebrow}</span>
          </div>

          <h2 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {pricing.copy.headline}
          </h2>

          <p className="mt-3 text-base text-slate-600 dark:text-slate-300 sm:text-lg">
            {pricing.copy.highlightIntro}
          </p>
        </div>

        {/* Billing Period Toggle (Monthly / Annual) */}
        <div className="relative z-20 mt-10 mb-8 sm:mb-10">
          <PricingBillingToggle value={period} onChange={setPeriod} toggle={pricing.toggle} />
        </div>

        {/* Optional Modular Call Add-ons Row (Voice Call, Video Call) */}
        <PricingAddonPicker
          addons={pricing.addons}
          plans={plans}
          period={period}
          currency={pricing.currency}
          title={pricing.copy.addonsTitle}
          subtitle={pricing.copy.addonsSubtitle}
          selectedKeys={selectedAddonKeys}
          onToggle={toggleAddon}
          onClear={clearAddons}
        />

        {/* Pricing Plan Cards (Free, Pro, Scale) */}
        <div
          className={`grid grid-cols-1 gap-6 lg:gap-8 items-stretch ${gridColumns(plans.length)}`}
        >
          {plans.map((plan) => {
            const computed = computePlanPricing(
              plan,
              period,
              pricing.addons,
              selectedAddonKeys,
              pricing.currency,
              pricing.annualDiscountPercent,
              pricing.copy.billedMonthly,
            );
            const hasDiscount = isAnnual && Boolean(computed.savingsLabel && computed.compareAtMonthly);
            const isExternal =
              plan.ctaHref.startsWith("http") || plan.ctaHref.startsWith("mailto");
            const showAddonsUnavailableNote = hasSelectedAddons && !plan.supportsAddons;

            const ctaClassName = `flex w-full items-center justify-center gap-1.5 rounded-xl py-3 text-center text-sm font-semibold transition ${
              plan.highlighted
                ? "btn-bd-primary text-white shadow-lg shadow-[#0096c8]/25 hover:bg-[#007ba4]"
                : "border border-slate-300/80 bg-white/90 text-slate-800 hover:border-[#0096c8]/50 hover:bg-white hover:text-[#007ba4] dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-[#38bdf8]/50 dark:hover:bg-slate-800 dark:hover:text-white"
            }`;

            return (
              <article
                key={plan.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 sm:p-7 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 ${
                  plan.highlighted
                    ? "border-2 border-[#0096c8] bg-white/95 shadow-2xl shadow-[#0096c8]/15 dark:border-[#38bdf8]/80 dark:bg-slate-900/85 dark:shadow-[#0096c8]/10"
                    : "border border-slate-200/85 bg-white/80 shadow-sm hover:border-slate-300 hover:shadow-xl hover:shadow-black/5 dark:border-slate-800/85 dark:bg-slate-900/60 dark:hover:border-slate-700"
                }`}
              >
                {/* Top gradient accent line on Most Popular card */}
                {plan.highlighted ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0049ab] via-[#0096c8] to-[#00e8e6]"
                    aria-hidden="true"
                  />
                ) : null}

                <div>
                  {/* Card Header: Name, Tag Pill, Most Popular Badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                        {plan.name}
                      </h3>
                      {plan.tag ? (
                        <span className="rounded-md border border-slate-200/80 bg-slate-100/90 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-300">
                          {plan.tag}
                        </span>
                      ) : null}
                    </div>

                    {plan.badge ? (
                      <span className="shrink-0 rounded-full bg-gradient-to-r from-[#0096c8] to-[#007ba4] px-3 py-0.5 text-[11px] font-bold text-white shadow-sm shadow-[#0096c8]/25">
                        {plan.badge}
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-2 min-h-[2.25rem] text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-400">
                    {plan.description}
                  </p>

                  {/* Dynamic Price Block */}
                  <div className="mt-5 rounded-xl border border-slate-200/70 bg-slate-50/75 p-4 dark:border-slate-800/80 dark:bg-slate-950/45">
                    {/* Annual compare-at & savings pill */}
                    <div className="mb-1.5 flex min-h-[1.35rem] flex-wrap items-center gap-2">
                      {hasDiscount ? (
                        <>
                          <span className="text-xs font-medium tabular-nums text-slate-400 line-through dark:text-slate-500">
                            {computed.compareAtMonthly}
                          </span>
                          {computed.savingsLabel ? (
                            <span className="inline-flex rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300">
                              {computed.savingsLabel}
                            </span>
                          ) : null}
                        </>
                      ) : computed.activeAddons.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0096c8]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#007ba4] dark:text-[#38bdf8]">
                          Includes {computed.activeAddons.length}{" "}
                          {computed.activeAddons.length === 1 ? "add-on" : "add-ons"}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {plan.baseMonthlyUsd === 0 ? "Free forever" : "Base plan"}
                        </span>
                      )}
                    </div>

                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl font-extrabold tracking-tight tabular-nums text-foreground">
                        {computed.displayPrice}
                      </span>
                      {plan.priceSuffix ? (
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {plan.priceSuffix}
                        </span>
                      ) : null}
                    </div>

                    {/* Billing subtext or itemized add-on breakdown */}
                    <div className="mt-2 min-h-[1.75rem]">
                      {computed.billingNote ? (
                        <p
                          className={`text-xs leading-snug ${
                            isAnnual && plan.baseMonthlyUsd != null && plan.baseMonthlyUsd > 0
                              ? "font-medium text-[#007ba4] dark:text-[#38bdf8]"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {computed.billingNote}
                        </p>
                      ) : null}
                    </div>

                    {/* Live itemized breakdown chips when add-ons are active on this plan */}
                    {computed.activeAddons.length > 0 && plan.baseMonthlyUsd != null ? (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/70 pt-2.5 dark:border-slate-800/80">
                        <span className="rounded-md border border-slate-200/80 bg-white/90 px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-600 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-slate-300">
                          Base{" "}
                          {formatCleanPrice(
                            isAnnual && plan.baseAnnualMonthlyUsd != null
                              ? plan.baseAnnualMonthlyUsd
                              : plan.baseMonthlyUsd,
                            pricing.currency,
                          )}
                        </span>
                        {computed.activeAddons.map(({ addon, effectiveMonthly }) => (
                          <span
                            key={addon.key}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${getAddonPillClass(addon.color)}`}
                          >
                            <span>+ {addon.name}</span>
                            <span>
                              {formatCleanPrice(effectiveMonthly, pricing.currency)}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {/* Subtle note on Free card when any call add-on is toggled */}
                    {showAddonsUnavailableNote ? (
                      <p className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-200">
                        {pricing.copy.addonsEligibleNote}
                      </p>
                    ) : null}
                  </div>

                  {/* Card CTA */}
                  <div className="mt-5">
                    {isExternal ? (
                      <a
                        href={plan.ctaHref}
                        target={plan.ctaHref.startsWith("mailto") ? undefined : "_blank"}
                        rel={plan.ctaHref.startsWith("mailto") ? undefined : "noopener noreferrer"}
                        className={ctaClassName}
                      >
                        <span>{plan.cta}</span>
                        <span aria-hidden="true">→</span>
                      </a>
                    ) : (
                      <Link href={plan.ctaHref} className={ctaClassName}>
                        <span>{plan.cta}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    )}
                  </div>

                  {/* Clear, structured feature list */}
                  <div className="mt-6 border-t border-slate-200/75 pt-5 dark:border-slate-800">
                    <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      What&apos;s included
                    </p>
                    <ul className="space-y-2.5">
                      {plan.featureItems.map((item) => (
                        <li
                          key={`${item.label}-${item.detail ?? ""}`}
                          className={`flex items-start gap-2.5 text-xs leading-relaxed sm:text-[13px] ${
                            item.included
                              ? "text-slate-700 dark:text-slate-200"
                              : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {item.included ? (
                            <svg
                              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              aria-hidden="true"
                            >
                              <path
                                fillRule="evenodd"
                                d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                                clipRule="evenodd"
                              />
                            </svg>
                          ) : (
                            <svg
                              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-600"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              aria-hidden="true"
                            >
                              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                            </svg>
                          )}
                          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span className={item.included ? "font-medium" : "line-through decoration-slate-300 dark:decoration-slate-700"}>
                              {item.label}
                            </span>
                            {item.detail ? (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
                                {item.detail}
                              </span>
                            ) : null}
                          </span>
                        </li>
                      ))}

                      {/* Dynamically appended selected call add-on rows */}
                      {computed.activeAddons.map(({ addon, note }) => (
                        <li
                          key={`active-addon-${addon.key}`}
                          className="flex items-start gap-2.5 rounded-lg border border-slate-200/70 bg-slate-50/90 px-2.5 py-2 text-xs leading-snug dark:border-slate-800 dark:bg-slate-800/50"
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded ${getAddonPillClass(addon.color)}`}
                          >
                            <AddonIcon icon={addon.icon} className="h-3 w-3" />
                          </span>
                          <span className="font-semibold text-foreground">
                            {note || addon.name}{" "}
                            <span className="font-normal text-slate-500 dark:text-slate-400">
                              ({addon.name} add-on)
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Full Feature Comparison Table */}
        <PricingComparisonTable
          title={pricing.copy.comparisonTitle}
          sections={pricing.comparison}
          plans={plans}
          period={period}
          selectedAddonKeys={selectedAddonKeys}
          participantMinutesNote={pricing.copy.participantMinutesNote}
        />
      </div>
    </section>
  );
}
