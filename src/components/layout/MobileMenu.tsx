"use client";

import { Phone } from "lucide-react";
import type { NavItem } from "@/types";

interface MobileMenuProps {
  id: string;
  navigation: NavItem[];
  phone: string;
  phoneHref: string;
  onClose: () => void;
}

export function MobileMenu({ id, navigation, phone, phoneHref, onClose }: MobileMenuProps) {
  return (
    <div id={id} className="px-4 pt-2 pb-6 sm:px-6 lg:hidden">
      <nav aria-label="Navigazione mobile" className="flex flex-col gap-1">
        {navigation.map((item) => (
          <a
            key={item.href}
            href={item.href}
            onClick={onClose}
            className="rounded-md px-3 py-3 text-right text-base font-medium text-foreground hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
          >
            {item.label}
          </a>
        ))}
      </nav>
      <a
        href={phoneHref}
        onClick={onClose}
        className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-md bg-brand-blue px-6 py-3 text-base font-medium text-primary-foreground transition-colors hover:bg-brand-blue-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
      >
        <Phone className="h-4 w-4" aria-hidden="true" />
        Chiama {phone}
      </a>
    </div>
  );
}
