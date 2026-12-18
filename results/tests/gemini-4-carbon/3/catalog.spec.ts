import { test, expect } from '@playwright/test';
import {
  CATALOG_PRODUCTS,
  catalogRegion,
  getDisplayedProductNames,
  productCard,
} from './helpers';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('lists all products in Featured order with name, category, price, and Add to cart button without stock counts', async ({
    page,
  }) => {
    const names = await getDisplayedProductNames(page);
    expect(names).toEqual(CATALOG_PRODUCTS.map((p) => p.name));

    for (const product of CATALOG_PRODUCTS) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading', { name: product.name, exact: true })).toBeVisible();
      await expect(card.getByText(product.category, { exact: true })).toBeVisible();
      await expect(card.getByText(product.price, { exact: true })).toBeVisible();
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();

      // Stock counts must not be shown on cards
      if (product.stock > 0) {
        await expect(card).not.toContainText(/in stock/i);
        await expect(card).not.toContainText(new RegExp(`\\b${product.stock}\\b`));
      }
    }
  });

  test('marks zero-stock products as Out of stock with disabled Add to cart button', async ({ page }) => {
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

  test('filters products by case-insensitive name substring and shows empty state when nothing matches', async ({
    page,
  }) => {
    const catalog = catalogRegion(page);
    const search = catalog.getByRole('searchbox', { name: 'Search' });

    await search.fill('ethiopia');
    expect(await getDisplayedProductNames(page)).toEqual(['Ethiopia Yirgacheffe']);
    await expect(catalog.getByText('No products found')).toBeHidden();

    await search.fill('EA');
    expect(await getDisplayedProductNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey']);
    await expect(catalog.getByText('No products found')).toBeHidden();

    // Search filters by product name only, not by category name
    await search.fill('Coffee');
    expect(await getDisplayedProductNames(page)).toEqual([]);
    await expect(catalog.getByText('No products found', { exact: true })).toBeVisible();

    await search.fill('nonexistent-item');
    expect(await getDisplayedProductNames(page)).toEqual([]);
    await expect(catalog.getByText('No products found', { exact: true })).toBeVisible();

    await search.fill('');
    expect(await getDisplayedProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
    await expect(catalog.getByText('No products found')).toBeHidden();
  });

  test('filters products by Category select (All, Coffee, Tea, Gear)', async ({ page }) => {
    const categorySelect = catalogRegion(page).getByRole('combobox', { name: 'Category' });

    await expect(categorySelect).toHaveValue('All');
    await expect(categorySelect.locator('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

    await categorySelect.selectOption({ label: 'Coffee' });
    expect(await getDisplayedProductNames(page)).toEqual([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await categorySelect.selectOption({ label: 'Tea' });
    expect(await getDisplayedProductNames(page)).toEqual([
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    await categorySelect.selectOption({ label: 'Gear' });
    expect(await getDisplayedProductNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

    await categorySelect.selectOption({ label: 'All' });
    expect(await getDisplayedProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
  });

  test('sorts products by Featured, Price: low to high, and Price: high to low', async ({ page }) => {
    const sortSelect = catalogRegion(page).getByRole('combobox', { name: 'Sort by' });

    await expect(sortSelect.locator('option')).toHaveText([
      'Featured',
      'Price: low to high',
      'Price: high to low',
    ]);

    const lowToHighExpected = [...CATALOG_PRODUCTS]
      .sort((a, b) => a.priceNum - b.priceNum)
      .map((p) => p.name);
    const highToLowExpected = [...lowToHighExpected].reverse();

    await sortSelect.selectOption({ label: 'Price: low to high' });
    expect(await getDisplayedProductNames(page)).toEqual(lowToHighExpected);

    await sortSelect.selectOption({ label: 'Price: high to low' });
    expect(await getDisplayedProductNames(page)).toEqual(highToLowExpected);

    await sortSelect.selectOption({ label: 'Featured' });
    expect(await getDisplayedProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
  });

  test('combines search, category, and sort together', async ({ page }) => {
    const catalog = catalogRegion(page);
    const search = catalog.getByRole('searchbox', { name: 'Search' });
    const categorySelect = catalog.getByRole('combobox', { name: 'Category' });
    const sortSelect = catalog.getByRole('combobox', { name: 'Sort by' });

    // In Coffee, 's' matches Colombia Supremo ($15) and House Espresso Blend ($25),
    // excluding Ethiopia Yirgacheffe (no 's') and Sencha Green Tea (category Tea).
    await categorySelect.selectOption({ label: 'Coffee' });
    await search.fill('s');
    await sortSelect.selectOption({ label: 'Price: high to low' });

    expect(await getDisplayedProductNames(page)).toEqual([
      'House Espresso Blend',
      'Colombia Supremo',
    ]);

    await sortSelect.selectOption({ label: 'Price: low to high' });
    expect(await getDisplayedProductNames(page)).toEqual([
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    // Switching category to Tea while searching 'kettle' yields No products found
    await categorySelect.selectOption({ label: 'Tea' });
    await search.fill('kettle');
    expect(await getDisplayedProductNames(page)).toEqual([]);
    await expect(catalog.getByText('No products found', { exact: true })).toBeVisible();
  });
});
