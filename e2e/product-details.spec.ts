import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
});

test('product information supports keyboard expansion, bilingual content and responsive themes', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/products/d01');
  const information = page.getByRole('region', { name: 'Chi tiết sản phẩm' });
  await expect(information.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await expect(information.getByTestId('product-overview')).toContainText('SSD 256 GB');
  await expect(information.locator('dd').filter({ hasText: '1,29 kg' })).toBeHidden();
  const expand = information.locator('summary');
  await expand.focus();
  await page.keyboard.press('Enter');
  await expect(information.locator('dd').filter({ hasText: '1,29 kg' })).toBeVisible();
  const reference = information.getByRole('link', { name: 'Apple (mở trong tab mới)', exact: true });
  await expect(reference).toHaveAttribute('href', 'https://support.apple.com/en-us/111883');
  await expect(reference).toHaveAttribute('rel', 'noopener noreferrer');
  await page.keyboard.press('Enter');
  await expect(information.locator('dd').filter({ hasText: '1,29 kg' })).toBeHidden();

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // Measure both columns in one frame: viewport resizing may move the scroll
    // anchor between separate browser round trips while summary has focus.
    const fitsLayout = await information.evaluate((section) => {
      const overview = section.querySelector('.product-overview')!.getBoundingClientRect();
      const specs = section.querySelector('.product-specifications')!.getBoundingClientRect();
      return window.innerWidth > 820 ? specs.left > overview.right : specs.top > overview.bottom;
    });
    expect(fitsLayout).toBe(true);
    if (width === 390 || width === 1440) {
      await page.evaluate(() => {
        (document.activeElement as HTMLElement)?.blur();
        window.scrollTo(0, 0);
      });
      await page.screenshot({ path: testInfo.outputPath(`product-${width}-light.png`), fullPage: true });
      await information.screenshot({ path: testInfo.outputPath(`information-${width}-light.png`), style: '.site-header, .chat-widget-root { visibility: hidden !important; }' });
    }
  }
  await page.getByTestId('lang-toggle-button').click();
  const englishInformation = page.getByRole('region', { name: 'Product details' });
  await expect(englishInformation.getByRole('heading', { name: 'Specifications' })).toBeVisible();
  await expect(englishInformation.locator('dt').filter({ hasText: 'Processor' })).toBeVisible();
  await expect(englishInformation.getByTestId('product-overview')).toContainText('lightweight design');
  await page.getByTestId('theme-toggle-button').click();
  await englishInformation.screenshot({ path: testInfo.outputPath('information-desktop-dark-en.png'), style: '.site-header, .chat-widget-root { visibility: hidden !important; }' });
  await page.setViewportSize({ width: 320, height: 900 });
  await englishInformation.locator('summary').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(englishInformation.locator('dd').filter({ hasText: '1.29 kg' })).toBeVisible();
  await englishInformation.screenshot({ path: testInfo.outputPath('information-320-dark-en.png'), style: '.site-header, .chat-widget-root { visibility: hidden !important; }' });
  expect(errors).toEqual([]);
});

test('admin can enter, validate, translate, persist and clear details for a new product', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const created = await page.request.post('/api/products', { data: {
    name: 'E2E detailed accessory', category: 'phu-kien', grade: 'A', battery: null,
    price: 190000, stock: 1, image: null, description: '',
  } });
  expect(created.status()).toBe(201);
  const product = await created.json();
  try {
    await page.goto(`/products/${product.id}`);
    const information = page.getByRole('region', { name: 'Chi tiết sản phẩm' });
    await expect(information).toContainText('Thông tin chi tiết đang được cập nhật.');
    await expect(information).toContainText('Cửa hàng đang bổ sung thông số.');
    await page.goto('/admin/products');
    await page.getByTestId(`admin-edit-product-${product.id}`).click();
    const editor = page.locator('.product-details-editor');
    await editor.locator(':scope > summary').click();
    await page.locator('#prod-overview-vi').fill('Phụ kiện nhỏ gọn cho bàn làm việc.');
    await page.locator('#prod-note-vi').fill('Không kèm dây sạc.');
    await page.getByRole('button', { name: 'Thêm thông số', exact: true }).click();
    await page.getByTestId('admin-product-save-button').click();
    await expect(page.locator('#product-details-error')).toContainText('Mỗi thông số cần có tên và giá trị.');
    await expect(page.locator('#product-details-error')).toBeFocused();
    await page.locator('#spec-label-0').fill('Cổng kết nối');
    await page.locator('#spec-value-0').fill('USB-C');
    await page.getByRole('button', { name: 'Thêm thông số', exact: true }).click();
    await page.locator('#spec-label-1').fill(' cổng kết nối ');
    await page.locator('#spec-value-1').fill('USB-A');
    await page.getByTestId('admin-product-save-button').click();
    await expect(page.locator('#product-details-error')).toContainText('Tên thông số bị trùng.');
    await page.getByRole('button', { name: 'Xóa thông số 2', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm nguồn', exact: true }).click();
    await page.locator('#source-label-0').fill('Tài liệu sản phẩm');
    await page.locator('#source-url-0').fill('javascript:alert(1)');
    await page.getByTestId('admin-product-save-button').click();
    await expect(page.locator('#product-details-error')).toContainText('đường dẫn http:// hoặc https:// hợp lệ');
    await page.locator('#source-url-0').fill('https://example.com/product');
    await editor.locator('.product-details-editor-fields > .editor-translation > summary').click();
    await page.locator('#prod-overview-en').fill('A compact accessory for your desk.');
    await editor.locator('.editor-spec .editor-translation > summary').click();
    await page.locator('#spec-label-en-0').fill('Connector');
    await page.locator('#spec-value-en-0').fill('USB-C');
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.getByTestId('admin-product-form').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.getByRole('dialog').screenshot({ path: testInfo.outputPath('admin-details-mobile.png') });
    await page.getByTestId('admin-product-save-button').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goto(`/products/${product.id}`);
    await page.reload();
    await expect(information.getByTestId('product-overview')).toHaveText('Phụ kiện nhỏ gọn cho bàn làm việc.');
    await expect(information.locator('dt')).toHaveText('Cổng kết nối');
    await expect(information.locator('dd')).toHaveText('USB-C');
    await page.getByTestId('lang-toggle-button').click();
    const englishInformation = page.getByRole('region', { name: 'Product details' });
    await expect(englishInformation.getByTestId('product-overview')).toHaveText('A compact accessory for your desk.');
    await expect(englishInformation.locator('dt')).toHaveText('Connector');
    // Missing English notes fall back to the supplied Vietnamese text.
    await expect(englishInformation.getByRole('complementary')).toContainText('Không kèm dây sạc.');
    await page.goto('/admin/products');
    await page.getByTestId(`admin-edit-product-${product.id}`).click();
    await editor.locator(':scope > summary').click();
    await page.locator('#prod-overview-vi').fill('');
    await page.locator('#prod-note-vi').fill('');
    await editor.locator('.product-details-editor-fields > .editor-translation > summary').click();
    await page.locator('#prod-overview-en').fill('');
    await page.getByRole('button', { name: 'Remove specification 1', exact: true }).click();
    await page.getByRole('button', { name: 'Remove source 1', exact: true }).click();
    await page.getByTestId('admin-product-save-button').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const stored = await (await page.request.get(`/api/products/${product.id}`)).json();
    expect(stored.details).toBeNull();
    expect(errors).toEqual([]);
  } finally {
    await page.request.delete(`/api/products/${product.id}`);
  }
});
