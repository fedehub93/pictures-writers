import { HeroSection } from "./hero-section";
import { HomeReviewsView } from "@/modules/reviews";
import { ServicesCta } from "./services-cta";
import { CreativeFeatures } from "./services";
import { LatestNews } from "./latest-news";
import { ContactUs } from "./contact-us";
import { getSettings } from "@/data/settings";

/**
 * The hard-coded Home the platform shipped before an Installation could assign
 * an editorial Page as its front page.
 *
 * It is the fallback seam of ADR-0052: `/` renders it while the Installation
 * has no Home Page, or while the assigned Home has no live version. The
 * brand-removal ticket replaces this component (and its public assets) once the
 * first Installation has published and verified its own Home.
 */
export const LegacyHome = async () => {
  const { contactEmail, siteUrl } = await getSettings();

  return (
    <>
      <HeroSection />
      <HomeReviewsView />
      <ServicesCta />
      <CreativeFeatures />
      <LatestNews />
      <ContactUs contactEmail={contactEmail} siteUrl={siteUrl} />
    </>
  );
};
