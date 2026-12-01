import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { PricingHighlight } from "@/components/landing/PricingHighlight";
import { HomeJsonLd } from "@/components/seo/HomeJsonLd";
import { getPricingView } from "@/lib/pricing-source";
import { createMetadata } from "@/lib/seo";
import { siteConfig } from "@/lib/site";

export const metadata = createMetadata({
  title: `${siteConfig.name} | Headless Chat API for B2B Platforms`,
  absoluteTitle: true,
  description: siteConfig.description,
  path: "/",
  keywords: [
    ...siteConfig.keywords,
    "CometChat alternative",
    "Sendbird alternative",
    "headless messaging API",
    "platform chat integration",
    "marketplace chat API",
    "delivery app chat",
  ],
});

/** Keep in step with REVALIDATE_SECONDS in `src/lib/pricing-source.ts` (300s). */
export const revalidate = 300;

export default async function HomePage() {
  const pricing = await getPricingView();
  return (
    <>
      <HomeJsonLd />
      <Hero />
      <HowItWorks />
      <PricingHighlight pricing={pricing} />
    </>
  );
}
