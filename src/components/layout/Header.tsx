"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { HomeLink } from "./HomeLink";
import { MobileMenu } from "./MobileMenu";
import { navigation } from "@/data/navigation";
import { PHONE, PHONE_HREF, WHATSAPP_HREF } from "@/lib/constants";

export function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isMenuOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  // Return focus to the trigger on close (Escape, a nav click, the
  // button itself) — only on an actual open→close transition, never on
  // initial mount.
  useEffect(() => {
    if (!isMenuOpen && wasOpenRef.current) {
      triggerRef.current?.focus();
    }
    wasOpenRef.current = isMenuOpen;
  }, [isMenuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <Container className="relative flex min-h-20 items-center justify-between gap-4">
        <HomeLink className="flex items-center gap-3 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue">
          {/* Source PNG is pre-cropped to the heart mark's actual pixel
              bounds (no chip/border/background) so it reads as a free
              standalone brand mark, not an app icon. Intrinsic
              width/height mirror the asset's own 452:371 ratio. */}
          <Image
            src="/logo_icon_monica.png"
            alt=""
            width={51}
            height={42}
            priority
            className="h-[42px] w-[51px] shrink-0"
          />
          <span className="flex flex-col leading-tight">
            <span className="text-base font-semibold text-foreground">
              Monica Ceruolo
            </span>
            <span className="text-xs text-muted-foreground">Infermiera indipendente</span>
          </span>
        </HomeLink>

        <nav aria-label="Navigazione principale" className="hidden lg:flex lg:items-center lg:gap-8">
          {navigation.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-sm text-sm font-medium whitespace-nowrap text-foreground/80 transition-colors hover:text-editorial-blue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden lg:block">
          {/* Deliberately its own --whatsapp token: the brightest brand
              accent, reserved for this one channel — not brand-blue
              (Monica's own identity/main-CTA colour, one notch calmer)
              so WhatsApp still reads as the more "instant" action. */}
          <a
            href={WHATSAPP_HREF}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-whatsapp px-6 py-3 text-base font-medium text-primary-foreground transition-colors hover:bg-whatsapp-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
          >
            <WhatsAppIcon className="h-[18px] w-[18px] shrink-0" />
            WhatsApp
          </a>
        </div>

        <div className="lg:hidden">
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            aria-expanded={isMenuOpen}
            aria-controls={panelId}
            aria-label={isMenuOpen ? "Chiudi menu" : "Apri menu"}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-border text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
          >
            {isMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </Container>

      {/* Rendered as a sibling below the header row (not inside the flex
          Container) so it expands the header's own document-flow height
          — Hero is pushed down naturally, no overlay/fixed positioning. */}
      {isMenuOpen ? (
        <MobileMenu
          id={panelId}
          navigation={navigation}
          phone={PHONE}
          phoneHref={PHONE_HREF}
          onClose={() => setIsMenuOpen(false)}
        />
      ) : null}
    </header>
  );
}
