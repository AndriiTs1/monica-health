import { Suspense } from "react";
import { FaqSection } from "@/components/sections/FaqSection";
import { HeroSection } from "@/components/sections/HeroSection";
import { ProcessSection } from "@/components/sections/ProcessSection";
import {
  ReviewsPlaceholder,
  ReviewsSection,
  ReviewsShell,
} from "@/components/sections/ReviewsSection";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { StructuredData } from "@/components/seo/StructuredData";

export default function Home() {
  return (
    <>
      <StructuredData />
      <main id="contenuto" className="flex-1">
        <HeroSection />
        <ServicesSection />
        <ProcessSection />
        <ReviewsShell>
          <Suspense fallback={<ReviewsPlaceholder state="loading" />}>
            <ReviewsSection />
          </Suspense>
        </ReviewsShell>
        <FaqSection />
      </main>
    </>
  );
}
