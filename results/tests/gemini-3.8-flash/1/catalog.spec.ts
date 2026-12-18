import { test, expect } from '@playwright/test';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('displays all 8 products in the default "Featured" order with required details', async ({ page }) => {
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

    const productCards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(productCards).toHaveCount(8);

    for (let i = 0; i < expectedProducts.length; i++) {
      const card = productCards.nth(i);
      const expected = expectedProducts[i];

      await expect(card.getByRole('heading', { level: 3 })).toHaveText(expected.name);
      await expect(card.locator('.category')).toHaveText(expected.category);
      await expect(card.locator('.price')).toHaveText(expected.price);
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('stock counts are not shown on product cards', async ({ page }) => {
    const productCards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    const count = await productCards.count();

    for (let i = 0; i < count; i++) {
      const cardText = await productCards.nth(i).innerText();
      // Should not contain "in stock" or "stock: " or stock count patterns like "5 in stock"
      expect(cardText.toLowerCase()).not.toMatch(/\b\d+\s*(in stock|available|units|items)\b/i);
      expect(cardText.toLowerCase()).not.toMatch(/stock:\s*\d+/i);
    }
  });

  test('out of stock product shows "Out of stock" and disabled Add to cart button', async ({ page }) => {
    const earlGrey = page.getByRole('listitem', { name: 'Earl Grey' });
    await expect(earlGrey.getByText('Out of stock')).toBeVisible();
    await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

    // In-stock products do not show "Out of stock" and their button is enabled
    const ethiopia = page.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await expect(ethiopia.getByText('Out of stock')).not.toBeVisible();
    await expect(ethiopia.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
  });

  test('search filters products by name with case-insensitive substring match', async ({ page }) => {
    const searchInput = page.getByRole('searchbox', { name: 'Search' });

    // Lowercase substring
    await searchInput.fill('espresso');
    let cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0).getByRole('heading', { level: 3 })).toHaveText('House Espresso Blend');

    // Uppercase substring
    await searchInput.fill('ETHIOPIA');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0).getByRole('heading', { level: 3 })).toHaveText('Ethiopia Yirgacheffe');

    // Partial substring matching multiple products
    await searchInput.fill('tea');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0).getByRole('heading', { level: 3 })).toHaveText('Sencha Green Tea');

    // Substring matching kettle
    await searchInput.fill('kettle');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0).getByRole('heading', { level: 3 })).toHaveText('Pour-Over Kettle');
  });

  test('search shows "No products found" when nothing matches', async ({ page }) => {
    const searchInput = page.getByRole('searchbox', { name: 'Search' });
    await searchInput.fill('NonexistentProductXyz');

    const cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();

    // Clearing search restores products and hides no products message
    await searchInput.fill('');
    await expect(page.getByRole('region', { name: 'Catalog' }).getByRole('listitem')).toHaveCount(8);
    await expect(page.getByText('No products found')).not.toBeVisible();
  });

  test('category filter shows only products in selected category', async ({ page }) => {
    const categorySelect = page.getByRole('combobox', { name: 'Category' });

    // Coffee
    await categorySelect.selectOption('Coffee');
    let cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(3);
    const coffeeNames = await cards.locator('h3').allTextContents();
    expect(coffeeNames).toEqual(['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']);

    // Tea
    await categorySelect.selectOption('Tea');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(3);
    const teaNames = await cards.locator('h3').allTextContents();
    expect(teaNames).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    // Gear
    await categorySelect.selectOption('Gear');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(2);
    const gearNames = await cards.locator('h3').allTextContents();
    expect(gearNames).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

    // All
    await categorySelect.selectOption('All');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(8);
  });

  test('sort by orders products correctly', async ({ page }) => {
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });

    // Price: low to high
    await sortSelect.selectOption('Price: low to high');
    let cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    let productNames = await cards.locator('h3').allTextContents();
    expect(productNames).toEqual([
      'Chamomile',             // $8.00
      'Earl Grey',             // $9.50
      'Sencha Green Tea',      // $12.00
      'Colombia Supremo',      // $15.00
      'Ethiopia Yirgacheffe',  // $18.00
      'Ceramic Dripper',       // $22.00
      'House Espresso Blend',  // $25.00
      'Pour-Over Kettle',      // $45.00
    ]);

    // Price: high to low
    await sortSelect.selectOption('Price: high to low');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    productNames = await cards.locator('h3').allTextContents();
    expect(productNames).toEqual([
      'Pour-Over Kettle',      // $45.00
      'House Espresso Blend',  // $25.00
      'Ceramic Dripper',       // $22.00
      'Ethiopia Yirgacheffe',  // $18.00
      'Colombia Supremo',      // $15.00
      'Sencha Green Tea',      // $12.00
      'Earl Grey',             // $9.50
      'Chamomile',             // $8.00
    ]);

    // Featured (restore default order)
    await sortSelect.selectOption('Featured');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    productNames = await cards.locator('h3').allTextContents();
    expect(productNames).toEqual([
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
    const categorySelect = page.getByRole('combobox', { name: 'Category' });
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });
    const searchInput = page.getByRole('searchbox', { name: 'Search' });

    // Category Coffee + Sort high to low
    await categorySelect.selectOption('Coffee');
    await sortSelect.selectOption('Price: high to low');
    let cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    let productNames = await cards.locator('h3').allTextContents();
    expect(productNames).toEqual([
      'House Espresso Blend',  // $25.00
      'Ethiopia Yirgacheffe',  // $18.00
      'Colombia Supremo',      // $15.00
    ]);

    // Add search that matches one coffee
    await searchInput.fill('colombia');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0).getByRole('heading', { level: 3 })).toHaveText('Colombia Supremo');

    // Search that does not match any coffee in category Coffee
    await searchInput.fill('tea');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();

    // Switch category to Tea while search is "tea" -> matches Sencha Green Tea
    await categorySelect.selectOption('Tea');
    cards = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem');
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0).getByRole('heading', { level: 3 })).toHaveText('Sencha Green Tea');
  });
});
