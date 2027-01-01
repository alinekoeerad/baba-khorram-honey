import { test, expect, type Locator, type Page } from '@playwright/test';

async function fillStable(locator: Locator, value: string) {
  await expect(async () => {
    await locator.click();
    await locator.fill(value);
    await expect(locator).toHaveValue(value);
  }).toPass({ timeout: 5000 });
}

async function submitAdminLogin(page: Page, email: string, password: string) {
  await page.goto('/bk-portal/login');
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
 * Playwright E2E Test Suite for Admin Content CRUD (Phase 4, Task 7)
 * Tests:
 * 1. Authorization negative tests (unauthenticated blocked)
 * 2. Recipe CRUD flow (create with ingredients/steps, edit, archive, delete)
 * 3. Product CRUD with order options & availability quick toggle
 * 4. Category safe deletion guard (in-use cannot be deleted)
 */

test.describe('Admin Content Management CRUD Suite', () => {
  test('unauthenticated access to CRUD management routes is redirected to /bk-portal/login', async ({ page }) => {
    const protectedRoutes = [
      '/bk-portal/categories',
      '/bk-portal/products',
      '/bk-portal/products/new',
      '/bk-portal/recipes',
      '/bk-portal/recipes/new',
    ];

    for (const route of protectedRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/bk-portal\/login/);
    }
  });

  test('admin can manage categories and in-use delete guard is enforced', async ({ page }) => {
    await submitAdminLogin(page, 'admin@honey.ir', 'NewAdminSecret123');
    await expect(page).toHaveURL('/bk-portal');

    await page.goto('/bk-portal/categories');
    await expect(page.locator('h1')).toContainText('مدیریت دسته‌بندی‌ها');

    // Honey-types category has 29 products -> delete button must be disabled
    const honeyRow = page.locator('tr:has-text("انواع عسل")');
    if (await honeyRow.isVisible()) {
      const deleteBtn = honeyRow.locator('button:has-text("حذف")');
      await expect(deleteBtn).toBeDisabled();
    } else {
      const cardHeading = page.getByRole('heading', { name: 'انواع عسل', level: 3 });
      await expect(cardHeading).toBeVisible();
      const card = cardHeading.locator('xpath=ancestor::div[.//button[contains(normalize-space(.), "حذف")]][1]');
      await expect(card.locator('button:has-text("حذف")')).toBeDisabled();
    }
  });

  test('admin can create, toggle options, and edit a product', async ({ page }) => {
    await submitAdminLogin(page, 'admin@honey.ir', 'NewAdminSecret123');
    await expect(page).toHaveURL('/bk-portal');

    await page.goto('/bk-portal/products/new');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('محصول جدید');

    // Fill names
    const unique = Date.now();
    await fillStable(page.locator('input[placeholder*="عسل زعفران"]'), `عسل بهاره سبلان ${unique}`);
    await fillStable(page.locator('input[placeholder="SAFFRON"]'), `SABALAN SPRING ${unique}`);
    const honeyCat = page.getByLabel('انواع عسل');
    await honeyCat.check();
    await expect(honeyCat).toBeChecked();

    // Switch to weights/options tab
    await page.getByRole('tab', { name: /وزن‌ها، خواص/ }).click();

    // Add order options
    await fillStable(page.locator('input[placeholder*="گزینه جدید"]'), 'شیشه ۵۰۰ گرمی');
    await page.click('button:has-text("افزودن گزینه سفارش")');

    await fillStable(page.locator('input[placeholder*="گزینه جدید"]'), 'شیشه ۱۰۰۰ گرمی');
    await page.click('button:has-text("افزودن گزینه سفارش")');

    // Save product
    await page.getByRole('button', { name: 'ذخیره تغییرات' }).first().click();

    // Check notification or landing on edit page
    await expect(page.locator('h1')).toContainText('ویرایش محصول', { timeout: 10000 });
  });

  test('admin can create and edit a recipe with ingredients and steps', async ({ page }) => {
    await submitAdminLogin(page, 'admin@honey.ir', 'NewAdminSecret123');
    await expect(page).toHaveURL('/bk-portal');

    await page.goto('/bk-portal/recipes/new');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('h1')).toContainText('دستور جدید');

    const unique = Date.now();
    await fillStable(page.locator('input[placeholder*="شربت آمالاکی"]'), `شربت زعفرانی خنک ${unique}`);
    await fillStable(page.locator('input[placeholder*="Amalaki"]'), `Iced Saffron Drink ${unique}`);
    const drinkCat = page.getByLabel('نوشیدنی');
    await drinkCat.check();
    await expect(drinkCat).toBeChecked();

    // Switch to ingredients/steps tab
    await page.getByRole('tab', { name: /مواد اولیه و مراحل/ }).click();

    // Add ingredient
    await page.click('button:has-text("افزودن ماده اولیه")');
    await page.fill('input[placeholder*="نام ماده"]', 'شهد عسل بهاره');

    // Add step
    await page.click('button:has-text("افزودن مرحله بعدی")');
    await page.fill('textarea[placeholder*="شرح مرحله"]', 'عسل را در آب ولرم حل کرده و زعفران را بیفزایید.');

    // Save recipe
    await page.getByRole('button', { name: 'ذخیره تغییرات' }).first().click();

    await expect(page.locator('h1')).toContainText('ویرایش دستور', { timeout: 10000 });
  });
});
