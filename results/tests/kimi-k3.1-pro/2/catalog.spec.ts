import { expect, test } from '@playwright/test';
import {
  PRODUCTS,
  expectProductOrder,
  money,
  productCard,
  productList,
} from './shop';

const FEATURED_ORDER = PRODUCTS.map((product) => product.name);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('shows every catalog product in featured order with its details and no stock count', async ({
  page,
}) => {
  await expectProductOrder(page, FEATURED_ORDER);

  for (const product of PRODUCTS) {
    const card = productCard(page, product.name);
    const expectedLines = [
      product.name,
      product.category,
      money(product.price),
      ...(product.stock === 0 ? ['Out of stock'] : []),
      'Add to cart',
    ];

    const visibleLines = (await card.innerText())
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    expect(visibleLines).toEqual(expectedLines);

    const addButton = card.getByRole('button', { name: 'Add to cart', exact: true });
    if (product.stock === 0) {
      await expect(addButton).toBeDisabled();
    } else {
      await expect(addButton).toBeEnabled();
      await expect(card).not.toContainText('Out of stock');
    }
  }
});

test('search uses case-insensitive name substrings and reports when there are no matches', async ({
  page,
}) => {
  const search = page.getByRole('searchbox', { name: 'Search', exact: true });

  await search.fill('oLo');
  await expectProductOrder(page, ['Colombia Supremo']);

  await search.fill('GREEN');
  await expectProductOrder(page, ['Sencha Green Tea']);

  // Categories are not searched: only a product's name is considered.
  await search.fill('coffee');
  await expect(page.getByText('No products found', { exact: true })).toBeVisible();
  await expect(productList(page).getByRole('listitem')).toHaveCount(0);

  await search.fill('definitely-not-a-product');
  await expect(page.getByText('No products found', { exact: true })).toBeVisible();

  await search.fill('');
  await expectProductOrder(page, FEATURED_ORDER);
  await expect(page.getByText('No products found', { exact: true })).toBeHidden();
});

test('category select offers all categories and filters the catalog', async ({ page }) => {
  const category = page.getByRole('combobox', { name: 'Category', exact: true });
  await expect(category.getByRole('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

  for (const selectedCategory of ['Coffee', 'Tea', 'Gear'] as const) {
    await category.selectOption({ label: selectedCategory });
    await expectProductOrder(
      page,
      PRODUCTS.filter((product) => product.category === selectedCategory).map(
        (product) => product.name,
      ),
    );
  }

  await category.selectOption({ label: 'All' });
  await expectProductOrder(page, FEATURED_ORDER);
});

test('sorts by price in both directions and can return to featured order', async ({ page }) => {
  const sort = page.getByRole('combobox', { name: 'Sort by', exact: true });
  await expect(sort.getByRole('option')).toHaveText([
    'Featured',
    'Price: low to high',
    'Price: high to low',
  ]);

  const lowToHigh = [...PRODUCTS].sort((a, b) => a.price - b.price).map((product) => product.name);
  await sort.selectOption({ label: 'Price: low to high' });
  await expectProductOrder(page, lowToHigh);

  await sort.selectOption({ label: 'Price: high to low' });
  await expectProductOrder(page, [...lowToHigh].reverse());

  await sort.selectOption({ label: 'Featured' });
  await expectProductOrder(page, FEATURED_ORDER);
});

test('search, category, and price sorting compose together', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Coffee' });
  await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('s');
  await page
    .getByRole('combobox', { name: 'Sort by', exact: true })
    .selectOption({ label: 'Price: low to high' });

  await expectProductOrder(page, ['Colombia Supremo', 'House Espresso Blend']);

  await page
    .getByRole('combobox', { name: 'Sort by', exact: true })
    .selectOption({ label: 'Price: high to low' });
  await expectProductOrder(page, ['House Espresso Blend', 'Colombia Supremo']);

  await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('Chamomile');
  await expect(page.getByText('No products found', { exact: true })).toBeVisible();
  await expect(productList(page).getByRole('listitem')).toHaveCount(0);
});
