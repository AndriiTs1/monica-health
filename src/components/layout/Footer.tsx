import { Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/Container";
import {
  ADDRESS_LINE1,
  ADDRESS_LINE2,
  EMAIL,
  EMAIL_HREF,
  NAME,
  PHONE,
  PHONE_HREF,
  RCC,
} from "@/lib/constants";

const footerIconClass =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-brand-blue-subtle text-brand-blue";

const contactLinkClass =
  "relative inline-flex w-full min-h-14 lg:min-h-11 items-center justify-center rounded-sm py-1 px-12 lg:w-auto lg:justify-start lg:gap-3 lg:px-0 text-base text-foreground transition-colors hover:text-brand-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface">
      <Container className="flex flex-col gap-6 py-6 max-[359px]:px-3 lg:gap-8 lg:py-12">
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 lg:gap-12">
          {/* LEFT — identity + plain contact information (no buttons) */}
          <div className="flex flex-col items-center gap-3 text-center lg:items-start lg:text-left">
            <div className="hidden lg:block">
              <p className="text-xl font-semibold text-foreground">{NAME}</p>
              <p className="text-sm text-muted-foreground">
                Infermiera indipendente · RCC {RCC}
              </p>
            </div>
            <p className="hidden max-w-sm text-base text-muted-foreground lg:block">
              Assistenza infermieristica a domicilio nel Luganese.
            </p>
            <div className="flex w-full max-w-[325px] flex-col items-center gap-2 lg:w-auto lg:max-w-none lg:items-start">
              <a href={PHONE_HREF} className={contactLinkClass}>
                <span className={`${footerIconClass} absolute left-0 lg:static`} aria-hidden="true">
                  <Phone className="h-5 w-5" strokeWidth={1.8} />
                </span>
                {PHONE}
              </a>
              <a href={EMAIL_HREF} className={contactLinkClass}>
                <span className={`${footerIconClass} absolute left-0 lg:static`} aria-hidden="true">
                  <Mail className="h-5 w-5" strokeWidth={1.8} />
                </span>
                {EMAIL}
              </a>
            </div>
          </div>

          {/* RIGHT — two typography-only groups, anchored to the same
              right edge as the Header/main container (not stretched full
              track width, so short lines don't read as floating/centered). */}
          <div className="flex w-full flex-col items-center gap-4 text-center lg:items-end lg:gap-5 lg:text-left">
            <div className="flex w-full max-w-[325px] flex-col items-center gap-1.5 text-center lg:grid lg:w-max lg:justify-items-end lg:text-right">
              <span className="hidden text-xs font-semibold tracking-wide text-editorial-blue uppercase lg:block">
                Dove lavoro
              </span>
              <p className="relative flex w-full min-h-14 lg:min-h-9 items-center justify-center px-12 text-center lg:w-max lg:justify-start lg:gap-3 lg:px-0 text-sm text-muted-foreground lg:text-right">
                <span className={`${footerIconClass} absolute left-0 lg:static`} aria-hidden="true">
                  <MapPin className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <span className="flex flex-col">
                  <span className="text-xs font-semibold tracking-wide text-editorial-blue uppercase lg:hidden">Dove lavoro</span>
                  <span className="block">Assistenza a domicilio nel Luganese.</span>
                </span>
              </p>
              <p className="relative hidden w-full min-h-9 items-center justify-end pl-12 text-right text-sm font-medium text-foreground lg:flex">
                <span className={`${footerIconClass} absolute left-0`} aria-hidden="true">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.8} />
                </span>
                Riconosciuta dalle casse malati
              </p>
            </div>

            <div className="flex w-full max-w-[325px] flex-col items-center gap-1.5 text-center lg:w-[325px] lg:items-end lg:text-right">
              <span className="text-xs font-semibold tracking-wide text-editorial-blue uppercase">
                Studio
              </span>
              <address className="text-base text-foreground not-italic">
                {ADDRESS_LINE1}
                <br />
                {ADDRESS_LINE2}
              </address>
            </div>
          </div>
        </div>

        <div className="border-t border-border/70 pt-5 text-center lg:text-left">
          <p className="text-sm font-medium text-muted-foreground">
            &copy; {year} {NAME}. Tutti i diritti riservati.
          </p>
        </div>
      </Container>
    </footer>
  );
}
