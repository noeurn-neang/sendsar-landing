"use client";

import { useEffect, useState } from "react";

import { AbaQrCheckout } from "@/components/dashboard/AbaQrCheckout";
import { AddonIcon } from "@/components/landing/PricingAddonPicker";
import {
  PricingCards,
  pricingCtaClassName,
  type PricingCtaContext,
} from "@/components/landing/PricingCards";
import {
  buildUpgradeMailto,
  buildUpgradeTelegramUrl,
} from "@/lib/billing/contact";
import {
  formatCleanPrice,
  normalizeAddonKeys,
  planDisplayNameFrom,
  roundMoney,
  type BillingPeriod,
  type PricingView,
  type PurchaseKind,
} from "@/lib/pricing";

type PlanPickerModalProps = {
  open: boolean;
  onClose: () => void;
  currentPlanId: string;
  activeAddons: string[];
  tenantId: string;
  slug: string | null;
  planName: string;
  abaEnabled: boolean;
  pricing: PricingView;
  /** Optional initial mode: "addons" focuses on adding call add-ons to the current paid plan. */
  initialFocus?: "plans" | "addons";
};

type CheckoutSelection = {
  planId: string;
  period: BillingPeriod;
  addons: string[];
  purchaseKind: PurchaseKind;
};

type Step =
  | { kind: "plans" }
  | ({ kind: "pay" } & CheckoutSelection)
  | ({ kind: "aba" } & CheckoutSelection);

