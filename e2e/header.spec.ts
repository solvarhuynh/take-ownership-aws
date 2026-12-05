import { expect, test, type Locator } from '@playwright/test';

async function expectLensAt(lens: Locator, target: Locator) {
  await expect.poll(async () => {
    const glass = await lens.boundingBox();
    const control = await target.boundingBox();
    if (!glass || !control) return Infinity;
    return Math.max(
      Math.abs(glass.x + glass.width / 2 - control.x - control.width / 2),
      Math.abs(glass.y + glass.height / 2 - control.y - control.height / 2),
      Math.abs(glass.width - control.width - 4),
      Math.abs(glass.height - control.height - 4),
    );
  }).toBeLessThan(1);
}

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
});

test('liquid navigation follows interrupted pointer movement, keyboard focus and layout changes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto('/');
  const lens = page.locator('.header-liquid-lens');
  const store = page.getByTestId('nav-store-link');
  const lookup = page.getByTestId('nav-lookup-link');
  const theme = page.getByTestId('theme-toggle-button');
  await expectLensAt(lens, store);

  // Interrupt the lens before it reaches each destination.
  for (const target of [lookup, theme, store, theme, lookup]) {
    const bounds = await target.boundingBox();
    if (!bounds) throw new Error('Header control is missing');
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await page.waitForTimeout(35);
  }
  await expectLensAt(lens, lookup);

  await lookup.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/orders\/lookup$/);
  await expect(lookup).toHaveAttribute('aria-current', 'page');
  await page.mouse.move(0, 250);
  await expectLensAt(lens, lookup);
  await page.keyboard.press('Tab');
  const cart = page.getByTestId('header-cart-link');
  await expect(cart).toBeFocused();
  await expectLensAt(lens, cart);

  await page.getByTestId('lang-toggle-button').click();
  await expect(store).toHaveText('Store');
  await expectLensAt(lens, page.getByTestId('lang-toggle-button'));
  await page.setViewportSize({ width: 375, height: 812 });
  await expectLensAt(lens, page.getByTestId('lang-toggle-button'));
  await theme.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expectLensAt(lens, theme);
  await page.setViewportSize({ width: 320, height: 812 });
  await expectLensAt(lens, theme);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('reduced motion settles the lens immediately and keeps navigation usable', async ({ page }) => {
  await page.goto('/');
  const lookup = page.getByTestId('nav-lookup-link');
  const lens = page.locator('.header-liquid-lens');
  await lookup.hover();
  // Changing the preference also cancels motion already in progress.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expectLensAt(lens, lookup);
  expect(await lens.evaluate((element) => element.getAnimations().length)).toBe(0);
  await page.getByTestId('theme-toggle-button').focus();
  await expectLensAt(lens, page.getByTestId('theme-toggle-button'));
  expect(await lens.evaluate((element) => element.getAnimations().length)).toBe(0);
  await lookup.click();
  await expect(page).toHaveURL(/\/orders\/lookup$/);
});
