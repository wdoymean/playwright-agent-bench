import { expect, test } from '@playwright/test';
import {
  FEATURED_ORDER,
  PRODUCTS,
  productCard,
  productHeadings,
  visibleProductNames,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('default "Featured" order lists all eight products in catalog order', async ({ page }) => {
  await expect(productHeadings(page)).toHaveText(FEATURED_ORDER);
});

test('each product card shows name, category and price', async ({ page }) => {
  for (const product of PRODUCTS) {
    const card = productCard(page, product.name);
    await expect(card).toHaveCount(1);
    await expect(card.getByRole('heading', { name: product.name, exact: true })).toBeVisible();
    await expect(card).toContainText(product.category);
    await expect(card).toContainText(product.price);
    await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
  }
});

test('search matches product names case-insensitively as a substring', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search' });

  await search.fill('espresso');
  expect(await visibleProductNames(page)).toEqual(['House Espresso Blend']);

  await search.fill('ESPRESSO');
  expect(await visibleProductNames(page)).toEqual(['House Espresso Blend']);

  await search.fill('eSPrEsSo');
  expect(await visibleProductNames(page)).toEqual(['House Espresso Blend']);

  // substring in the middle of the name, several matches
  await search.fill('gre');
  expect(await visibleProductNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey']);

  await search.fill('le');
  expect(await visibleProductNames(page)).toEqual([
    'House Espresso Blend',
    'Chamomile',
    'Pour-Over Kettle',
  ]);

  await search.fill('LE');
  expect(await visibleProductNames(page)).toEqual([
    'House Espresso Blend',
    'Chamomile',
    'Pour-Over Kettle',
  ]);

  await search.fill('YIRG');
  expect(await visibleProductNames(page)).toEqual(['Ethiopia Yirgacheffe']);
});

test('search only looks at the product name, not the category', async ({ page }) => {
  await page.getByRole('searchbox', { name: 'Search' }).fill('coffee');
  await expect(productHeadings(page)).toHaveCount(0);
  await expect(page.getByText('No products found')).toBeVisible();
});

test('search with no match shows "No products found", clearing restores the catalog', async ({
  page,
}) => {
  const search = page.getByRole('searchbox', { name: 'Search' });

  await search.fill('zzz');
  await expect(productHeadings(page)).toHaveCount(0);
  await expect(page.getByText('No products found')).toBeVisible();

  await search.fill('');
  await expect(page.getByText('No products found')).toBeHidden();
  await expect(productHeadings(page)).toHaveText(FEATURED_ORDER);
});

test('category select filters the catalog', async ({ page }) => {
  const category = page.getByRole('combobox', { name: 'Category' });

  await category.selectOption('Coffee');
  expect(await visibleProductNames(page)).toEqual([
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
    'House Espresso Blend',
  ]);

  await category.selectOption('Tea');
  expect(await visibleProductNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

  await category.selectOption('Gear');
  expect(await visibleProductNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

  await category.selectOption('All');
  expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
});

test('sorting by price low to high and high to low', async ({ page }) => {
  const sort = page.getByRole('combobox', { name: 'Sort by' });

  await sort.selectOption('Price: low to high');
  expect(await visibleProductNames(page)).toEqual([
    'Chamomile',
    'Earl Grey',
    'Sencha Green Tea',
    'Colombia Supremo',
    'Ethiopia Yirgacheffe',
    'Ceramic Dripper',
    'House Espresso Blend',
    'Pour-Over Kettle',
  ]);

  await sort.selectOption('Price: high to low');
  expect(await visibleProductNames(page)).toEqual([
    'Pour-Over Kettle',
    'House Espresso Blend',
    'Ceramic Dripper',
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
    'Sencha Green Tea',
    'Earl Grey',
    'Chamomile',
  ]);

  await sort.selectOption('Featured');
  expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
});

test('search, category and sort work together', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search' });
  const category = page.getByRole('combobox', { name: 'Category' });
  const sort = page.getByRole('combobox', { name: 'Sort by' });

  await category.selectOption('Coffee');
  await sort.selectOption('Price: high to low');
  expect(await visibleProductNames(page)).toEqual([
    'House Espresso Blend',
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
  ]);

  await search.fill('col');
  expect(await visibleProductNames(page)).toEqual(['Colombia Supremo']);
  await expect(page.getByText('No products found')).toBeHidden();

  await search.fill('o');
  expect(await visibleProductNames(page)).toEqual([
    'House Espresso Blend',
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
  ]);

  await category.selectOption('Gear');
  expect(await visibleProductNames(page)).toEqual(['Pour-Over Kettle']);

  await search.fill('zzz');
  await expect(page.getByText('No products found')).toBeVisible();

  await search.fill('');
  await sort.selectOption('Price: low to high');
  await category.selectOption('All');
  expect(await visibleProductNames(page)).toEqual([
    'Chamomile',
    'Earl Grey',
    'Sencha Green Tea',
    'Colombia Supremo',
    'Ethiopia Yirgacheffe',
    'Ceramic Dripper',
    'House Espresso Blend',
    'Pour-Over Kettle',
  ]);
});

test('out-of-stock product shows "Out of stock" and a disabled Add to cart button', async ({
  page,
}) => {
  const earlGrey = productCard(page, 'Earl Grey');
  await expect(earlGrey).toContainText('Out of stock');
  await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

  for (const name of ['Ethiopia Yirgacheffe', 'Chamomile', 'Pour-Over Kettle']) {
    const card = productCard(page, name);
    await expect(card).not.toContainText('Out of stock');
    await expect(card.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
  }
});
