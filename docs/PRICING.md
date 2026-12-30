# Pricing source (Cloudflare R2)

Plan prices, limits, and copy come from one JSON document in R2. The app reads it from
`PRICING_JSON_URL`, so prices change by re-uploading the file, without a redeploy.

**Used by:** the landing pricing cards, the dashboard plan picker, the plan name shown
in the console, and the **ABA checkout amount** (the amount charged). They all read the
same document.

## Current setup

```
PRICING_JSON_URL=https://pub-653e66b50904452885eab2822eb3a550.r2.dev/pricings/latest.json
```

`PRICING_JSON_URL` is required. Without it, pricing cannot load and pages that show
prices fail. Set it locally in `.env` and on every hosting environment.

## How loading behaves

- The document is refetched at most every 5 minutes (`REVALIDATE_SECONDS` in
  `src/lib/pricing-source.ts`). The homepage is static, so its `revalidate = 300` in
  `src/app/(marketing)/page.tsx` must stay in step with that value.
- If R2 is unreachable or returns a malformed document, the last copy this process loaded
  keeps being served, and the error is logged as `[pricing] R2 unavailable`.
- If no copy has loaded yet (for example, R2 is down at process start), pricing pages
  error. The message is `could not load pricing from PRICING_JSON_URL`.
- `next build` also fetches the document (the homepage is prerendered), so the build
  needs `PRICING_JSON_URL` set and R2 reachable.

## Updating prices

1. Edit the JSON. Keep the same structure. Required top-level fields: `currency`,
   `plans` (non-empty), `faqs`, `billingPeriods.monthly`, `billingPeriods.annual`,
   `display`. The shape is typed in `src/lib/pricing-types.ts`.
2. Upload it to the same object. For example:
   ```bash
   npx wrangler r2 object put <bucket>/pricings/latest.json \
     --file=<local-file>.json --content-type=application/json --remote
   ```
3. Wait up to 5 minutes for the site to pick it up. No redeploy is needed.

The file's `notes` field documents the locked definitions (active chatter, message
counting, participant-minutes). Read it before changing counts or limits.

## What the JSON controls

Everything below is read from the document. Editing it changes the site without a
code change.

| What | JSON field |
|------|-----------|
| Plans shown, order, names, prices, features, CTAs | `plans[]` (`name`, `tag`, `subPriceNote`, `price.monthly`, `price.display`, `builtFor`, `cta`, `highlighted`, `badge`, `hidden`, `excludedFeatures`, `salesHighlights`, `sdks`, `supportChannel`, limits under `activeChatters`, `chat`, `storage`, `calls`) |
| Optional modular call add-ons (Voice Call, Video Call, etc.) | `addons[]` (`key`, `name`, `description`, `icon`, `color`, `plans.<planId>.monthly`, `plans.<planId>.annualMonthly`, `plans.<planId>.note`, `plans.<planId>.packSummary`). Omit `addons` to use built-in Voice & Video defaults; set `addons: []` to hide add-ons. |
| Annual discount | `billingPeriods.annual.discount` (annual base price = monthly × 12 × (1 − discount), unless `plans[].price.annual` is set; add-on annual monthly-equivalent = monthly × (1 − discount), unless `annualMonthly` is set) |
| Default billing period | `display.defaultBillingPeriod` (`monthly` or `annual`) |
| Plan that sets the SEO "high price" | `display.schemaHighPricePlanId` |
| Currency | `currency` |
| FAQs | `faqs[]` |
| Homepage heading, eyebrow, intro | `display.pricingEyebrow`, `display.pricingHeadline`, `display.pricingHighlightIntro` |
| Add-ons & comparison copy | `display.addonsTitle`, `display.addonsSubtitle`, `display.addonsEligibleNote`, `display.comparisonTitle`, `display.participantMinutesNote` |
| Monthly-billing note under the toggle | `display.monthlyBillingNote` |
| "Billed monthly" label on cards | `display.billedMonthlyLabel` |

Notes:
- A plan with `hidden: true` is not shown. A plan with a numeric `price.monthly` above
  zero can be bought (ABA checkout and plan picker). Plans with only `price.display`
  (for example "Custom") show a contact link.
- The "Pro or Scale" text in the upgrade message comes from the purchasable plan names,
  so it updates with the plans.
- `{<planId>YearlySavings}` placeholders in copy (such as `{proYearlySavings}` and
  `{scaleYearlySavings}`) are filled dynamically for every plan in `plans[]`.
- Optional `display`, `addons`, and plan comparison fields fall back to built-in wording
  from `src/lib/pricing.ts` when omitted from an older R2 document.
- See `src/test-fixtures/pricing.fixture.json` for a complete v1.9.0 R2 JSON example
  including `voice` and `video` call add-ons (`monthly` + `includedMinutesPerMonth`).
- See `docs/CALL_ADDONS_GATEWAY_SPEC.md` for the `gateway-go` migration, Console API
  contract, and LiveKit quota enforcement required for self-serve add-on checkout.

## Local development

Keep `PRICING_JSON_URL` in `.env` pointing at R2 (or a staging copy). Restart the dev
server after changing it.

Tests use a copy of the document in `src/test-fixtures/pricing.fixture.json`. That file
is for tests only and is not read by the app.
