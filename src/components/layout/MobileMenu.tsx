"use client";

import type { NavItem } from "@/types";

interface MobileMenuProps {
  id: string;
  navigation: NavItem[];
  onClose: () => void;
}

export function MobileMenu({ id, navigation, onClose }: MobileMenuProps) {
  return (
    <div id={id} className="px-4 pt-2 pb-4 sm:px-6 lg:hidden">
      <nav
        aria-label="Navigazione mobile"
        className="flex flex-col items-end gap-1"
      >
        {navigation.map((item) => (
          <a
            key={item.href}
            href={item.href}
            onClick={onClose}
            className="rounded-md px-3 py-2.5 text-right text-base font-medium text-foreground hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
          >
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
