import { expect, test } from '@playwright/test';
import {
  PRODUCTS,
  card,
  categorySelect,
  expectProducts,
  gotoShop,
  noResultsNotice,
  productList,
  productNames,
  searchBox,
  sortSelect,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await gotoShop(page);
});

test('shows every product in the default "Featured" order with name, category and price', async ({
  page,
}) => {
  await expect(sortSelect(page)).toHaveValue('featured');
  await expect(productList(page).getByRole('listitem')).toHaveCount(PRODUCTS.length);
  expect(await productNames(page)).toEqual(PRODUCTS.map((p) => p.name));

  for (const item of PRODUCTS) {
    const itemCard = card(page, item.name);
    await expect(itemCard).toBeVisible();
    await expect(itemCard.getByRole('heading', { name: item.name })).toBeVisible();
    await expect(itemCard.getByText(item.category, { exact: true })).toBeVisible();
    await expect(itemCard.getByText(item.price, { exact: true })).toBeVisible();
    await expect(itemCard.getByRole('button', { name: 'Add to cart' })).toBeAttached();
  }

  // Stock counts are not shown anywhere on the cards.
  await expect(productList(page).getByText('5', { exact: true })).toHaveCount(0);
  await expect(productList(page).getByText('10', { exact: true })).toHaveCount(0);
});

test('only the out-of-stock product shows "Out of stock" and has a disabled Add to cart button', async ({
  page,
}) => {
  for (const item of PRODUCTS) {
    const itemCard = card(page, item.name);
    const addButton = itemCard.getByRole('button', { name: 'Add to cart' });
    if (item.stock === 0) {
      await expect(itemCard.getByText('Out of stock')).toBeVisible();
      await expect(addButton).toBeDisabled();
    } else {
      await expect(itemCard.getByText('Out of stock')).toHaveCount(0);
      await expect(addButton).toBeEnabled();
    }
  }
});

test('search filters products by a case-insensitive name substring', async ({ page }) => {
  await searchBox(page).fill('ESPRESSO');
  await expectProducts(page, ['House Espresso Blend']);

  // Mid-word, lower-case substring.
  await searchBox(page).fill('il');
  await expectProducts(page, ['Chamomile']);

  await searchBox(page).fill('Tea');
  await expectProducts(page, ['Sencha Green Tea']);

  await searchBox(page).fill('');
  await expectProducts(page, PRODUCTS.map((p) => p.name));
});

test('search shows "No products found" when nothing matches', async ({ page }) => {
  await searchBox(page).fill('matcha');
  await expect(noResultsNotice(page)).toBeVisible();
  expect(await productNames(page)).toEqual([]);

  // Search matches product names only, not categories.
  await searchBox(page).fill('coffee');
  await expect(noResultsNotice(page)).toBeVisible();
  expect(await productNames(page)).toEqual([]);

  // Clearing the search restores the catalog and hides the message.
  await searchBox(page).fill('');
  await expect(noResultsNotice(page)).toBeHidden();
  await expectProducts(page, PRODUCTS.map((p) => p.name));
});

test('category select filters the catalog', async ({ page }) => {
  await categorySelect(page).selectOption({ label: 'Coffee' });
  await expectProducts(page, ['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']);

  await categorySelect(page).selectOption({ label: 'Tea' });
  await expectProducts(page, ['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

  await categorySelect(page).selectOption({ label: 'Gear' });
  await expectProducts(page, ['Pour-Over Kettle', 'Ceramic Dripper']);

  await categorySelect(page).selectOption({ label: 'All' });
  await expectProducts(page, PRODUCTS.map((p) => p.name));
});

test('sorting by price reorders the catalog', async ({ page }) => {
  await sortSelect(page).selectOption({ label: 'Price: low to high' });
  await expectProducts(page, [
    'Chamomile',
    'Earl Grey',
    'Sencha Green Tea',
    'Colombia Supremo',
    'Ethiopia Yirgacheffe',
    'Ceramic Dripper',
    'House Espresso Blend',
    'Pour-Over Kettle',
  ]);

  await sortSelect(page).selectOption({ label: 'Price: high to low' });
  await expectProducts(page, [
    'Pour-Over Kettle',
    'House Espresso Blend',
    'Ceramic Dripper',
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
    'Sencha Green Tea',
    'Earl Grey',
    'Chamomile',
  ]);

  await sortSelect(page).selectOption({ label: 'Featured' });
  await expectProducts(page, PRODUCTS.map((p) => p.name));
});

test('search, category and sort work together', async ({ page }) => {
  await categorySelect(page).selectOption({ label: 'Tea' });
  await sortSelect(page).selectOption({ label: 'Price: low to high' });
  await expectProducts(page, ['Chamomile', 'Earl Grey', 'Sencha Green Tea']);

  await sortSelect(page).selectOption({ label: 'Price: high to low' });
  await expectProducts(page, ['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

  await searchBox(page).fill('CH');
  await expectProducts(page, ['Sencha Green Tea', 'Chamomile']);

  // Search is combined with the selected category: the kettle is not a Tea.
  await searchBox(page).fill('Kettle');
  await expect(noResultsNotice(page)).toBeVisible();

  await categorySelect(page).selectOption({ label: 'Gear' });
  await searchBox(page).fill('kettle');
  await expect(noResultsNotice(page)).toBeHidden();
  await expectProducts(page, ['Pour-Over Kettle']);
});
