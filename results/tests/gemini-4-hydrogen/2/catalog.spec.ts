import { expect, test } from '@playwright/test';
import { catalogRegion, productCard } from './helpers';

const EXPECTED_FEATURED = [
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

  test('renders all products in Featured order with name, category, price and no stock counts', async ({ page }) => {
    const productList = page.getByRole('list', { name: 'Products' });
    const cards = productList.getByRole('listitem');
    await expect(cards).toHaveCount(EXPECTED_FEATURED.length);

    const titles = await productList.getByRole('heading', { level: 3 }).allTextContents();
    expect(titles).toEqual(EXPECTED_FEATURED.map((p) => p.name));

    for (const product of EXPECTED_FEATURED) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading', { level: 3 })).toHaveText(product.name);
      await expect(card).toContainText(product.category);
      await expect(card).toContainText(product.price);
      await expect(card).not.toContainText(/in stock/i);
      await expect(card).not.toContainText(/\bstock\b.*\d|\d.*\bstock\b/i);

      const addButton = card.getByRole('button', { name: 'Add to cart' });
      if (product.inStock) {
        await expect(addButton).toBeEnabled();
        await expect(card.getByText('Out of stock')).toBeHidden();
      } else {
        await expect(card.getByText('Out of stock')).toBeVisible();
        await expect(addButton).toBeDisabled();
      }
    }
  });

  test('search filters products by case-insensitive name substring and shows empty state', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    const productList = page.getByRole('list', { name: 'Products' });
    const emptyMsg = catalogRegion(page).getByText('No products found');

    await expect(emptyMsg).toBeHidden();

    await search.fill('tea');
    await expect(productList.getByRole('heading', { level: 3 })).toHaveText(['Sencha Green Tea']);
    await expect(emptyMsg).toBeHidden();

    await search.fill('DRIP');
    await expect(productList.getByRole('heading', { level: 3 })).toHaveText(['Ceramic Dripper']);

    // Category name alone should not match if not in product name
    await search.fill('coffee');
    await expect(productList.getByRole('listitem')).toHaveCount(0);
    await expect(emptyMsg).toBeVisible();

    await search.fill('');
    await expect(productList.getByRole('listitem')).toHaveCount(8);
    await expect(emptyMsg).toBeHidden();
  });

  test('category filter shows All, Coffee, Tea, and Gear products', async ({ page }) => {
    const category = page.getByRole('combobox', { name: 'Category' });
    const productList = page.getByRole('list', { name: 'Products' });

    await expect(category.locator('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

    await category.selectOption('Coffee');
    await expect(productList.getByRole('heading', { level: 3 })).toHaveText([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await category.selectOption('Tea');
    await expect(productList.getByRole('heading', { level: 3 })).toHaveText([
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    await category.selectOption('Gear');
    await expect(productList.getByRole('heading', { level: 3 })).toHaveText([
      'Pour-Over Kettle',
      'Ceramic Dripper',
    ]);

    await category.selectOption('All');
    await expect(productList.getByRole('listitem')).toHaveCount(8);
  });

  test('sort order supports Featured, Price: low to high, and Price: high to low', async ({ page }) => {
    const sortBy = page.getByRole('combobox', { name: 'Sort by' });
    const headings = page.getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 });

    await expect(sortBy.locator('option')).toHaveText([
      'Featured',
      'Price: low to high',
      'Price: high to low',
    ]);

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
    await expect(headings).toHaveText(EXPECTED_FEATURED.map((p) => p.name));
  });

  test('search, category, and sort work together', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    const category = page.getByRole('combobox', { name: 'Category' });
    const sortBy = page.getByRole('combobox', { name: 'Sort by' });
    const headings = page.getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 });

    await category.selectOption('Coffee');
    await search.fill('e');
    await sortBy.selectOption('Price: low to high');
    await expect(headings).toHaveText([
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'House Espresso Blend',
    ]);

    await sortBy.selectOption('Price: high to low');
    await expect(headings).toHaveText([
      'House Espresso Blend',
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
    ]);

    await search.fill('ia');
    await sortBy.selectOption('Price: low to high');
    await expect(headings).toHaveText([
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
    ]);

    // Matching name outside selected category yields no results
    await category.selectOption('Tea');
    await expect(headings).toHaveCount(0);
    await expect(catalogRegion(page).getByText('No products found')).toBeVisible();
  });
});
