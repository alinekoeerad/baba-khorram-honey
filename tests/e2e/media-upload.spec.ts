import { test, expect } from '@playwright/test';

/**
 * Playwright E2E Test Suite for Media Pipeline & Upload Authorization (Phase 3, Task 8)
 * Tests:
 * 1. Unauthenticated access to /admin/products/new is redirected to /admin/login
 * 2. Authenticated admin can access /admin/products/new with zero pageerrors
 */

test.describe('Media Pipeline & Upload Authorization Suite', () => {
  test('unauthenticated user accessing /admin/products/new is redirected to /admin/login', async ({ page }) => {
    await page.goto('/admin/products/new');
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test('authenticated admin can access product media uploader without pageerrors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/admin/login');
    await page.waitForLoadState('networkidle');
    const emailInput = page.locator('input[type="email"]');
    const passwordInput = page.locator('input[type="password"]');
    await expect(async () => {
      await emailInput.click();
      await emailInput.fill('admin@honey.ir');
      await passwordInput.click();
      await passwordInput.fill('NewAdminSecret123');
      await expect(emailInput).toHaveValue('admin@honey.ir');
      await expect(passwordInput).toHaveValue('NewAdminSecret123');
    }).toPass({ timeout: 5000 });
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL('/admin');

    await page.goto('/admin/products/new');
    await expect(page.locator('h1')).toContainText('محصول جدید');
    expect(errors).toEqual([]);
  });
});
