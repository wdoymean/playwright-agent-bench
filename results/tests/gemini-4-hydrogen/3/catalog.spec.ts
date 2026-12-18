import { test, expect } from '@playwright/test';

const EXPECTED_PRODUCTS = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', inStock: true },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', inStock: true },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', inStock: true },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', inStock: true },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', inStock: false },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', inStock: true },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', inStock: true },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', inStock: true },
];

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('displays all products in Featured order with name, category, price, and no stock counts', async ({ page }) => {
    const productList = page.getByRole('list', { name: 'Products' });
    const items = productList.getByRole('listitem');

    await expect(items).toHaveCount(EXPECTED_PRODUCTS.length);

    const names = await items.getByRole('heading', { level: 3 }).allTextContents();
    expect(names).toEqual(EXPECTED_PRODUCTS.map((p) => p.name));

    for (const product of EXPECTED_PRODUCTS) {
      const card = productList.getByRole('listitem', { name: product.name });
      await expect(card.getByRole('heading', { name: product.name })).toBeVisible();
      await expect(card).toContainText(product.category);
      await expect(card).toContainText(product.price);
      await expect(card).not.toContainText(/in stock/i);
      await expect(card).not.toContainText(/\b\d+\s*(left|available|stock)\b/i);

      const addBtn = card.getByRole('button', { name: 'Add to cart' });
      await expect(addBtn).toBeVisible();
      if (product.inStock) {
        await expect(addBtn).toBeEnabled();
        await expect(card).not.toContainText('Out of stock');
      } else {
        await expect(addBtn).toBeDisabled();
        await expect(card).toContainText('Out of stock');
      }
    }
  });

  test('out-of-stock product shows Out of stock and disabled Add to cart button', async ({ page }) => {
    const earlGrey = page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name: 'Earl Grey' });
    await expect(earlGrey.getByText('Out of stock')).toBeVisible();
    await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });

  test('search filters products case-insensitively by substring and shows empty message when none match', async ({ page }) => {
    const productList = page.getByRole('list', { name: 'Products' });
    const items = productList.getByRole('listitem');
    const search = page.getByRole('searchbox', { name: 'Search' });

    await search.fill('tea');
    await expect(items.getByRole('heading', { level: 3 })).toHaveText(['Sencha Green Tea']);

    await search.fill('ETH');
    await expect(items.getByRole('heading', { level: 3 })).toHaveText(['Ethiopia Yirgacheffe']);

    await search.fill('er');
    await expect(items.getByRole('heading', { level: 3 })).toHaveText([
      'Pour-Over Kettle',
      'Ceramic Dripper',
    ]);

    await search.fill('matcha');
    await expect(items).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();

    await search.fill('');
    await expect(items).toHaveCount(8);
    await expect(page.getByText('No products found')).toBeHidden();
  });

  test('category select filters products by Coffee, Tea, Gear, and All', async ({ page }) => {
    const items = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
    const category = page.getByRole('combobox', { name: 'Category' });

    await category.selectOption('Coffee');
    await expect(items.getByRole('heading', { level: 3 })).toHaveText([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await category.selectOption('Tea');
    await expect(items.getByRole('heading', { level: 3 })).toHaveText([
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    await category.selectOption('Gear');
    await expect(items.getByRole('heading', { level: 3 })).toHaveText([
      'Pour-Over Kettle',
      'Ceramic Dripper',
    ]);

    await category.selectOption('All');
    await expect(items).toHaveCount(8);
  });

  test('sort by Featured, Price: low to high, and Price: high to low', async ({ page }) => {
    const headings = page.getByRole('list', { name: 'Products' }).getByRole('listitem').getByRole('heading', { level: 3 });
    const sortBy = page.getByRole('combobox', { name: 'Sort by' });

    await sortBy.selectOption('Price: low to high');
    await expect(headings).toHaveText([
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
    await expect(headings).toHaveText([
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
    await expect(headings).toHaveText(EXPECTED_PRODUCTS.map((p) => p.name));
  });

  test('search, category, and sort work together', async ({ page }) => {
    const headings = page.getByRole('list', { name: 'Products' }).getByRole('listitem').getByRole('heading', { level: 3 });
    const search = page.getByRole('searchbox', { name: 'Search' });
    const category = page.getByRole('combobox', { name: 'Category' });
    const sortBy = page.getByRole('combobox', { name: 'Sort by' });

    await category.selectOption('Coffee');
    await search.fill('ia');
    await sortBy.selectOption('Price: low to high');

    await expect(headings).toHaveText(['Colombia Supremo', 'Ethiopia Yirgacheffe']);

    await sortBy.selectOption('Price: high to low');
    await expect(headings).toHaveText(['Ethiopia Yirgacheffe', 'Colombia Supremo']);

    await category.selectOption('Tea');
    await expect(headings).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();
  });
});
