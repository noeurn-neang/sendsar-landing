"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";

import { PlanPickerModal } from "@/components/dashboard/PlanPickerModal";
import { Panel, StatusPill } from "@/components/dashboard/ui";
import { AddonIcon } from "@/components/landing/PricingAddonPicker";
import { normalizeAddonKeys, type PricingView } from "@/lib/pricing";

type BillingPanelProps = {
  planId: string;
  planName: string;
  activeAddons: string[];
  tenantId: string;
  slug: string | null;
  abaEnabled: boolean;
  pricing: PricingView;
  upgraded?: boolean;
};

export function BillingPanel({
  planId,
  planName,
  activeAddons,
  tenantId,
  slug,
  abaEnabled,
  pricing,
  upgraded,
}: BillingPanelProps) {
  const [open, setOpen] = useState(false);
  const [initialFocus, setInitialFocus] = useState<"plans" | "addons">("plans");
  const { update } = useSession();

  const normalizedActive = normalizeAddonKeys(activeAddons);
  const eligibleAddons = pricing.addons.filter((addon) => Boolean(addon.byPlan[planId]));
  const activeAddonViews = pricing.addons.filter((addon) =>
    normalizedActive.includes(addon.key),
  );
  const hasAvailableAddonsToBuy = eligibleAddons.some(
    (addon) => !normalizedActive.includes(addon.key),
  );

  // After ABA redirect (?upgraded=1), force JWT to re-read tenants.plan.
  useEffect(() => {
    if (!upgraded) return;
    void update().catch((err) => {
      console.error("[billing] session update after upgrade failed", err);
    });
  }, [upgraded, update]);

  function openModal(focus: "plans" | "addons") {
    setInitialFocus(focus);
    setOpen(true);
  }

  return (
    <div className="space-y-4">
      {upgraded ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-5 py-4 text-sm text-console-fg">
          Subscription updated successfully. Limits now follow your{" "}
          <span className="font-medium">{planName}</span> plan
          {activeAddonViews.length > 0 ? (
            <>
              {" "}
              with{" "}
              <span className="font-medium">
                {activeAddonViews.map((a) => a.name).join(" & ")}
              </span>{" "}
              active
            </>
          ) : null}
          .
        </div>
      ) : null}

      <Panel title="Current plan" description="Synced with your tenant record">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-2xl font-semibold tracking-tight text-console-fg">{planName}</p>
            <p className="mt-1 text-sm text-console-muted">
              {planId === "free"
                ? "Choose a paid plan when you need higher limits or call add-ons."
                : "Change plan or add Voice & Video call add-ons anytime."}
            </p>
          </div>
          <StatusPill tone="success">Active</StatusPill>
        </div>

        {/* Active Call Add-ons Strip */}
        <div className="mt-4 rounded-xl border border-console-border/80 bg-console-canvas/60 px-3.5 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-console-muted">
            Call add-ons
          </p>
          {activeAddonViews.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {activeAddonViews.map((addon) => (
                <span
                  key={addon.key}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <AddonIcon icon={addon.icon} className="h-3.5 w-3.5" />
                  <span>{addon.name}</span>
                  {addon.byPlan[planId]?.packSummary ? (
                    <span className="font-normal opacity-80">
                      ({addon.byPlan[planId].packSummary})
                    </span>
                  ) : null}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs text-console-muted">
              {planId === "free"
                ? "Available on Pro & Scale plans."
                : "No call add-ons active yet."}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            className="console-btn-primary cursor-pointer"
            onClick={() => openModal("plans")}
          >
            {planId === "free" ? "Upgrade" : "Change plan"}
          </button>
          {hasAvailableAddonsToBuy ? (
            <button
              type="button"
              className="console-btn-secondary cursor-pointer"
              onClick={() => openModal("addons")}
            >
              Add call add-ons
            </button>
          ) : null}
        </div>
      </Panel>

      <PlanPickerModal
        open={open}
        onClose={() => setOpen(false)}
        currentPlanId={planId}
        activeAddons={normalizedActive}
        tenantId={tenantId}
        slug={slug}
        planName={planName}
        abaEnabled={abaEnabled}
        pricing={pricing}
        initialFocus={initialFocus}
      />
    </div>
  );
}
