import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
});

test('language switching preserves filters, cart and checkout draft, and completes an English order', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?category=phu-kien');
  await page.getByTestId('lang-toggle-button').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/category=phu-kien/);
  await expect(page.getByTestId('nav-store-link')).toHaveText('Store');
  await page.getByTestId('product-card-d09').click();
  const zoom = page.getByRole('button', { name: 'Zoom Sạc USB-C 20 W photo' });
  await zoom.click();
  await expect(page.getByRole('button', { name: 'Close enlarged photo' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(zoom).toBeFocused();
  await zoom.click();
  await page.mouse.click(4, 4);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(zoom).toBeFocused();
  await page.getByTestId('product-add-to-cart-button').click();
  await page.getByTestId('header-cart-link').click();
  await expect(page.getByTestId('cart-total')).toHaveText('220.000 ₫');
  await page.reload();
  await expect(page.getByTestId('header-cart-count')).toHaveText('1');
  await expect(page.getByTestId('nav-store-link')).toHaveText('Store');
  await page.getByTestId('cart-checkout-button').click();
  await page.getByTestId('checkout-name-input').fill('English Shopper');
  await page.getByTestId('checkout-submit-button').click();
  await expect(page.getByTestId('checkout-phone-error')).toHaveText('Phone number is required.');
  await page.getByTestId('lang-toggle-button').click();
  await expect(page.getByTestId('checkout-name-input')).toHaveValue('English Shopper');
  await expect(page.getByTestId('checkout-phone-error')).toHaveText('Vui lòng nhập số điện thoại.');
  await expect(page.getByTestId('header-cart-count')).toHaveText('1');
  await page.getByTestId('lang-toggle-button').click();
  await page.getByTestId('checkout-phone-input').fill('0987654321');
  await page.getByTestId('checkout-email-input').fill('english@example.com');
  await page.getByTestId('checkout-address-input').fill('12 Le Loi, Ho Chi Minh City');
  await page.getByTestId('checkout-submit-button').click();
  await expect(page.getByRole('heading', { name: 'Order received' })).toBeVisible();
  await expect(page.getByTestId('confirmation-order-total')).toHaveText('220.000 ₫');
  await expect(page.getByTestId('confirmation-order-code')).toHaveText(/^TO-\d{8}-[A-F0-9]{8}$/);
  await page.getByTestId('nav-lookup-link').click();
  await page.getByTestId('lookup-phone-input').fill('0987654321');
  await page.getByTestId('lookup-submit-button').click();
  await expect(page.getByTestId('lookup-results-panel')).toContainText('220.000 ₫');
  await page.getByTestId('lookup-phone-input').fill('0123456789');
  await expect(page.getByTestId('lookup-results-panel')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('English admin forms validate blank numbers and support create, edit, cancel and delete with keyboard focus', async ({ page }) => {
  await page.goto('/admin/products');
  await page.getByTestId('lang-toggle-button').click();
  await expect(page.getByTestId('admin-products-table')).toBeVisible();
  const add = page.getByTestId('admin-add-product-button');
  await add.click();
  const dialog = page.getByRole('dialog', { name: 'Add a new product' });
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('admin-product-name-input')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByTestId('admin-product-save-button')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('admin-product-name-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(add).toBeFocused();
  await add.click();
  await page.getByTestId('admin-product-name-input').fill('E2E bilingual accessory');
  await page.getByTestId('admin-product-category-select').selectOption('phu-kien');
  await expect(page.getByTestId('admin-product-battery-input')).toBeDisabled();
  await page.getByTestId('admin-product-price-input').fill('');
  await page.getByTestId('admin-product-save-button').click();
  await expect(page.getByTestId('admin-product-form-error')).toContainText('whole price in VND');
  await page.getByTestId('admin-product-price-input').fill('0');
  await page.getByTestId('admin-product-stock-input').fill('');
  await page.getByTestId('admin-product-save-button').click();
  await expect(page.getByTestId('admin-product-form-error')).toContainText('whole stock quantity');
  await page.getByTestId('admin-product-stock-input').fill('2');
  await page.getByTestId('admin-product-save-button').click();
  const row = page.getByRole('row').filter({ hasText: 'E2E bilingual accessory' });
  await expect(row).toContainText('Accessory');
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByTestId('admin-product-stock-input').fill('3');
  await page.getByTestId('admin-product-save-button').click();
  await expect(page.getByTestId('admin-product-form')).toHaveCount(0);
  await expect(row).toContainText('3');
  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByTestId('delete-cancel-button')).toBeFocused();
  await page.getByTestId('delete-cancel-button').click();
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByTestId('delete-confirm-button').click();
  await expect(row).toHaveCount(0);
});

test('deleted cart items are visible and block checkout; fetch errors are shown instead of an empty cart', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('take_ownership_cart_v1', JSON.stringify([
    { productId: 'deleted-device', quantity: 1 }, { productId: 'd09', quantity: 1 },
  ])));
  await page.goto('/cart');
  await expect(page.getByTestId('cart-unavailable-deleted-device')).toBeVisible();
  await expect(page.getByTestId('cart-checkout-button')).toBeDisabled();
  await page.goto('/checkout');
  await expect(page.getByRole('heading')).toHaveText('Vui lòng cập nhật giỏ hàng trước khi đặt hàng');
  await page.getByRole('link', { name: 'Quay lại giỏ hàng', exact: true }).click();
  await page.getByTestId('cart-unavailable-deleted-device').getByRole('button').click();
  await expect(page.getByTestId('cart-checkout-button')).toBeEnabled();
  await page.route('**/api/products', (route) => route.fulfill({ status: 500, json: { detail: 'Unable to load products.' } }));
  await page.reload();
  await expect(page.getByRole('alert')).toHaveText('Không thể tải danh sách sản phẩm.');
  await expect(page.getByTestId('empty-cart')).toHaveCount(0);
});

async function assertHeaderLayout(page: Page) {
  const brand = await page.getByTestId('header-brand-link').boundingBox();
  const boxes = await Promise.all(['header-cart-link', 'lang-toggle-button', 'theme-toggle-button'].map((id) => page.getByTestId(id).boundingBox()));
  const [cart, language, theme] = boxes;
  expect(cart && language && theme).toBeTruthy();
  expect(brand!.x + brand!.width).toBeLessThanOrEqual(cart!.x);
  expect(language!.x).toBeGreaterThanOrEqual(cart!.x + cart!.width);
  expect(Math.abs(language!.y - cart!.y)).toBeLessThan(4);
  expect(theme!.x).toBeGreaterThanOrEqual(language!.x + language!.width);
  const header = await page.getByTestId('site-header').boundingBox();
  for (const box of boxes) {
    expect(box!.x).toBeGreaterThanOrEqual(header!.x);
    expect(box!.x + box!.width).toBeLessThanOrEqual(header!.x + header!.width + 1);
  }
  if (page.viewportSize()!.width >= 900) {
    const navigation = await page.getByRole('navigation').boundingBox();
    expect(header!.height).toBeLessThanOrEqual(72);
    expect(Math.abs(navigation!.y - cart!.y)).toBeLessThan(4);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

for (const language of ['vi', 'en']) {
  test(`${language} layout fits desktop, tablet and mobile in light and dark themes`, async ({ page }, testInfo) => {
    await page.goto('/');
    if (language === 'en') await page.getByTestId('lang-toggle-button').click();
    for (const width of [320, 375, 768, 900, 920, 960, 1024, 1080, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await assertHeaderLayout(page);
      if (width === 375 || width === 1440) {
        await page.screenshot({ path: testInfo.outputPath(`home-${width}.png`), fullPage: true });
      }
      if ([320, 375, 900, 1024, 1080, 1440].includes(width)) {
        await page.getByTestId('site-header').screenshot({ path: testInfo.outputPath(`header-${width}.png`) });
      }
    }
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByTestId('theme-toggle-button').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.setViewportSize({ width: 1080, height: 900 });
    await assertHeaderLayout(page);
    await page.getByTestId('site-header').screenshot({ path: testInfo.outputPath('header-desktop-dark.png') });
    await page.setViewportSize({ width: 375, height: 812 });
    await assertHeaderLayout(page);
    await page.getByTestId('product-card-d09').click();
    await page.getByTestId('product-add-to-cart-button').click();
    await page.getByTestId('header-cart-link').click();
    await page.screenshot({ path: testInfo.outputPath('cart-mobile-dark.png'), fullPage: true });
    await page.getByTestId('cart-checkout-button').click();
    await expect(page.getByTestId('checkout-form')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('checkout-mobile-dark.png'), fullPage: true });
    await expect(page.getByTestId('nav-admin-products-link')).toHaveCount(0);
    await page.getByTestId('portal-admin-link').click();
    await expect(page.getByTestId('header-cart-link')).toHaveCount(0);
    await page.getByTestId('admin-add-product-button').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const dialog = await page.getByRole('dialog').boundingBox();
    expect(dialog!.width).toBeLessThan(375);
    await page.screenshot({ path: testInfo.outputPath('admin-modal-mobile-dark.png'), animations: 'disabled' });
    await page.getByTestId('admin-product-save-button').focus();
    await expect(page.getByTestId('admin-product-save-button')).toBeInViewport();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.keyboard.press('Escape');
  });
}
