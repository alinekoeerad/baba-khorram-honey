/**
 * ShellLayout Client Coordinator (Phase 5 & 10)
 * Coordinates the public shell: sticky Header with integrated corner contact tab,
 * SearchDrawer, HamburgerDrawer, and honey.com Footer.
 */

'use client';

import React, { useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { PublicChannelItem, PublicSiteSettings } from '@/server/queries/settings';
import type { CategoryNavItem } from './hamburger-drawer';
import { Header } from './header';

const SearchDrawer = dynamic(
  () => import('./search-drawer').then((m) => m.SearchDrawer),
  { ssr: false }
);

const HamburgerDrawer = dynamic(
  () => import('./hamburger-drawer').then((m) => m.HamburgerDrawer),
  { ssr: false }
);

interface ShellLayoutProps {
  settings: PublicSiteSettings;
  contactBarChannels: PublicChannelItem[];
  productCategories: CategoryNavItem[];
  recipeCategories: CategoryNavItem[];
  publishedProductSlugs?: string[];
  footer: React.ReactNode;
  children: React.ReactNode;
}

export function ShellLayout({
  settings,
  contactBarChannels,
  productCategories,
  recipeCategories,
  publishedProductSlugs,
  footer,
  children,
}: ShellLayoutProps) {
  const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const hamburgerButtonRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF8] text-[#2B2017]">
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
      {isSearchOpen && (
        <SearchDrawer
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
        />
      )}

      {/* Hamburger Drawer (Main Navigation Menu) */}
      {isHamburgerOpen && (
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
      )}

      {/* Main Content Area */}
      <main className="flex-1 w-full">{children}</main>

      {/* Authentic honey.com Footer */}
      {footer}
    </div>
  );
}
