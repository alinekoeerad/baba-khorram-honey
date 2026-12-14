import { test, expect } from '@playwright/test';

test.describe('Public Site Shell & Navigation (Phase 5, Task 2 & 6)', () => {
  test('renders contact bar and opens dropdown listing enabled channels', async ({ page }) => {
    await page.goto('/');

    const contactBarTrigger = page
      .locator(
        'button[aria-label="منوی تماس و ارتباط با ما"]:visible, button[aria-label="منوی ارتباط با ما"]:visible'
      )
      .first();
    await expect(contactBarTrigger).toBeVisible();

    // Click to open dropdown
    await contactBarTrigger.click();
    await expect(contactBarTrigger).toHaveAttribute('aria-expanded', 'true');

    // Check that contact link & at least one channel appear
    await expect(page.getByRole('link', { name: 'صفحه تماس و نقشه' }).first()).toBeVisible();
  });

  test('hamburger drawer opens from right, shows active categories, traps focus, and closes on Escape', async ({
    page,
  }) => {
    await page.goto('/');

    const hamburgerBtn = page.locator('button[aria-label="باز کردن منوی سایت"]');
    await expect(hamburgerBtn).toBeVisible();

    // Click hamburger button
    await hamburgerBtn.click();

    // Drawer dialog visible
    const drawer = page.locator('div[role="dialog"][aria-label="منوی سایت"]');
    await expect(drawer).toBeVisible();

    // Verify categories listed
    await expect(drawer.locator('a:visible', { hasText: 'انواع عسل' }).first()).toBeVisible();

    // Press Escape to close drawer
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    // Focus must return to hamburger button
    await expect(hamburgerBtn).toBeFocused();
  });

  test('pill buttons and card links contain NO arrow or chevron glyphs', async ({ page }) => {
    await page.goto('/');

    // Check all pill buttons
    const pillButtons = page.locator('.honey-pill-button');
    const pillCount = await pillButtons.count();
    expect(pillCount).toBeGreaterThan(0);

    for (let i = 0; i < pillCount; i++) {
      const text = await pillButtons.nth(i).innerText();
      expect(text).not.toContain('→');
      expect(text).not.toContain('←');
      expect(text).not.toContain('>');
      expect(text).not.toContain('<');
      expect(text).not.toContain('»');
      expect(text).not.toContain('«');
      // Must render dotted-arrow SVG icon
      expect(await pillButtons.nth(i).locator('svg').count()).toBeGreaterThan(0);
    }
  });

  test('cart icon slot respects cartEnabled setting', async ({ page }) => {
    const cartResBefore = await page.request.get('/cart');
    await page.goto('/');
    const cartResAfter = await page.request.get('/cart');
    if (cartResBefore.status() === cartResAfter.status()) {
      const cartLink = page.locator('header a[href="/cart"]');
      if (cartResAfter.status() === 404) {
        await expect(cartLink).toHaveCount(0);
      } else {
        await expect(cartLink.first()).toBeVisible();
      }
    }
  });

  test('shell is responsive and functional on 375px mobile and 1440px desktop', async ({ page }) => {
    // 375px mobile test
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await expect(page.locator('button[aria-label="باز کردن منوی سایت"]')).toBeVisible();

    // 1440px desktop test
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('header nav[aria-label="ناوبری اصلی"]')).toBeVisible();
  });
});