export function PlanPickerModal({
  open,
  onClose,
  currentPlanId,
  activeAddons,
  tenantId,
  slug,
  planName,
  abaEnabled,
  pricing,
  initialFocus = "plans",
}: PlanPickerModalProps) {
  const defaultPeriod = pricing.defaultBillingPeriod;
  const normalizedActiveAddons = normalizeAddonKeys(activeAddons);
  const [period, setPeriod] = useState<BillingPeriod>(defaultPeriod);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [step, setStep] = useState<Step>({ kind: "plans" });

  function handleClose() {
    setStep({ kind: "plans" });
    setPeriod(defaultPeriod);
    setSelectedAddons([]);
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStep({ kind: "plans" });
        setPeriod(defaultPeriod);
        setSelectedAddons([]);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, defaultPeriod, onClose]);

  if (!open) return null;

  const isAddonActive = (key: string) => normalizedActiveAddons.includes(key);

  function toggleAddon(key: string) {
    if (isAddonActive(key)) return;
    setSelectedAddons((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }

  function eligibleSelectedAddonsFor(planId: string): string[] {
    const planOffers = pricing.addonCheckoutUsd[period]?.[planId] ?? {};
    return normalizeAddonKeys(selectedAddons).filter(
      (key) => !isAddonActive(key) && typeof planOffers[key] === "number",
    );
  }

  function addonNamesFor(keys: string[]): string[] {
    return keys.map((key) => pricing.addons.find((a) => a.key === key)?.name ?? key);
  }

  function computeCheckoutUsd(selection: CheckoutSelection): {
    baseUsd: number;
    items: Array<{ key: string; name: string; amountUsd: number }>;
    totalUsd: number | null;
  } {
    const basePlanUsd = pricing.checkoutUsd[selection.period]?.[selection.planId] ?? null;
    if (basePlanUsd == null) {
      return { baseUsd: 0, items: [], totalUsd: null };
    }
    const baseUsd = selection.purchaseKind === "addon" ? 0 : basePlanUsd;
    const offers = pricing.addonCheckoutUsd[selection.period]?.[selection.planId] ?? {};
    const items = selection.addons
      .map((key) => {
        const amountUsd = offers[key];
        if (typeof amountUsd !== "number") return null;
        const name = pricing.addons.find((a) => a.key === key)?.name ?? key;
        return { key, name, amountUsd };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    const addonsSum = items.reduce((sum, item) => sum + item.amountUsd, 0);
    const totalUsd = roundMoney(baseUsd + addonsSum);
    return { baseUsd, items, totalUsd: totalUsd > 0 ? totalUsd : null };
  }

  const contactFor = (
    desiredPlan?: string,
    desiredPeriod?: string,
    addons?: string[],
    purchaseKind?: PurchaseKind,
  ) =>
    buildUpgradeTelegramUrl({
      tenantId,
      slug,
      currentPlan: planName,
      desiredPlan,
      period: desiredPeriod,
      addons: addons && addons.length > 0 ? addonNamesFor(addons) : undefined,
      purchaseKind,
    });

  function renderCta({ tier, period: selectedPeriod, isCurrent }: PricingCtaContext) {
    const basePlanUsd = pricing.checkoutUsd[selectedPeriod]?.[tier.id] ?? null;
    const addonsForTier = eligibleSelectedAddonsFor(tier.id);
    const tierAddonOffers = pricing.addonCheckoutUsd[selectedPeriod]?.[tier.id] ?? {};
    const addonsOnlyUsd = roundMoney(
      addonsForTier.reduce((sum, key) => sum + (tierAddonOffers[key] ?? 0), 0),
    );

    if (isCurrent) {
      // Allow existing paid subscribers to purchase newly toggled call add-ons by themselves!
      if (basePlanUsd != null && addonsForTier.length > 0 && addonsOnlyUsd > 0) {
        return (
          <button
            type="button"
            className="block w-full cursor-pointer rounded-xl bg-[#0096c8] py-2.5 text-center text-xs font-semibold text-white shadow-md shadow-[#0096c8]/20 transition hover:bg-[#007ba4]"
            onClick={() =>
              setStep({
                kind: "pay",
                planId: tier.id,
                period: selectedPeriod,
                addons: addonsForTier,
                purchaseKind: "addon",
              })
            }
          >
            Add {addonsForTier.length === 1 ? "call add-on" : "call add-ons"} (
            {formatCleanPrice(addonsOnlyUsd, pricing.currency)})
          </button>
        );
      }

      return (
        <span className={pricingCtaClassName(tier, true)} aria-disabled>
          Current plan
        </span>
      );
    }

    if (basePlanUsd != null) {
      const combinedUsd = roundMoney(basePlanUsd + addonsOnlyUsd);
      const label =
        addonsForTier.length > 0
          ? `Choose + ${addonsForTier.length} ${addonsForTier.length === 1 ? "add-on" : "add-ons"} (${formatCleanPrice(combinedUsd, pricing.currency)})`
          : "Choose";

      return (
        <button
          type="button"
          className={`${pricingCtaClassName(tier)} cursor-pointer`}
          onClick={() =>
            setStep({
              kind: "pay",
              planId: tier.id,
              period: selectedPeriod,
              addons: addonsForTier,
              purchaseKind: "plan",
            })
          }
        >
          {label}
        </button>
      );
    }

    if (tier.ctaHref.startsWith("http") || tier.ctaHref.startsWith("mailto")) {
      return (
        <a
          href={contactFor(tier.name)}
          target="_blank"
          rel="noopener noreferrer"
          className={pricingCtaClassName(tier)}
        >
          Contact sales
        </a>
      );
    }

    return (
      <span className={pricingCtaClassName(tier, true)} aria-disabled>
        Included
      </span>
    );
  }

  const currentPlanIsPaid = pricing.checkoutUsd[period]?.[currentPlanId] != null;
  const newAddonsForCurrentPlan = currentPlanIsPaid
    ? eligibleSelectedAddonsFor(currentPlanId)
    : [];
  const currentAddonsTotalUsd = roundMoney(
    newAddonsForCurrentPlan.reduce(
      (sum, key) => sum + (pricing.addonCheckoutUsd[period]?.[currentPlanId]?.[key] ?? 0),
      0,
    ),
  );

  const title =
    step.kind === "aba"
      ? "Checkout"
      : step.kind === "pay"
        ? "Payment method"
        : initialFocus === "addons"
          ? "Add call add-ons"
          : "Choose a plan";

  const subtitle =
    step.kind === "aba"
      ? "Scan the KHQR to complete payment"
      : step.kind === "pay"
        ? "Review your summary and choose how to pay"
        : initialFocus === "addons"
          ? `Select Voice or Video call add-ons for your ${planName} workspace, or switch plans below`
          : "Same plans & call add-ons as sendsar.com";

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto p-4 sm:p-6">
      <button
        type="button"
        className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
        aria-label="Close plan picker"
        onClick={handleClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-picker-title"
        className={
          step.kind === "aba"
            ? "relative z-[81] my-4 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-[#eef2f6] shadow-2xl"
            : "relative z-[81] my-4 w-full max-w-5xl rounded-2xl border border-console-border bg-console-panel shadow-2xl"
        }
      >
        <div
          className={
            step.kind === "aba"
              ? "flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-6"
              : "flex items-start justify-between gap-4 border-b border-console-border bg-console-panel px-5 py-4 sm:px-6"
          }
        >
          <div>
            <h2
              id="plan-picker-title"
              className={
                step.kind === "aba"
                  ? "text-xl font-extrabold tracking-tight text-slate-900"
                  : "text-xl font-extrabold tracking-tight text-console-fg"
              }
            >
              {title}
            </h2>
            <p
              className={
                step.kind === "aba"
                  ? "mt-1 text-sm font-medium text-slate-600"
                  : "mt-1 text-sm font-medium text-console-muted"
              }
            >
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className={
              step.kind === "aba"
                ? "cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
                : "cursor-pointer rounded-lg border border-console-border bg-console-canvas px-3 py-1.5 text-sm font-semibold text-console-fg transition hover:border-brand/40"
            }
          >
            Close
          </button>
        </div>

        <div className={step.kind === "aba" ? "px-4 pb-0 pt-4 sm:px-6" : "px-4 py-6 sm:px-6"}>
          {step.kind === "plans" ? (
            <div className="space-y-6">
              {/* Optional Call Add-ons Selector inside Dashboard Plan Picker */}
              {pricing.addons.length > 0 ? (
                <div className="rounded-2xl border border-console-border bg-console-canvas/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-console-fg">
                        Optional Call Add-ons
                      </p>
                      <p className="text-xs text-console-muted">
                        {currentPlanIsPaid
                          ? `Toggle Voice or Video add-ons to add them to ${planName} or bundle with an upgrade.`
                          : "Toggle Voice or Video add-ons to bundle with Pro or Scale."}
                      </p>
                    </div>
                    {newAddonsForCurrentPlan.length > 0 && currentAddonsTotalUsd > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setStep({
                            kind: "pay",
                            planId: currentPlanId,
                            period,
                            addons: newAddonsForCurrentPlan,
                            purchaseKind: "addon",
                          })
                        }
                        className="console-btn-primary cursor-pointer text-xs"
                      >
                        Checkout add-ons ({formatCleanPrice(currentAddonsTotalUsd, pricing.currency)})
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {pricing.addons.map((addon) => {
                      const alreadyActive = isAddonActive(addon.key);
                      const isSelected = alreadyActive || selectedAddons.includes(addon.key);
                      const currentOffer = addon.byPlan[currentPlanId];
                      const displayMonthlyPrice = currentOffer
                        ? period === "annual"
                          ? currentOffer.annualMonthly
                          : currentOffer.monthly
                        : period === "annual"
                          ? addon.fromAnnualMonthly
                          : addon.fromMonthly;
                      const priceLabel =
                        displayMonthlyPrice != null
                          ? currentOffer
                            ? `+${formatCleanPrice(displayMonthlyPrice, pricing.currency)}/mo`
                            : `from +${formatCleanPrice(displayMonthlyPrice, pricing.currency)}/mo`
                          : null;

                      return (
                        <button
                          key={addon.key}
                          type="button"
                          disabled={alreadyActive}
                          aria-pressed={isSelected}
                          onClick={() => toggleAddon(addon.key)}
                          className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                            alreadyActive
                              ? "cursor-default border-emerald-500/30 bg-emerald-500/5"
                              : isSelected
                                ? "cursor-pointer border-[#0096c8] bg-[#0096c8]/10 ring-1 ring-[#0096c8]/30"
                                : "cursor-pointer border-console-border bg-console-panel hover:border-[#0096c8]/40"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                                alreadyActive
                                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                                  : isSelected
                                    ? "bg-[#0096c8] text-white"
                                    : "bg-console-track text-console-muted"
                              }`}
                            >
                              <AddonIcon icon={addon.icon} className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-console-fg">
                                {addon.name}
                              </p>
                              {priceLabel ? (
                                <p className="text-xs font-semibold tabular-nums text-[#007ba4] dark:text-[#38bdf8]">
                                  {priceLabel}
                                </p>
                              ) : null}
                              <p className="mt-1 text-xs text-console-muted">
                                {currentOffer?.note || addon.description}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              alreadyActive
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : isSelected
                                  ? "bg-[#0096c8] text-white"
                                  : "border border-console-border bg-console-canvas text-console-fg"
                            }`}
                          >
                            {alreadyActive ? "Active" : isSelected ? "✓ Selected" : "+ Add"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <PricingCards
                pricing={pricing}
                compact
                showBillingToggle
                period={period}
                onPeriodChange={setPeriod}
                currentPlanId={currentPlanId}
                renderCta={renderCta}
              />

              <p className="text-center text-xs text-console-muted">
                Prefer not to pay online?{" "}
                <a
                  href={contactFor(
                    undefined,
                    period,
                    selectedAddons,
                    currentPlanIsPaid && selectedAddons.length > 0 ? "addon" : "plan",
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-brand hover:text-brand-strong"
                >
                  Message us on Telegram
                </a>
                {" or "}
                <a
                  href={buildUpgradeMailto({
                    tenantId,
                    slug,
                    currentPlan: planName,
                    defaultDesiredPlan: pricing.paidPlanNames,
                    addons: selectedAddons.length > 0 ? addonNamesFor(selectedAddons) : undefined,
                  })}
                  className="font-medium text-brand hover:text-brand-strong"
                >
                  email
                </a>
                .
              </p>
            </div>
          ) : null}

          {step.kind === "pay" ? (
            <PaymentMethodStep
              selection={step}
              summary={computeCheckoutUsd(step)}
              abaEnabled={abaEnabled}
              pricing={pricing}
              contactTelegramUrl={contactFor(
                planDisplayNameFrom(pricing.planNames, step.planId),
                step.period,
                step.addons,
                step.purchaseKind,
              )}
              contactMailtoUrl={buildUpgradeMailto({
                tenantId,
                slug,
                currentPlan: planName,
                desiredPlan: planDisplayNameFrom(pricing.planNames, step.planId),
                period: step.period,
                addons: step.addons.length > 0 ? addonNamesFor(step.addons) : undefined,
                purchaseKind: step.purchaseKind,
              })}
              onBack={() => setStep({ kind: "plans" })}
              onChooseAba={() =>
                setStep({
                  kind: "aba",
                  planId: step.planId,
                  period: step.period,
                  addons: step.addons,
                  purchaseKind: step.purchaseKind,
                })
              }
            />
          ) : null}

          {step.kind === "aba" ? (
            <AbaQrCheckout
              planId={step.planId}
              period={step.period}
              addons={step.addons}
              purchaseKind={step.purchaseKind}
              contactTelegramUrl={contactFor(
                planDisplayNameFrom(pricing.planNames, step.planId),
                step.period,
                step.addons,
                step.purchaseKind,
              )}
              onClose={handleClose}
              onBack={() =>
                setStep({
                  kind: "pay",
                  planId: step.planId,
                  period: step.period,
                  addons: step.addons,
                  purchaseKind: step.purchaseKind,
                })
              }
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.539.02.832-.15 1.949-.786 6.67-.786 6.67-.348 1.48-.986 1.74-1.588 1.78-.854.056-1.5-.566-2.328-1.11-1.294-.847-2.025-1.373-3.28-2.2-1.45-.956-.51-1.482.316-2.34.216-.224 3.968-3.635 4.043-3.944.009-.039.018-.18-.067-.254-.085-.074-.21-.049-.3-.029-.128.024-2.17 1.38-6.13 4.05-.58.4-1.106.594-1.56.572-.514-.024-1.504-.291-2.24-.53-.902-.292-1.62-.447-1.558-.942.032-.258.386-.523 1.063-.79 4.16-1.81 6.937-3.004 8.33-3.604 3.96-1.705 4.78-2.002 5.319-2.01z" />
    </svg>
  );
}

function EmailIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

function PaymentMethodStep({
  selection,
  summary,
  abaEnabled,
  pricing,
  contactTelegramUrl,
  contactMailtoUrl,
  onBack,
  onChooseAba,
}: {
  selection: CheckoutSelection;
  summary: {
    baseUsd: number;
    items: Array<{ key: string; name: string; amountUsd: number }>;
    totalUsd: number | null;
  };
  abaEnabled: boolean;
  pricing: PricingView;
  contactTelegramUrl: string;
  contactMailtoUrl: string;
  onBack: () => void;
  onChooseAba: () => void;
}) {
  const planLabel = planDisplayNameFrom(pricing.planNames, selection.planId);
  const periodLabel = selection.period === "annual" ? "Annual" : "Monthly";

  const optionClass =
    "group flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-console-border bg-console-panel px-3.5 py-3.5 text-left transition hover:border-brand/45 hover:bg-console-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40";

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div className="space-y-2 rounded-xl border border-console-border bg-console-canvas px-4 py-3.5 text-sm">
        <p className="font-semibold text-console-fg">
          {selection.purchaseKind === "addon"
            ? `Call add-ons for ${planLabel} · ${periodLabel}`
            : `${planLabel} · ${periodLabel}`}
        </p>

        <div className="space-y-1 border-t border-console-border/70 pt-2 text-xs text-console-muted">
          {selection.purchaseKind === "plan" ? (
            <div className="flex items-center justify-between">
              <span>{planLabel} base plan</span>
              <span className="font-medium tabular-nums text-console-fg">
                ${summary.baseUsd.toFixed(2)} USD
              </span>
            </div>
          ) : null}
          {summary.items.map((item) => (
            <div key={item.key} className="flex items-center justify-between">
              <span>{item.name} add-on</span>
              <span className="font-medium tabular-nums text-console-fg">
                +${item.amountUsd.toFixed(2)} USD
              </span>
            </div>
          ))}
        </div>

        {summary.totalUsd != null ? (
          <div className="flex items-center justify-between border-t border-console-border pt-2 text-sm">
            <span className="font-medium text-console-muted">Total due today</span>
            <span className="font-bold tabular-nums text-console-fg">
              ${summary.totalUsd.toFixed(2)} USD
            </span>
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        {abaEnabled ? (
          <button type="button" onClick={onChooseAba} className={optionClass}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/billing/aba-khqr.webp"
              alt=""
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl object-cover shadow-sm ring-1 ring-black/5"
            />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-console-fg">ABA KHQR</span>
                <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                  Instant
                </span>
              </span>
              <span className="mt-0.5 block text-xs text-console-muted">
                Scan QR with any KHQR banking app
              </span>
            </span>
            <ChevronRightIcon className="h-5 w-5 shrink-0 text-console-muted transition group-hover:text-brand" />
          </button>
        ) : null}

        <a
          href={contactTelegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={optionClass}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#229ED9] text-white shadow-sm">
            <TelegramIcon className="h-7 w-7" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-console-fg">Telegram</span>
            <span className="mt-0.5 block text-xs text-console-muted">
              Chat with us to upgrade manually
            </span>
          </span>
          <ChevronRightIcon className="h-5 w-5 shrink-0 text-console-muted transition group-hover:text-brand" />
        </a>

        <a href={contactMailtoUrl} className={optionClass}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-white shadow-sm dark:bg-slate-600">
            <EmailIcon className="h-6 w-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-console-fg">Email</span>
            <span className="mt-0.5 block text-xs text-console-muted">
              Send an upgrade request by email
            </span>
          </span>
          <ChevronRightIcon className="h-5 w-5 shrink-0 text-console-muted transition group-hover:text-brand" />
        </a>
      </div>

      <div className="flex justify-center">
        <button type="button" className="console-btn-secondary cursor-pointer" onClick={onBack}>
          Back to plans
        </button>
      </div>
    </div>
  );
}
