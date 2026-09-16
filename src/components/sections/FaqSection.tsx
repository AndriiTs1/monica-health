import { ChevronDown } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { faqItems } from "@/data/faq";

export function FaqSection() {
  return (
    <section
      id="faq"
      className="scroll-mt-[16px] bg-surface py-10 sm:py-16 lg:scroll-mt-[32px] lg:py-20"
      aria-labelledby="faq-heading"
    >
      <Container className="flex flex-col gap-8 lg:gap-10">
        <SectionHeading id="faq-heading" eyebrow="FAQ" title="Domande frequenti" />
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 lg:mx-0 lg:max-w-none lg:gap-4">
          {faqItems.map((item) => (
            <details
              key={item.question}
              className="group rounded-lg border border-border bg-surface-subtle p-4 open:border-brand-blue/30 lg:p-5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-base font-medium text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
                {item.question}
                <ChevronDown
                  className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180 group-open:text-brand-blue"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
