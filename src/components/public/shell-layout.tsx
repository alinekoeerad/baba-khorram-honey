/**
 * ShellLayout Client Coordinator (Phase 5 & 10)
 * Coordinates the public shell: sticky Header with integrated corner contact tab,
 * SearchDrawer, HamburgerDrawer, and honey.com Footer.
 */

'use client';

import React, { useState, useRef } from 'react';
import { PublicChannelItem, PublicSiteSettings } from '@/server/queries/settings';
import { CategoryNavItem, HamburgerDrawer } from './hamburger-drawer';
import { Header } from './header';
import { SearchDrawer } from './search-drawer';
import { Footer } from './footer';
import { CardPaletteProvider } from '@/lib/card-palette-context';

interface ShellLayoutProps {
  settings: PublicSiteSettings;
  contactBarChannels: PublicChannelItem[];
  footerChannels: PublicChannelItem[];
  productCategories: CategoryNavItem[];
  recipeCategories: CategoryNavItem[];
  publishedProductSlugs?: string[];
  children: React.ReactNode;
}

export function ShellLayout({
  settings,
  contactBarChannels,
  footerChannels,
  productCategories,
  recipeCategories,
  publishedProductSlugs,
  children,
}: ShellLayoutProps) {
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const hamburgerButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <CardPaletteProvider palette={settings.cardPalette}>
      <div className="min-h-screen flex flex-col bg-[#FDFBF8] text-[#2B2017]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:right-2 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#2B2017] focus:text-white focus:font-black focus:border-2 focus:border-[#F59E0B] focus:shadow-xl"
        >
          پرش به محتوای اصلی
        </a>
        {/* Sticky Header with integrated honey.com corner Contact Tab & Logo */}
        <Header
          siteNameFa={settings.siteNameFa}
          cartEnabled={settings.cartEnabled}
          logo={settings.logo}
          channels={contactBarChannels}
          publishedProductSlugs={publishedProductSlugs}
          onOpenSearch={() => setIsSearchOpen((prev) => !prev)}
          onOpenHamburger={() => setIsHamburgerOpen(true)}
          hamburgerButtonRef={hamburgerButtonRef}
        />

        {/* Search Drawer */}
        <SearchDrawer
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
        />

        {/* Hamburger Drawer (Main Navigation Menu) */}
        <HamburgerDrawer
          isOpen={isHamburgerOpen}
          onClose={() => setIsHamburgerOpen(false)}
          onOpenSearch={() => {
            setIsHamburgerOpen(false);
            setIsSearchOpen(true);
          }}
          productCategories={productCategories}
          recipeCategories={recipeCategories}
          triggerRef={hamburgerButtonRef}
        />

        {/* Main Content Area */}
        <main id="main-content" className="flex-1 w-full">{children}</main>

        {/* Authentic honey.com Footer */}
        <Footer
          settings={settings}
          channels={footerChannels}
          publishedProductSlugs={publishedProductSlugs}
        />
      </div>
    </CardPaletteProvider>
  );
}
