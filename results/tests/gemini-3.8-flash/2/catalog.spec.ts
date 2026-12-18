import { test, expect } from '@playwright/test';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('displays all 8 products in default Featured order with name, category, price, and Add to cart button', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
    await expect(products).toHaveCount(8);

    const expectedProducts = [
      { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00' },
      { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00' },
      { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00' },
      { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00' },
      { name: 'Earl Grey', category: 'Tea', price: '$9.50' },
      { name: 'Chamomile', category: 'Tea', price: '$8.00' },
      { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00' },
      { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00' },
    ];

    for (let i = 0; i < expectedProducts.length; i++) {
      const item = products.nth(i);
      await expect(item.getByRole('heading', { level: 3 })).toHaveText(expectedProducts[i].name);
      await expect(item).toContainText(expectedProducts[i].category);
      await expect(item).toContainText(expectedProducts[i].price);
      await expect(item.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('stock counts are not shown on product cards', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
    const count = await products.count();
    for (let i = 0; i < count; i++) {
      const text = await products.nth(i).innerText();
      expect(text).not.toMatch(/\b\d+\s+in\s+stock\b/i);
      expect(text).not.toMatch(/stock:\s*\d+/i);
    }
  });

  test('out of stock product Earl Grey shows "Out of stock" and Add to cart is disabled', async ({ page }) => {
    const earlGrey = page.getByRole('listitem', { name: 'Earl Grey' });
    await expect(earlGrey).toContainText('Out of stock');
    await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

    // Verify in-stock products do not show "Out of stock" and their button is enabled
    const ethiopia = page.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await expect(ethiopia).not.toContainText('Out of stock');
    await expect(ethiopia.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
  });

  test('search filters products by name (case-insensitive substring match)', async ({ page }) => {
    const searchBox = page.getByRole('searchbox', { name: 'Search' });
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');

    // Case-insensitive substring: lowercase 'ethiopia'
    await searchBox.fill('ethiopia');
    await expect(productItems).toHaveCount(1);
    await expect(productItems.first()).toContainText('Ethiopia Yirgacheffe');

    // Uppercase 'COLOMBIA'
    await searchBox.fill('COLOMBIA');
    await expect(productItems).toHaveCount(1);
    await expect(productItems.first()).toContainText('Colombia Supremo');

    // Substring 'tea' matches Sencha Green Tea
    await searchBox.fill('tea');
    await expect(productItems).toHaveCount(1);
    await expect(productItems.first()).toContainText('Sencha Green Tea');

    // Substring 'er' matches Pour-Over Kettle ('Over') and Ceramic Dripper ('Ceramic Dripper')
    await searchBox.fill('er');
    await expect(productItems).toHaveCount(2);

    // No matches
    await searchBox.fill('NonexistentXYZ');
    await expect(productItems).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();

    // Clear search
    await searchBox.clear();
    await expect(productItems).toHaveCount(8);
    await expect(page.getByText('No products found')).not.toBeVisible();
  });

  test('category filter shows only products in selected category', async ({ page }) => {
    const categorySelect = page.getByRole('combobox', { name: 'Category' });
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');

    // Coffee
    await categorySelect.selectOption('Coffee');
    await expect(productItems).toHaveCount(3);
    await expect(productItems.nth(0)).toContainText('Ethiopia Yirgacheffe');
    await expect(productItems.nth(1)).toContainText('Colombia Supremo');
    await expect(productItems.nth(2)).toContainText('House Espresso Blend');

    // Tea
    await categorySelect.selectOption('Tea');
    await expect(productItems).toHaveCount(3);
    await expect(productItems.nth(0)).toContainText('Sencha Green Tea');
    await expect(productItems.nth(1)).toContainText('Earl Grey');
    await expect(productItems.nth(2)).toContainText('Chamomile');

    // Gear
    await categorySelect.selectOption('Gear');
    await expect(productItems).toHaveCount(2);
    await expect(productItems.nth(0)).toContainText('Pour-Over Kettle');
    await expect(productItems.nth(1)).toContainText('Ceramic Dripper');

    // All
    await categorySelect.selectOption('All');
    await expect(productItems).toHaveCount(8);
  });

  test('sort by price low to high and high to low', async ({ page }) => {
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });
    const productHeadings = page.getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 });

    // Price: low to high
    await sortSelect.selectOption('Price: low to high');
    await expect(productHeadings).toHaveText([
      'Chamomile',
      'Earl Grey',
      'Sencha Green Tea',
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'Ceramic Dripper',
      'House Espresso Blend',
      'Pour-Over Kettle',
    ]);

    // Price: high to low
    await sortSelect.selectOption('Price: high to low');
    await expect(productHeadings).toHaveText([
      'Pour-Over Kettle',
      'House Espresso Blend',
      'Ceramic Dripper',
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    // Featured (reset)
    await sortSelect.selectOption('Featured');
    await expect(productHeadings).toHaveText([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
      'Pour-Over Kettle',
      'Ceramic Dripper',
    ]);
  });

  test('search, category and sort work together', async ({ page }) => {
    const searchBox = page.getByRole('searchbox', { name: 'Search' });
    const categorySelect = page.getByRole('combobox', { name: 'Category' });
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });
    const productHeadings = page.getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 });

    // Select Coffee category, sort high to low
    await categorySelect.selectOption('Coffee');
    await sortSelect.selectOption('Price: high to low');
    await expect(productHeadings).toHaveText([
      'House Espresso Blend',
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
    ]);

    // Further search for 'es' -> House Espresso Blend ($25.00)
    await searchBox.fill('es');
    await expect(productHeadings).toHaveText([
      'House Espresso Blend',
    ]);

    // Search for something not matching in Coffee
    await searchBox.fill('Kettle');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(productHeadings).toHaveCount(0);
  });
});
