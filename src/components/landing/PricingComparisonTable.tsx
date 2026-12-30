"use client";

import { Fragment } from "react";

import type {
  BillingPeriod,
  PricingComparisonSection,
  PricingTier,
} from "@/lib/pricing";

export function PricingComparisonTable({
  title,
  sections,
  plans,
  period,
  selectedAddonKeys,
  participantMinutesNote,
}: {
  title: string;
  sections: PricingComparisonSection[];
  plans: PricingTier[];
  period: BillingPeriod;
  selectedAddonKeys: string[];
  participantMinutesNote: string;
}) {
  if (sections.length === 0 || plans.length === 0) return null;

  return (
    <div id="pricing-comparison" className="mt-16 sm:mt-20 scroll-mt-24">
      <div className="mb-6 flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#0096c8] dark:text-[#38bdf8]">
            Plan Breakdown
          </p>
          <h3 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {period === "annual"
            ? "Showing annual billing add-on rates"
            : "Showing monthly billing add-on rates"}
        </p>
      </div>

      {/* Horizontally scrollable comparison card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-sm backdrop-blur dark:border-slate-800/80 dark:bg-slate-900/60">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-900/90">
                <th
                  scope="col"
                  className="sticky left-0 z-10 w-[34%] bg-slate-50/95 px-5 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 backdrop-blur dark:bg-slate-900/95 dark:text-slate-400"
                >
                  Feature
                </th>
                {plans.map((plan) => (
                  <th
                    key={plan.id}
                    scope="col"
                    className={`px-4 py-4 text-center text-sm font-bold text-foreground ${
                      plan.highlighted
                        ? "bg-[#0096c8]/[0.06] dark:bg-[#0096c8]/12"
                        : ""
                    }`}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span className="inline-flex items-center gap-1.5">
                        <span>{plan.name}</span>
                        {plan.highlighted && plan.badge ? (
                          <span className="rounded-full bg-[#0096c8]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#007ba4] dark:text-[#38bdf8]">
                            {plan.badge}
                          </span>
                        ) : null}
                      </span>
                      {plan.tag ? (
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {plan.tag}
                        </span>
                      ) : null}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
              {sections.map((section) => (
                <Fragment key={section.id}>
                  {/* Section divider header */}
                  <tr className="bg-slate-100/75 dark:bg-slate-800/45">
                    <th
                      colSpan={plans.length + 1}
                      scope="colgroup"
                      className="px-5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
                    >
                      {section.title}
                    </th>
                  </tr>

                  {section.rows.map((row) => {
                    const isAddonActive = Boolean(
                      row.addonKey && selectedAddonKeys.includes(row.addonKey),
                    );

                    return (
                      <tr
                        key={row.id}
                        className={`transition-colors ${
                          isAddonActive
                            ? "bg-[#0096c8]/[0.045] dark:bg-[#0096c8]/[0.09]"
                            : "hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                        }`}
                      >
                        <th
                          scope="row"
                          className={`sticky left-0 z-10 px-5 py-3.5 text-xs font-medium text-slate-700 backdrop-blur sm:text-sm dark:text-slate-200 ${
                            isAddonActive
                              ? "bg-[#f2fafd]/95 dark:bg-[#0f2233]/95"
                              : "bg-white/95 dark:bg-slate-900/95"
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span>{row.label}</span>
                            {isAddonActive ? (
                              <span className="inline-flex items-center rounded-full bg-[#0096c8]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#007ba4] dark:text-[#38bdf8]">
                                Active
                              </span>
                            ) : null}
                          </div>
                        </th>

                        {plans.map((plan) => {
                          const cell = row.values[plan.id];
                          const text = cell ? cell[period] : "—";
                          const isMuted = cell?.muted || text === "—";
                          const isIncluded = text.toLowerCase() === "included";

                          return (
                            <td
                              key={plan.id}
                              className={`px-4 py-3.5 text-center text-xs tabular-nums sm:text-sm ${
                                plan.highlighted
                                  ? "bg-[#0096c8]/[0.04] dark:bg-[#0096c8]/[0.08]"
                                  : ""
                              } ${
                                isMuted
                                  ? "text-slate-400 dark:text-slate-600"
                                  : isAddonActive
                                    ? "font-semibold text-[#007ba4] dark:text-[#38bdf8]"
                                    : "font-medium text-slate-700 dark:text-slate-200"
                              }`}
                            >
                              {isIncluded ? (
                                <span className="inline-flex items-center justify-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                  <svg
                                    className="h-3.5 w-3.5"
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
                                  <span>{text}</span>
                                </span>
                              ) : (
                                text
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer note */}
      {participantMinutesNote ? (
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
          <svg
            className="h-3.5 w-3.5 shrink-0 text-[#0096c8] dark:text-[#38bdf8]"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
              clipRule="evenodd"
            />
          </svg>
          <span>{participantMinutesNote}</span>
        </p>
      ) : null}
    </div>
  );
}
