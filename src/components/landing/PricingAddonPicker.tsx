"use client";

import {
  formatCleanPrice,
  type BillingPeriod,
  type PricingAddonView,
  type PricingTier,
} from "@/lib/pricing";
import type { PricingAddonColor, PricingAddonIcon } from "@/lib/pricing-types";

export function AddonIcon({
  icon,
  className = "h-5 w-5",
}: {
  icon: PricingAddonIcon;
  className?: string;
}) {
  if (icon === "video") {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
        <rect x="2" y="6" width="14" height="12" rx="2" />
      </svg>
    );
  }

  if (icon === "sparkles") {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
        <path d="M20 3v4" />
        <path d="M22 5h-4" />
      </svg>
    );
  }

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

const ACCENT_STYLES: Record<
  PricingAddonColor,
  {
    selectedCard: string;
    iconBg: string;
    iconSelectedBg: string;
    priceText: string;
    chipSelected: string;
    pillBg: string;
  }
> = {
  brand: {
    selectedCard:
      "border-[#0096c8] bg-[#0096c8]/[0.06] ring-1 ring-[#0096c8]/40 shadow-lg shadow-[#0096c8]/10 dark:border-[#38bdf8]/70 dark:bg-[#0096c8]/12 dark:ring-[#38bdf8]/30",
    iconBg:
      "bg-[#0096c8]/10 text-[#0096c8] dark:bg-[#0096c8]/20 dark:text-[#38bdf8]",
    iconSelectedBg: "bg-[#0096c8] text-white shadow-sm shadow-[#0096c8]/30",
    priceText: "text-[#007ba4] dark:text-[#38bdf8]",
    chipSelected: "bg-[#0096c8] text-white shadow-sm shadow-[#0096c8]/25",
    pillBg:
      "border-[#0096c8]/20 bg-[#0096c8]/10 text-[#007ba4] dark:border-[#38bdf8]/25 dark:bg-[#0096c8]/15 dark:text-[#7dd3fc]",
  },
  indigo: {
    selectedCard:
      "border-indigo-500 bg-indigo-500/[0.06] ring-1 ring-indigo-500/40 shadow-lg shadow-indigo-500/10 dark:border-indigo-400/70 dark:bg-indigo-500/12 dark:ring-indigo-400/30",
    iconBg:
      "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
    iconSelectedBg: "bg-indigo-600 text-white shadow-sm shadow-indigo-500/30",
    priceText: "text-indigo-600 dark:text-indigo-300",
    chipSelected: "bg-indigo-600 text-white shadow-sm shadow-indigo-500/25",
    pillBg:
      "border-indigo-500/20 bg-indigo-500/10 text-indigo-700 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-200",
  },
  violet: {
    selectedCard:
      "border-violet-500 bg-violet-500/[0.06] ring-1 ring-violet-500/40 shadow-lg shadow-violet-500/10 dark:border-violet-400/70 dark:bg-violet-500/12 dark:ring-violet-400/30",
    iconBg:
      "bg-violet-500/10 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300",
    iconSelectedBg: "bg-violet-600 text-white shadow-sm shadow-violet-500/30",
    priceText: "text-violet-600 dark:text-violet-300",
    chipSelected: "bg-violet-600 text-white shadow-sm shadow-violet-500/25",
    pillBg:
      "border-violet-500/20 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-500/15 dark:text-violet-200",
  },
  emerald: {
    selectedCard:
      "border-emerald-500 bg-emerald-500/[0.06] ring-1 ring-emerald-500/40 shadow-lg shadow-emerald-500/10 dark:border-emerald-400/70 dark:bg-emerald-500/12 dark:ring-emerald-400/30",
    iconBg:
      "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
    iconSelectedBg: "bg-emerald-600 text-white shadow-sm shadow-emerald-500/30",
    priceText: "text-emerald-600 dark:text-emerald-300",
    chipSelected: "bg-emerald-600 text-white shadow-sm shadow-emerald-500/25",
    pillBg:
      "border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200",
  },
};

export function getAddonPillClass(color: PricingAddonColor): string {
  return ACCENT_STYLES[color].pillBg;
}

