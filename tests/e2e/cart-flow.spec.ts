import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import fs from 'node:fs';
import path from 'node:path';

function getDatabaseUrl(): string {
  for (const envFile of ['.env.local', '.env']) {
    const fullPath = path.resolve(process.cwd(), envFile);
    if (fs.existsSync(fullPath)) {
      const match = fs.readFileSync(fullPath, 'utf8').match(/^DATABASE_URL=["']?([^"'\r\n]+)["']?/m);
      if (match?.[1]) return match[1];
    }
  }
  return process.env.DATABASE_URL || 'postgresql://honey_admin:ChangeMeSecurePassword123!@127.0.0.1:5432/honey_prod?schema=public';
}

async function setCartEnabled(enabled: boolean): Promise<boolean> {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: getDatabaseUrl() }),
  });
  try {
    const existing = await prisma.siteSettings.findUnique({ where: { id: 1 } });
    const wasEnabled = Boolean(existing?.cartEnabled);
    if (wasEnabled !== enabled) {
      await prisma.siteSettings.update({
        where: { id: 1 },
        data: { cartEnabled: enabled },
      });
    }
    return wasEnabled;
  } finally {
    await prisma.$disconnect();
  }
}

test.describe('Cart and Order Sending Flow (Phase 9 & Addendum A)', () => {
  test.describe.configure({ mode: 'serial' });

  let previousCartEnabled = false;

  test.beforeAll(async () => {
    previousCartEnabled = await setCartEnabled(true);
  });

  test.afterAll(async () => {
    if (!previousCartEnabled) {
      await setCartEnabled(false);
    }
  });

  test('adds product to cart from detail page and updates header badge', async ({ page }) => {
    await page.goto('/products');
    const firstProduct = page.locator('a[href^="/products/"]').first();
    const productUrl = await firstProduct.getAttribute('href');
    expect(productUrl).toBeTruthy();

    await page.goto(productUrl!);

    const addToCartButton = page.getByRole('button', { name: 'افزودن به سبد خرید' });
    await expect(addToCartButton).toBeVisible();
    await addToCartButton.click();

    const feedback = page.locator('span:visible', { hasText: 'به سبد خرید افزوده شد' });
    await expect(feedback).toBeVisible();

    const cartLink = page.locator('header a[href="/cart"]').first();
    await expect(cartLink).toBeVisible();
    await expect(cartLink.locator('span').first()).toBeVisible();
  });

  test('increments, decrements, and removes item on /cart', async ({ page }) => {
    await page.goto('/products');
    const productUrl = await page.locator('a[href^="/products/"]').first().getAttribute('href');
    expect(productUrl).toBeTruthy();

    await page.goto(productUrl!);
    await page.getByRole('button', { name: 'افزودن به سبد خرید' }).click();
    await expect(page.locator('span:visible', { hasText: 'به سبد خرید افزوده شد' })).toBeVisible();

    await page.goto('/cart');
    await expect(page.locator('h1')).toContainText('سبد خرید و ثبت نهایی سفارش');
    await expect(page.getByText('اقلام انتخابی شما')).toBeVisible();

    await page.locator('button[aria-label="افزایش تعداد"]').first().click();
    await expect(page.getByText('تعداد کل اقلام: ۲ عدد')).toBeVisible();

    await page.locator('button[aria-label="کاهش تعداد"]').first().click();
    await expect(page.getByText('تعداد کل اقلام: ۱ عدد')).toBeVisible();

    await page.locator('button[aria-label="حذف از سبد خرید"]').first().click();
    await expect(page.getByText('سبد خرید شما در حال حاضر خالی است')).toBeVisible();
  });

  test('validates Iranian phone and submits order to show confirmation receipt', async ({ page }) => {
    await page.goto('/products');
    const productUrl = await page.locator('a[href^="/products/"]').first().getAttribute('href');
    expect(productUrl).toBeTruthy();

    await page.goto(productUrl!);
    await page.getByRole('button', { name: 'افزودن به سبد خرید' }).click();
    await expect(page.locator('span:visible', { hasText: 'به سبد خرید افزوده شد' })).toBeVisible();

    await page.goto('/cart');
    await expect(page.getByText('اقلام انتخابی شما')).toBeVisible();

    await page.fill('input[placeholder*="علی محمدی"]', 'کاربر تستی');
    await page.fill('input[type="tel"]', '12345');
    await page.getByRole('button', { name: 'ثبت نهایی سفارش' }).click();

    await expect(page.getByText('سفارش شما با موفقیت ثبت شد!')).not.toBeVisible();
    await expect(page.locator('p.text-rose-700').first()).toBeVisible();

    await page.fill('input[type="tel"]', '09123456789');
    await page.getByRole('button', { name: 'ثبت نهایی سفارش' }).click();

    await expect(page.getByText('سفارش شما با موفقیت ثبت شد!')).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('کد پیگیری سفارش:')).toBeVisible();
  });

  test('persists cart lines across page reloads', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      const cartData = {
        lines: [{ optionId: 'opt_test_1', productId: 'prod_test_1', qty: 2 }],
        updatedAt: Date.now(),
      };
      localStorage.setItem('cart:v1', JSON.stringify(cartData));
    });

    await page.reload();

    const stored = await page.evaluate(() => localStorage.getItem('cart:v1'));
    expect(stored).toBeTruthy();
    const parsed = JSON.parse(stored!);
    expect(parsed.lines.length).toBe(1);
    expect(parsed.lines[0].qty).toBe(2);
  });

  test('expires cart after 30 days', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      const thirtyOneDaysAgo = Date.now() - 31 * 24 * 60 * 60 * 1000;
      const expiredCart = {
        lines: [{ optionId: 'opt_old', productId: 'p_old', qty: 1 }],
        updatedAt: thirtyOneDaysAgo,
      };
      localStorage.setItem('cart:v1', JSON.stringify(expiredCart));
    });

    await page.goto('/cart');
    await expect(page.getByText('سبد خرید شما در حال حاضر خالی است')).toBeVisible();
  });

  test('returns friendly error for invalid or unknown share code', async ({ page }) => {
    await page.goto('/o/invalid-code-123456');
    await expect(page.getByText('لینک سفارش یافت نشد')).toBeVisible();
  });
});
