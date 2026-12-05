import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
});

test('featured devices support keyboard selection and quick add respects stock without opening a card', async ({
  page,
}) => {
  await page.goto('/');
  const selectors = page.getByRole('group', { name: 'Chọn thiết bị nổi bật' }).getByRole('button');
  await expect(selectors).toHaveCount(4);
  const firstDevice = await page.getByTestId('hero-spotlight-card').getAttribute('href');
  await selectors.nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(selectors.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(selectors.first()).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('hero-spotlight-card')).not.toHaveAttribute('href', firstDevice!);

  const product = await (await page.request.get('/api/products/d04')).json();
  await page.evaluate(
    (stock: number) =>
      localStorage.setItem(
        'take_ownership_cart_v1',
        JSON.stringify([{ productId: 'd04', quantity: stock - 1 }])
      ),
    product.stock
  );
  await page.reload();
  const quickAdd = page.getByTestId('quick-add-d04');
  await expect(quickAdd).toBeEnabled();
  await quickAdd.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('header-cart-count')).toHaveText(String(product.stock));
  await expect(quickAdd).toBeDisabled();
  await expect(page).toHaveURL('/');
  await expect(page.getByTestId('quick-add-toast')).toContainText(product.name);
  await page.reload();
  await expect(quickAdd).toBeDisabled();
  await expect(page.getByTestId('header-cart-count')).toHaveText(String(product.stock));

  await expect(page.getByTestId('quick-add-d03')).toBeDisabled();
  // The link covers the card photo; click its visual center to exercise that hit area.
  const photo = page
    .locator('article')
    .filter({ has: page.getByTestId('product-card-d03') })
    .locator('.ref-card-media');
  await photo.scrollIntoViewIfNeeded();
  const photoBounds = await photo.boundingBox();
  expect(photoBounds).not.toBeNull();
  await page.mouse.click(
    photoBounds!.x + photoBounds!.width / 2,
    photoBounds!.y + photoBounds!.height / 2
  );
  await expect(page).toHaveURL('/products/d03');
  await expect(page.getByRole('button', { name: 'Thiết bị tạm hết hàng' })).toBeDisabled();
});

test('catalog combines filters, sorting and search, preserves them on reload and resets empty results', async ({
  page,
}) => {
  await page.goto('/');
  const cards = page.locator('[data-testid^="product-card-"]');
  await expect(cards).toHaveCount(10);
  await page.getByTestId('product-sort').selectOption('price_asc');
  await expect(cards.first()).toHaveAttribute('data-testid', 'product-card-d09');
  await expect(cards.last()).toHaveAttribute('data-testid', 'product-card-d01');
  await page.getByTestId('category-pill-laptop').click();
  await page.getByTestId('grade-pill-B').click();
  // These controlled inputs follow the router's asynchronous query-param transition.
  const inStock = page.getByTestId('quick-filter-in-stock');
  const goodBattery = page.getByTestId('quick-filter-good-battery');
  await inStock.click();
  await expect(inStock).toBeChecked();
  await goodBattery.click();
  await expect(goodBattery).toBeChecked();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('data-testid', 'product-card-d02');
  await page.getByTestId('product-search-input').fill('lEnOvO');
  await page.reload();
  await expect(page.getByTestId('product-search-input')).toHaveValue('lEnOvO');
  await expect(page.getByTestId('product-sort')).toHaveValue('price_asc');
  await expect(page.getByTestId('category-pill-laptop')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('grade-pill-B')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('quick-filter-in-stock')).toBeChecked();
  await expect(page.getByTestId('quick-filter-good-battery')).toBeChecked();
  await expect(cards).toHaveCount(1);
  await page.getByTestId('product-search-input').fill('no matching device');
  await expect(page.getByTestId('empty-product-state')).toBeVisible();
  await page.getByTestId('reset-filters-button').click();
  await expect(cards).toHaveCount(10);
  await expect(page.getByTestId('product-search-input')).toHaveValue('');
  await expect(page.getByTestId('product-sort')).toHaveValue('');
  await expect(page).toHaveURL('/');
});

test('catalog recovers from a load failure and an empty store does not keep loading', async ({
  page,
}) => {
  await page.route('**/api/products', (route) =>
    route.fulfill({ status: 500, json: { detail: 'Unable to load products.' } })
  );
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Không thể tải danh sách sản phẩm.');
  await expect(page.getByRole('button', { name: 'Tải lại hồ sơ', exact: true })).toBeVisible();
  await page.unroute('**/api/products');
  await page.getByRole('button', { name: 'Tải lại hồ sơ', exact: true }).click();
  await expect(page.locator('[data-testid^="product-card-"]')).toHaveCount(10);
  await expect(page.getByTestId('hero-spotlight-card')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.route('**/api/products', (route) => route.fulfill({ json: [] }));
  await page.reload();
  await expect(page.getByTestId('empty-product-state')).toBeVisible();
  await expect(page.locator('.device-passport')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.device-passport .skeleton-block')).toHaveCount(0);
  await expect(page.locator('.device-passport')).toContainText(
    'Cửa hàng đang cập nhật danh mục thiết bị.'
  );
});

test('product footer opens the condition guide at its section after the catalog has loaded', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/products/d01');
  await page
    .locator('.ref-footer')
    .getByRole('link', { name: 'Tình trạng máy', exact: true })
    .click();
  await expect(page).toHaveURL('/#condition-guide');
  await expect(page.locator('[data-testid^="product-card-"]')).toHaveCount(10);
  await expect(page.locator('#condition-heading')).toBeInViewport();
  const guide = page.locator('#condition-guide');
  await expect
    .poll(() => guide.evaluate((section) => section.getBoundingClientRect().top))
    .toBeCloseTo(108, 0);
});
