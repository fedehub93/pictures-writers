import { HeroSection } from "./_components/hero-section";
import { HomeReviewsView } from "@/modules/reviews";
import { ServicesCta } from "./_components/services-cta";
import { CreativeFeatures } from "./_components/services";
import { LatestNews } from "./_components/latest-news";
import { ContactUs } from "./_components/contact-us";
import { getSettings } from "@/data/settings";

const HomePage = async () => {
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

export default HomePage;
