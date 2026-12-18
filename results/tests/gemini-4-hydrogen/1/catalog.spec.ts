import { test, expect, type Page } from '@playwright/test';

const CATALOG_PRODUCTS = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', numericPrice: 18, stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', numericPrice: 15, stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', numericPrice: 25, stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', numericPrice: 12, stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', numericPrice: 9.5, stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', numericPrice: 8, stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', numericPrice: 45, stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', numericPrice: 22, stock: 4 },
] as const;

async function getDisplayedProductNames(page: Page): Promise<string[]> {
  const headings = page
    .getByRole('list', { name: 'Products' })
    .getByRole('listitem')
    .getByRole('heading', { level: 3 });
  return headings.allTextContents();
}

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('displays all 8 products in default Featured order with name, category, price, and no stock count', async ({
    page,
  }) => {
    const productList = page.getByRole('list', { name: 'Products' });
    const items = productList.getByRole('listitem');
    await expect(items).toHaveCount(CATALOG_PRODUCTS.length);

    expect(await getDisplayedProductNames(page)).toEqual(
      CATALOG_PRODUCTS.map((p) => p.name)
    );

    for (const product of CATALOG_PRODUCTS) {
      const card = productList.getByRole('listitem', { name: product.name });
      await expect(card.getByRole('heading', { level: 3, name: product.name })).toBeVisible();
      await expect(card).toContainText(product.category);
      await expect(card).toContainText(product.price);

      const addButton = card.getByRole('button', { name: 'Add to cart' });
      await expect(addButton).toBeVisible();

      if (product.stock === 0) {
        await expect(card).toContainText('Out of stock');
        await expect(addButton).toBeDisabled();
      } else {
        await expect(card).not.toContainText('Out of stock');
        await expect(addButton).toBeEnabled();
        await expect(card).not.toContainText(/in stock/i);
        await expect(card).not.toContainText(new RegExp(`\\b${product.stock}\\b`));
      }
    }
  });

  test('search filters products by case-insensitive substring and shows message when none match', async ({
    page,
  }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const search = catalog.getByRole('searchbox', { name: 'Search' });

    await search.fill('tea');
    expect(await getDisplayedProductNames(page)).toEqual(['Sencha Green Tea']);

    await search.fill('EARL');
    expect(await getDisplayedProductNames(page)).toEqual(['Earl Grey']);

    await search.fill('ch');
    expect(await getDisplayedProductNames(page)).toEqual([
      'Ethiopia Yirgacheffe',
      'Sencha Green Tea',
      'Chamomile',
    ]);

    await search.fill('nonexistent blend');
    expect(await getDisplayedProductNames(page)).toEqual([]);
    await expect(catalog.getByText('No products found')).toBeVisible();

    await search.fill('');
    await expect(catalog.getByText('No products found')).toBeHidden();
    expect(await getDisplayedProductNames(page)).toEqual(
      CATALOG_PRODUCTS.map((p) => p.name)
    );
  });

  test('category filter shows only products from the selected category', async ({ page }) => {
    const category = page.getByRole('combobox', { name: 'Category' });
    await expect(category.locator('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

    await category.selectOption('Coffee');
    expect(await getDisplayedProductNames(page)).toEqual([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await category.selectOption('Tea');
    expect(await getDisplayedProductNames(page)).toEqual([
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    await category.selectOption('Gear');
    expect(await getDisplayedProductNames(page)).toEqual([
      'Pour-Over Kettle',
      'Ceramic Dripper',
    ]);

    await category.selectOption('All');
    expect(await getDisplayedProductNames(page)).toEqual(
      CATALOG_PRODUCTS.map((p) => p.name)
    );
  });

  test('sort by orders products by Featured, Price: low to high, and Price: high to low', async ({
    page,
  }) => {
    const sortBy = page.getByRole('combobox', { name: 'Sort by' });
    await expect(sortBy.locator('option')).toHaveText([
      'Featured',
      'Price: low to high',
      'Price: high to low',
    ]);

    await sortBy.selectOption('Price: low to high');
    expect(await getDisplayedProductNames(page)).toEqual([
      'Chamomile',
      'Earl Grey',
      'Sencha Green Tea',
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'Ceramic Dripper',
      'House Espresso Blend',
      'Pour-Over Kettle',
    ]);

    await sortBy.selectOption('Price: high to low');
    expect(await getDisplayedProductNames(page)).toEqual([
      'Pour-Over Kettle',
      'House Espresso Blend',
      'Ceramic Dripper',
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    await sortBy.selectOption('Featured');
    expect(await getDisplayedProductNames(page)).toEqual(
      CATALOG_PRODUCTS.map((p) => p.name)
    );
  });

  test('search, category, and sort work together', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    await catalog.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
    await catalog.getByRole('searchbox', { name: 'Search' }).fill('o');
    await catalog.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: low to high');

    // All three coffees contain 'o': Colombia Supremo ($15), Ethiopia Yirgacheffe ($18), House Espresso Blend ($25)
    expect(await getDisplayedProductNames(page)).toEqual([
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'House Espresso Blend',
    ]);

    await catalog.getByRole('searchbox', { name: 'Search' }).fill('es');
    // Only House Espresso Blend contains 'es'
    expect(await getDisplayedProductNames(page)).toEqual(['House Espresso Blend']);

    await catalog.getByRole('combobox', { name: 'Category' }).selectOption('Tea');
    await expect(catalog.getByText('No products found')).toBeVisible();

    await catalog.getByRole('searchbox', { name: 'Search' }).fill('');
    await catalog.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: high to low');
    expect(await getDisplayedProductNames(page)).toEqual([
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);
  });
});
