import { test, expect } from '@playwright/test';
import {
  CATALOG_PRODUCTS,
  getDisplayedProductNames,
  productCard,
  productList,
} from './helpers';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('lists all products in Featured order with name, category, price, Add to cart button, and no stock counts', async ({
    page,
  }) => {
    const names = await getDisplayedProductNames(page);
    expect(names).toEqual(CATALOG_PRODUCTS.map((p) => p.name));

    for (const product of CATALOG_PRODUCTS) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading', { name: product.name, level: 3 })).toBeVisible();
      await expect(card).toContainText(product.category);
      await expect(card).toContainText(product.price);
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      // Stock counts must not be displayed on product cards
      await expect(card).not.toContainText(/in stock/i);
      if (product.stock > 0) {
        await expect(card).not.toContainText(String(product.stock));
      }
    }
  });

  test('marks zero-stock products as Out of stock with a disabled Add to cart button', async ({
    page,
  }) => {
    for (const product of CATALOG_PRODUCTS) {
      const card = productCard(page, product.name);
      const addButton = card.getByRole('button', { name: 'Add to cart' });
      if (product.stock === 0) {
        await expect(card).toContainText('Out of stock');
        await expect(addButton).toBeDisabled();
      } else {
        await expect(card).not.toContainText('Out of stock');
        await expect(addButton).toBeEnabled();
      }
    }
  });

  test('filters products by Search using case-insensitive substring match on product name only', async ({
    page,
  }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });

    // Lowercase substring match
    await search.fill('yirga');
    await expect(productList(page).getByRole('listitem')).toHaveCount(1);
    expect(await getDisplayedProductNames(page)).toEqual(['Ethiopia Yirgacheffe']);

    // Uppercase substring match
    await search.fill('DRIPPER');
    await expect(productList(page).getByRole('listitem')).toHaveCount(1);
    expect(await getDisplayedProductNames(page)).toEqual(['Ceramic Dripper']);

    // Matches product name only, not category ("tea" is in "Sencha Green Tea", not "Earl Grey" or "Chamomile")
    await search.fill('tea');
    await expect(productList(page).getByRole('listitem')).toHaveCount(1);
    expect(await getDisplayedProductNames(page)).toEqual(['Sencha Green Tea']);

    // Searching a category name not present in any product name yields no matches
    await search.fill('gear');
    await expect(productList(page).getByRole('listitem')).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();

    // Clearing search restores full catalog and hides empty state message
    await search.fill('');
    await expect(productList(page).getByRole('listitem')).toHaveCount(CATALOG_PRODUCTS.length);
    await expect(page.getByText('No products found')).toBeHidden();
  });

  test('shows "No products found" when search matches nothing', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    await search.fill('decaf');

    await expect(productList(page).getByRole('listitem')).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();
  });

  test('filters products by Category select (All, Coffee, Tea, Gear)', async ({ page }) => {
    const categorySelect = page.getByRole('combobox', { name: 'Category' });
    await expect(categorySelect.locator('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

    for (const category of ['Coffee', 'Tea', 'Gear'] as const) {
      await categorySelect.selectOption({ label: category });
      const expected = CATALOG_PRODUCTS.filter((p) => p.category === category).map((p) => p.name);
      await expect(productList(page).getByRole('listitem')).toHaveCount(expected.length);
      expect(await getDisplayedProductNames(page)).toEqual(expected);
    }

    await categorySelect.selectOption({ label: 'All' });
    await expect(productList(page).getByRole('listitem')).toHaveCount(CATALOG_PRODUCTS.length);
    expect(await getDisplayedProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
  });

  test('sorts products by Featured, Price: low to high, and Price: high to low', async ({
    page,
  }) => {
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });
    await expect(sortSelect.locator('option')).toHaveText([
      'Featured',
      'Price: low to high',
      'Price: high to low',
    ]);

    const lowToHigh = [...CATALOG_PRODUCTS]
      .sort((a, b) => a.priceNum - b.priceNum)
      .map((p) => p.name);
    const highToLow = [...CATALOG_PRODUCTS]
      .sort((a, b) => b.priceNum - a.priceNum)
      .map((p) => p.name);

    await sortSelect.selectOption({ label: 'Price: low to high' });
    expect(await getDisplayedProductNames(page)).toEqual(lowToHigh);

    await sortSelect.selectOption({ label: 'Price: high to low' });
    expect(await getDisplayedProductNames(page)).toEqual(highToLow);

    await sortSelect.selectOption({ label: 'Featured' });
    expect(await getDisplayedProductNames(page)).toEqual(CATALOG_PRODUCTS.map((p) => p.name));
  });

  test('combines search, category, and sort filters together', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    const categorySelect = page.getByRole('combobox', { name: 'Category' });
    const sortSelect = page.getByRole('combobox', { name: 'Sort by' });

    // Substring "l" matches Colombia Supremo ($15), House Espresso Blend ($25),
    // Earl Grey ($9.50), Chamomile ($8), and Pour-Over Kettle ($45), while excluding Ethiopia Yirgacheffe.
    // Filtering by Coffee narrows to Colombia Supremo ($15) and House Espresso Blend ($25).
    await search.fill('l');
    await categorySelect.selectOption({ label: 'Coffee' });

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
  });
});