export function PricingAddonPicker({
  addons,
  plans,
  period,
  currency,
  title,
  subtitle,
  selectedKeys,
  onToggle,
  onClear,
}: {
  addons: PricingAddonView[];
  plans: PricingTier[];
  period: BillingPeriod;
  currency: string;
  title: string;
  subtitle: string;
  selectedKeys: string[];
  onToggle: (key: string) => void;
  onClear: () => void;
}) {
  if (addons.length === 0) return null;

  const isAnnual = period === "annual";
  const selectedCount = selectedKeys.length;
  const desktopGridClass =
    addons.length === 1
      ? "sm:grid sm:grid-cols-1 sm:max-w-md sm:mx-auto"
      : addons.length === 2
        ? "sm:grid sm:grid-cols-2 sm:max-w-4xl sm:mx-auto"
        : "sm:grid sm:grid-cols-3";

  return (
    <div className="mb-10">
      {/* Header row with title + live selected count badge */}
      <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
            {title}
          </h3>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
              selectedCount > 0
                ? "bg-[#0096c8]/15 text-[#007ba4] ring-1 ring-[#0096c8]/30 dark:bg-[#0096c8]/20 dark:text-[#38bdf8]"
                : "border border-slate-200/80 bg-slate-100/80 text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                selectedCount > 0 ? "bg-[#0096c8] dark:bg-[#38bdf8]" : "bg-slate-400"
              }`}
            />
            {selectedCount === 0
              ? "Optional"
              : `${selectedCount} selected`}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <p className="hidden text-xs text-slate-500 dark:text-slate-400 md:block">
            {subtitle}
          </p>
          {selectedCount > 0 ? (
            <button
              type="button"
              onClick={onClear}
              className="cursor-pointer text-xs font-semibold text-slate-500 underline-offset-4 transition hover:text-foreground hover:underline dark:text-slate-400 dark:hover:text-white"
            >
              Reset
            </button>
          ) : null}
        </div>
      </div>

      {/* Mobile horizontal snap scroll row; Tablet & Desktop clean grid */}
      <div
        className={`flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:gap-4 sm:overflow-visible ${desktopGridClass}`}
      >
        {addons.map((addon) => {
          const isSelected = selectedKeys.includes(addon.key);
          const accent = ACCENT_STYLES[addon.color];
          const fromPrice = isAnnual ? addon.fromAnnualMonthly : addon.fromMonthly;
          const fromFormatted =
            fromPrice != null
              ? `from +${formatCleanPrice(fromPrice, currency)}/mo`
              : null;

          const planNotes = plans
            .map((plan) => {
              const offer = addon.byPlan[plan.id];
              if (!offer || !offer.note) return null;
              return { planName: plan.name, note: offer.note };
            })
            .filter((item): item is { planName: string; note: string } => item !== null);

          return (
            <button
              key={addon.key}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onToggle(addon.key)}
              className={`group relative flex w-[80vw] max-w-[300px] shrink-0 snap-start cursor-pointer flex-col justify-between rounded-2xl border p-4 sm:w-auto sm:max-w-none sm:p-5 text-left backdrop-blur transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0096c8] ${
                isSelected
                  ? accent.selectedCard
                  : "border-slate-200/80 bg-white/75 shadow-sm hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md dark:border-slate-800/80 dark:bg-slate-900/55 dark:hover:border-slate-700 dark:hover:bg-slate-900/80"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        isSelected ? accent.iconSelectedBg : accent.iconBg
                      }`}
                    >
                      <AddonIcon icon={addon.icon} className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-foreground sm:text-base">
                          {addon.name}
                        </span>
                      </div>
                      {fromFormatted ? (
                        <p className={`text-xs font-semibold tabular-nums ${accent.priceText}`}>
                          {fromFormatted}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {/* Interactive + Add / ✓ Selected pill */}
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      isSelected
                        ? accent.chipSelected
                        : "border border-slate-200/90 bg-slate-100/80 text-slate-700 group-hover:border-slate-300 group-hover:bg-slate-200/70 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:group-hover:border-slate-600"
                    }`}
                  >
                    {isSelected ? (
                      <>
                        <svg
                          className="h-3 w-3"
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
                        <span>Selected</span>
                      </>
                    ) : (
                      <span>+ Add</span>
                    )}
                  </span>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {addon.description}
                </p>
              </div>

              {planNotes.length > 0 ? (
                <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-slate-200/60 pt-3 dark:border-slate-800/80">
                  {planNotes.map((item) => (
                    <span
                      key={item.planName}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200/70 bg-slate-50/90 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700/70 dark:bg-slate-800/70 dark:text-slate-300"
                    >
                      <span className="font-semibold text-foreground">{item.planName}:</span>
                      <span>{item.note}</span>
                    </span>
                  ))}
                </div>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
