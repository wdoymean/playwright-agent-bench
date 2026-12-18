import { test, expect } from '@playwright/test';
import {
  CATALOG_PRODUCTS,
  catalogRegion,
  getVisibleProductNames,
  productCard,
} from './helpers';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('lists all products in Featured order with name, category, price, Add to cart button, and no stock count', async ({
    page,
  }) => {
    const names = await getVisibleProductNames(page);
    expect(names).toEqual(CATALOG_PRODUCTS.map((p) => p.name));

    for (const product of CATALOG_PRODUCTS) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading', { name: product.name, exact: true })).toBeVisible();
      await expect(card.locator('p', { hasText: new RegExp(`^${product.category}$`) })).toBeVisible();
      await expect(card.locator('p', { hasText: new RegExp(`^\\${product.price}$`) })).toBeVisible();
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();

      // Stock counts must not be displayed on product cards
      await expect(card).not.toContainText(/in stock|stock:/i);
      const paragraphs = (await card.locator('p').allTextContents()).map((t) => t.trim());
      const allowedParagraphs =
        product.stock === 0
          ? [product.category, product.price, 'Out of stock']
          : [product.category, product.price];
      expect(paragraphs).toEqual(allowedParagraphs);
    }
  });

  test('marks zero-stock product as Out of stock with disabled Add to cart button', async ({ page }) => {
    for (const product of CATALOG_PRODUCTS) {
      const card = productCard(page, product.name);
      const addButton = card.getByRole('button', { name: 'Add to cart' });
      if (product.stock === 0) {
        await expect(card.getByText('Out of stock', { exact: true })).toBeVisible();
        await expect(addButton).toBeDisabled();
      } else {
        await expect(card.getByText('Out of stock')).toBeHidden();
        await expect(addButton).toBeEnabled();
      }
    }
  });

  test('filters products by case-insensitive name substring search and shows message when none match', async ({
    page,
  }) => {
    const search = catalogRegion(page).getByRole('searchbox', { name: 'Search' });

    // Case-insensitive substring matching
    await search.fill('TEA');
    await expect.poll(() => getVisibleProductNames(page)).toEqual(['Sencha Green Tea']);

    await search.fill('yIrGa');
    await expect.poll(() => getVisibleProductNames(page)).toEqual(['Ethiopia Yirgacheffe']);

    await search.fill('eArL');
    await expect.poll(() => getVisibleProductNames(page)).toEqual(['Earl Grey']);

    // Search filters by product name only (not category name "Coffee")
    await search.fill('Coffee');
    await expect.poll(() => getVisibleProductNames(page)).toEqual([]);
    await expect(catalogRegion(page).getByText('No products found', { exact: true })).toBeVisible();

    // Non-matching search query
    await search.fill('matcha');
    await expect.poll(() => getVisibleProductNames(page)).toEqual([]);
    await expect(catalogRegion(page).getByText('No products found', { exact: true })).toBeVisible();

    // Clearing search restores all products and hides empty state message
    await search.fill('');
    await expect.poll(() => getVisibleProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
    await expect(catalogRegion(page).getByText('No products found')).toBeHidden();
  });

  test('filters products by category (All, Coffee, Tea, Gear)', async ({ page }) => {
    const categorySelect = catalogRegion(page).getByRole('combobox', { name: 'Category' });
    await expect(categorySelect.locator('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

    for (const category of ['Coffee', 'Tea', 'Gear'] as const) {
      await categorySelect.selectOption({ label: category });
      const expected = CATALOG_PRODUCTS.filter((p) => p.category === category).map((p) => p.name);
      await expect.poll(() => getVisibleProductNames(page)).toEqual(expected);
    }

    await categorySelect.selectOption({ label: 'All' });
    await expect.poll(() => getVisibleProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
  });

  test('sorts products by Featured, Price: low to high, and Price: high to low', async ({ page }) => {
    const sortSelect = catalogRegion(page).getByRole('combobox', { name: 'Sort by' });
    await expect(sortSelect.locator('option')).toHaveText([
      'Featured',
      'Price: low to high',
      'Price: high to low',
    ]);

    const lowToHigh = [...CATALOG_PRODUCTS]
      .sort((a, b) => a.priceCents - b.priceCents)
      .map((p) => p.name);
    const highToLow = [...CATALOG_PRODUCTS]
      .sort((a, b) => b.priceCents - a.priceCents)
      .map((p) => p.name);

    await sortSelect.selectOption({ label: 'Price: low to high' });
    await expect.poll(() => getVisibleProductNames(page)).toEqual(lowToHigh);

    await sortSelect.selectOption({ label: 'Price: high to low' });
    await expect.poll(() => getVisibleProductNames(page)).toEqual(highToLow);

    await sortSelect.selectOption({ label: 'Featured' });
    await expect.poll(() => getVisibleProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
  });

  test('combines search, category, and sort together', async ({ page }) => {
    const search = catalogRegion(page).getByRole('searchbox', { name: 'Search' });
    const categorySelect = catalogRegion(page).getByRole('combobox', { name: 'Category' });
    const sortSelect = catalogRegion(page).getByRole('combobox', { name: 'Sort by' });

    // In Coffee: "Ethiopia Yirgacheffe" ($18) and "Colombia Supremo" ($15) contain "i", "House Espresso Blend" does not
    await categorySelect.selectOption({ label: 'Coffee' });
    await search.fill('i');
    await sortSelect.selectOption({ label: 'Price: low to high' });
    await expect.poll(() => getVisibleProductNames(page)).toEqual([
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
    ]);

    await sortSelect.selectOption({ label: 'Price: high to low' });
    await expect.poll(() => getVisibleProductNames(page)).toEqual([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
    ]);

    // Valid search term in another category yields "No products found"
    await categorySelect.selectOption({ label: 'Gear' });
    await search.fill('Supremo');
    await expect.poll(() => getVisibleProductNames(page)).toEqual([]);
    await expect(catalogRegion(page).getByText('No products found', { exact: true })).toBeVisible();
  });
});
