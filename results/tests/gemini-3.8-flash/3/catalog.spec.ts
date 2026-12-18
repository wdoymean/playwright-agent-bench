import { test, expect } from '@playwright/test';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  const EXPECTED_PRODUCTS = [
    { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', inStock: true },
    { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', inStock: true },
    { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', inStock: true },
    { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', inStock: true },
    { name: 'Earl Grey', category: 'Tea', price: '$9.50', stock: 0, inStock: false },
    { name: 'Chamomile', category: 'Tea', price: '$8.00', inStock: true },
    { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', inStock: true },
    { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', inStock: true },
  ];

  test('displays all products in default Featured order with details', async ({ page }) => {
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
    await expect(productItems).toHaveCount(EXPECTED_PRODUCTS.length);

    for (let i = 0; i < EXPECTED_PRODUCTS.length; i++) {
      const expected = EXPECTED_PRODUCTS[i];
      const item = productItems.nth(i);

      await expect(item.getByRole('heading', { level: 3 })).toHaveText(expected.name);
      await expect(item.locator('.category')).toHaveText(expected.category);
      await expect(item.locator('.price')).toHaveText(expected.price);

      const addBtn = item.getByRole('button', { name: 'Add to cart' });
      await expect(addBtn).toBeVisible();

      if (expected.inStock) {
        await expect(addBtn).toBeEnabled();
        await expect(item.locator('.oos')).not.toBeVisible();
      } else {
        await expect(addBtn).toBeDisabled();
        await expect(item.locator('.oos')).toHaveText('Out of stock');
      }
    }
  });

  test('does not show stock counts on product cards', async ({ page }) => {
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
    const count = await productItems.count();

    for (let i = 0; i < count; i++) {
      const text = await productItems.nth(i).innerText();
      // Should not contain phrases like "5 in stock", "10 in stock", "stock: 5"
      expect(text).not.toMatch(/\b\d+\s*(in stock|left|available|stock)\b/i);
      expect(text).not.toMatch(/stock\s*:\s*\d+/i);
    }
  });

  test('filters products by name with case-insensitive substring search', async ({ page }) => {
    const searchInput = page.getByRole('searchbox', { name: 'Search' });
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');

    // Lowercase search
    await searchInput.fill('ethiopia');
    await expect(productItems).toHaveCount(1);
    await expect(productItems.first().getByRole('heading', { level: 3 })).toHaveText('Ethiopia Yirgacheffe');

    // Uppercase search
    await searchInput.fill('ETHIOPIA');
    await expect(productItems).toHaveCount(1);
    await expect(productItems.first().getByRole('heading', { level: 3 })).toHaveText('Ethiopia Yirgacheffe');

    // Substring matching multiple items: "er" matches Pour-Over Kettle and Ceramic Dripper
    await searchInput.fill('er');
    await expect(productItems).toHaveCount(2);
    const names = await productItems.getByRole('heading', { level: 3 }).allTextContents();
    expect(names).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

    // Substring in middle of word
    await searchInput.fill('press');
    await expect(productItems).toHaveCount(1);
    await expect(productItems.first().getByRole('heading', { level: 3 })).toHaveText('House Espresso Blend');
  });

  test('shows "No products found" when search matches nothing', async ({ page }) => {
    const searchInput = page.getByRole('searchbox', { name: 'Search' });
    const noResults = page.getByText('No products found');
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');

    await expect(noResults).toBeHidden();

    await searchInput.fill('NonexistentProductQuery');
    await expect(noResults).toBeVisible();
    await expect(productItems).toHaveCount(0);

    // Clear search restores items
    await searchInput.fill('');
    await expect(noResults).toBeHidden();
    await expect(productItems).toHaveCount(EXPECTED_PRODUCTS.length);
  });

  test('filters products by category', async ({ page }) => {
    const categorySelect = page.getByRole('combobox', { name: 'Category' });
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');

    // Coffee
    await categorySelect.selectOption('Coffee');
    await expect(productItems).toHaveCount(3);
    expect(await productItems.getByRole('heading', { level: 3 }).allTextContents()).toEqual([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    // Tea
    await categorySelect.selectOption('Tea');
    await expect(productItems).toHaveCount(3);
    expect(await productItems.getByRole('heading', { level: 3 }).allTextContents()).toEqual([
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    // Gear
    await categorySelect.selectOption('Gear');
    await expect(productItems).toHaveCount(2);
    expect(await productItems.getByRole('heading', { level: 3 }).allTextContents()).toEqual([
      'Pour-Over Kettle',
      'Ceramic Dripper',
    ]);

    // All
    await categorySelect.selectOption('All');
    await expect(productItems).toHaveCount(EXPECTED_PRODUCTS.length);
  });

  test('sorts products by price ascending and descending', async ({ page }) => {
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');

    // Price: low to high
    await sortSelect.selectOption('Price: low to high');
    const ascNames = await productItems.getByRole('heading', { level: 3 }).allTextContents();
    expect(ascNames).toEqual([
      'Chamomile',            // $8.00
      'Earl Grey',            // $9.50
      'Sencha Green Tea',     // $12.00
      'Colombia Supremo',     // $15.00
      'Ethiopia Yirgacheffe', // $18.00
      'Ceramic Dripper',      // $22.00
      'House Espresso Blend', // $25.00
      'Pour-Over Kettle',     // $45.00
    ]);

    // Price: high to low
    await sortSelect.selectOption('Price: high to low');
    const descNames = await productItems.getByRole('heading', { level: 3 }).allTextContents();
    expect(descNames).toEqual([
      'Pour-Over Kettle',     // $45.00
      'House Espresso Blend', // $25.00
      'Ceramic Dripper',      // $22.00
      'Ethiopia Yirgacheffe', // $18.00
      'Colombia Supremo',     // $15.00
      'Sencha Green Tea',     // $12.00
      'Earl Grey',            // $9.50
      'Chamomile',            // $8.00
    ]);

    // Back to Featured
    await sortSelect.selectOption('Featured');
    const featuredNames = await productItems.getByRole('heading', { level: 3 }).allTextContents();
    expect(featuredNames).toEqual(EXPECTED_PRODUCTS.map((p) => p.name));
  });

  test('search, category filter and sorting work together', async ({ page }) => {
    const searchInput = page.getByRole('searchbox', { name: 'Search' });
    const categorySelect = page.getByRole('combobox', { name: 'Category' });
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });
    const productItems = page.getByRole('list', { name: 'Products' }).getByRole('listitem');

    // Filter Category: Tea, Search: "e", Sort: Price: high to low
    // Teas with "e": Sencha Green Tea ($12), Earl Grey ($9.50), Chamomile ($8)
    await categorySelect.selectOption('Tea');
    await searchInput.fill('e');
    await sortSelect.selectOption('Price: high to low');

    await expect(productItems).toHaveCount(3);
    const names = await productItems.getByRole('heading', { level: 3 }).allTextContents();
    expect(names).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    // Filter Category: Coffee, Search: "Kettle" => should be 0 items, "No products found"
    await categorySelect.selectOption('Coffee');
    await searchInput.fill('Kettle');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(productItems).toHaveCount(0);

    // Switch Category: Gear with same search "Kettle" => 1 item
    await categorySelect.selectOption('Gear');
    await expect(page.getByText('No products found')).toBeHidden();
    await expect(productItems).toHaveCount(1);
    await expect(productItems.first().getByRole('heading', { level: 3 })).toHaveText('Pour-Over Kettle');
  });

  test('out of stock product has disabled "Add to cart" button', async ({ page }) => {
    const earlGrey = page.getByRole('listitem', { name: 'Earl Grey' });
    await expect(earlGrey.getByText('Out of stock')).toBeVisible();
    await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });
});
