import { expect, test } from '@playwright/test';

test('customer browses devices, updates cart quantity, places an order, and admin sees updated stock and order', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  // Keep E2E deterministic and offline-safe if external Google Fonts is slow/unavailable
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );

  // 1. Home page shows all 10 sample devices and sold-out status
  await page.goto('/');
  const cards = page.locator('[data-testid^="product-card-"]');
  await expect(cards).toHaveCount(10);
  await expect(page.getByTestId('sold-out-badge-d03')).toHaveText('Hết hàng');

  // 2. Open MacBook Air M1 (d01, 14.900.000 ₫, stock 4) and add 1 to cart
  await page.getByTestId('product-card-d01').click();
  await expect(page.getByTestId('product-detail-name')).toHaveText('MacBook Air M1');
  await expect(page.getByTestId('product-battery-value')).toHaveText('92%');

  await page.getByTestId('product-add-to-cart-button').click();
  await expect(page.getByTestId('header-cart-count')).toHaveText('1');

  // 3. Open Cart, increase quantity to 2, verify total and header count
  await page.getByTestId('header-cart-link').click();
  await page.getByTestId('cart-qty-increase-d01').click();
  await expect(page.getByTestId('header-cart-count')).toHaveText('2');
  await expect(page.getByTestId('cart-shipping')).toHaveText('0 ₫');
  await expect(page.getByTestId('cart-total')).toHaveText('29.800.000 ₫');

  // 4. Proceed to Checkout, verify required field check, then place order
  await page.getByTestId('cart-checkout-button').click();
  await page.getByTestId('checkout-submit-button').click();
  await expect(page.getByTestId('checkout-name-error')).toBeVisible();

  await page.getByTestId('checkout-name-input').fill('Nguyen Minh Khoa');
  await page.getByTestId('checkout-phone-input').fill('0901234567');
  await page.getByTestId('checkout-email-input').fill('khoa@example.com');
  await page.getByTestId('checkout-address-input').fill('12 Le Loi, District 1, Ho Chi Minh City');
  await page.getByTestId('checkout-submit-button').click();

  // 5. Confirmation page shows order code and total, and cart resets to 0
  await expect(page.getByTestId('order-confirmation-panel')).toBeVisible();
  const orderCode = (await page.getByTestId('confirmation-order-code').textContent())?.trim() ?? '';
  expect(orderCode).toMatch(/^TO-\d{8}-[A-F0-9]+$/);
  await expect(page.getByTestId('confirmation-order-total')).toHaveText('29.800.000 ₫');
  await expect(page.getByTestId('header-cart-count')).toHaveText('0');

  // 6. Switch to Admin portal: Admin Products shows stock lowered from 4 to 2, and Admin Orders shows the new order
  await expect(page.getByTestId('nav-admin-orders-link')).toHaveCount(0);
  await page.getByTestId('portal-admin-link').click();
  await expect(page.getByTestId('admin-product-row-d01')).toContainText('2');

  await page.getByTestId('nav-admin-orders-link').click();
  await expect(page.getByTestId(`admin-order-row-${orderCode}`)).toBeVisible();

  expect(consoleErrors).toEqual([]);
});
