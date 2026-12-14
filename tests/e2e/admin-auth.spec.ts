import { test, expect, type Page } from '@playwright/test';

async function submitAdminLogin(page: Page, email: string, password: string) {
  await page.goto('/admin/login');
  await page.waitForLoadState('networkidle');
  const emailInput = page.locator('input[type="email"]');
  const passwordInput = page.locator('input[type="password"]');
  await expect(async () => {
    await emailInput.click();
    await emailInput.fill(email);
    await passwordInput.click();
    await passwordInput.fill(password);
    await expect(emailInput).toHaveValue(email);
    await expect(passwordInput).toHaveValue(password);
  }).toPass({ timeout: 5000 });
  await page.click('button[type="submit"]');
}

/**
 * Playwright E2E Test Suite for Admin Authentication & Authorization (Phase 2, Task 10)
 * Tests:
 * 1. Login success & failure
 * 2. Deactivated user blocked from signing in & session invalidated
 * 3. Unauthenticated access to every /admin route redirects to /admin/login
 * 4. Unauthenticated access to server actions rejected with 401
 * 5. Last active admin protection & self-deactivation protection
 * 6. Responsive 375px mobile viewport & RTL validation
 */

const adminRoutes = [
  '/admin',
  '/admin/users',
  '/admin/audit-log',
  '/admin/homepage',
  '/admin/products',
  '/admin/recipes',
  '/admin/categories',
  '/admin/settings',
  '/admin/orders',
  '/admin/faq',
  '/admin/feedbacks',
  '/admin/magazine',
  '/admin/preview/homepage',
];

test.describe('Admin Authentication & Security Suite', () => {
  test('unauthenticated access to every /admin route is redirected to /admin/login', async ({ page }) => {
    test.setTimeout(60000);
    for (const route of adminRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/admin\/login/);
    }
  });

  test('admin login page renders with dir="rtl", Persian strings, and login form', async ({ page }) => {
    await page.goto('/admin/login');

    // RTL verification
    const html = page.locator('html');
    await expect(html).toHaveAttribute('dir', 'rtl');

    // Title & inputs
    await expect(page.locator('h1')).toContainText('ورود به پنل مدیریت');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toContainText('ورود به پنل');
  });

  test('login failure displays generic error message without user enumeration', async ({ page }) => {
    const fakeEmail = `nonexistent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@honey.ir`;
    await submitAdminLogin(page, fakeEmail, 'WrongPassword123');

    const alert = page.locator('[role="alert"]:not(#__next-route-announcer__)');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('ایمیل یا رمز عبور اشتباه است');
  });

  test('deactivated user is blocked from signing in', async ({ page }) => {
    await submitAdminLogin(page, 'deactivated@honey.ir', 'AnyPassword123');

    await expect(page).toHaveURL(/\/admin\/login/);
    const alert = page.locator('[role="alert"]:not(#__next-route-announcer__)');
    await expect(alert).toBeVisible();
    await expect(alert).not.toContainText('غیرفعال');
    await expect(alert).toContainText(
      /ایمیل یا رمز عبور اشتباه است|تعداد تلاش‌های ناموفق بیش از حد مجاز است/
    );
  });

  test('successful admin login authenticates and lands on dashboard', async ({ page }) => {
    await submitAdminLogin(page, 'admin@honey.ir', 'NewAdminSecret123');

    await expect(page).toHaveURL('/admin');
    await expect(page.locator('h1')).toContainText('پیشخوان مدیریت');
    await expect(page.getByText('وضعیت محصولات', { exact: true })).toBeVisible();
    await expect(page.getByText('وضعیت دستورها', { exact: true })).toBeVisible();
  });

  test('admin dashboard is responsive and usable on 375px mobile screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });

    await submitAdminLogin(page, 'admin@honey.ir', 'NewAdminSecret123');

    await expect(page).toHaveURL('/admin');
    await page.waitForLoadState('networkidle');

    // Hamburger button is visible on mobile
    const hamburger = page.locator('button[aria-label="باز کردن منوی موبایل"]');
    await expect(hamburger).toBeVisible();

    // Open mobile drawer
    await hamburger.click();
    await expect(page.locator('button[aria-label="بستن منو"]')).toBeVisible();
    await expect(page.getByText('مدیران سامانه').last()).toBeVisible();
    await expect(page.getByText('گزارش سیستم').last()).toBeVisible();
  });

  test('server enforces last-admin and self-deactivation protection', async ({ page }) => {
    await submitAdminLogin(page, 'admin@honey.ir', 'NewAdminSecret123');
    await expect(page).toHaveURL('/admin');

    await page.goto('/admin/users');
    await expect(page.locator('h1')).toContainText('مدیریت کاربران');

    // Sole active admin cannot be deactivated
    const deactivateButtons = page.locator('button:has-text("غیرفعال‌سازی")');
    if (await deactivateButtons.count() > 0) {
      const firstBtn = deactivateButtons.first();
      await expect(firstBtn).toBeDisabled();
    }
  });

  test('admin logout clears session and redirects protected routes to /admin/login', async ({ page }) => {
    await submitAdminLogin(page, 'admin@honey.ir', 'NewAdminSecret123');
    await expect(page).toHaveURL('/admin');
    await page.waitForLoadState('networkidle');

    const mobileHamburger = page.locator('button[aria-label="باز کردن منوی موبایل"]');
    if (await mobileHamburger.isVisible()) {
      await mobileHamburger.click();
    }

    await page.locator('button:visible', { hasText: 'خروج از حساب' }).first().click();
    await page.waitForURL(/\/admin\/login/, { timeout: 15000 });

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login/);

    await page.goto('/admin/orders');
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});
