import { expect, test } from '@playwright/test';
import {
  CATALOG,
  PRODUCT_NAMES,
  catalogNames,
  categorySelect,
  openShop,
  productCard,
  productList,
  searchBox,
  sortSelect,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test('catalog lists every product in featured order with name, category and price', async ({ page }) => {
  await expect.poll(() => catalogNames(page)).toEqual(PRODUCT_NAMES);

  for (const product of CATALOG) {
    const card = productCard(page, product.name);
    await expect(card.getByRole('heading', { name: product.name })).toBeVisible();
    await expect(card.getByText(product.price, { exact: true })).toBeVisible();
    await expect(card.getByText(product.category, { exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
  }
});

test('a product without stock is marked out of stock and cannot be added', async ({ page }) => {
  const card = productCard(page, 'Earl Grey');
  await expect(card.getByText('Out of stock', { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

  // in-stock products are not labelled as out of stock
  await expect(productCard(page, 'Chamomile').getByText('Out of stock')).toHaveCount(0);
  await expect(productCard(page, 'Ethiopia Yirgacheffe').getByText('Out of stock')).toHaveCount(0);
});

test('search filters the catalog by product name, case-insensitively', async ({ page }) => {
  await searchBox(page).fill('COLOMBIA');
  await expect.poll(() => catalogNames(page)).toEqual(['Colombia Supremo']);

  await searchBox(page).fill('colombia');
  await expect.poll(() => catalogNames(page)).toEqual(['Colombia Supremo']);

  await searchBox(page).fill('grey');
  await expect.poll(() => catalogNames(page)).toEqual(['Earl Grey']);

  await searchBox(page).fill('sencha');
  await expect.poll(() => catalogNames(page)).toEqual(['Sencha Green Tea']);

  await searchBox(page).fill('tea');
  await expect.poll(() => catalogNames(page)).toEqual(['Sencha Green Tea']);
});

test('search matches names only, not categories', async ({ page }) => {
  await searchBox(page).fill('coffee');
  await expect.poll(() => catalogNames(page)).toEqual([]);
});

test('a search without matches shows "No products found"', async ({ page }) => {
  await searchBox(page).fill('zzz');
  await expect(page.getByText('No products found', { exact: true })).toBeVisible();
  await expect(productList(page).getByRole('listitem')).toHaveCount(0);
});

test('clearing the search restores the whole catalog', async ({ page }) => {
  await searchBox(page).fill('chamomile');
  await expect.poll(() => catalogNames(page)).toEqual(['Chamomile']);

  await searchBox(page).fill('');
  await expect.poll(() => catalogNames(page)).toEqual(PRODUCT_NAMES);
});

test('category filter shows only the products of that category', async ({ page }) => {
  await categorySelect(page).selectOption('Coffee');
  await expect.poll(() => catalogNames(page)).toEqual([
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
    'House Espresso Blend',
  ]);

  await categorySelect(page).selectOption('Tea');
  await expect.poll(() => catalogNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

  await categorySelect(page).selectOption('Gear');
  await expect.poll(() => catalogNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

  await categorySelect(page).selectOption('All');
  await expect.poll(() => catalogNames(page)).toEqual(PRODUCT_NAMES);
});

test('sorting by price low to high orders the catalog by ascending price', async ({ page }) => {
  await sortSelect(page).selectOption({ label: 'Price: low to high' });
  await expect.poll(() => catalogNames(page)).toEqual([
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

test('sorting by price high to low orders the catalog by descending price', async ({ page }) => {
  await sortSelect(page).selectOption({ label: 'Price: high to low' });
  await expect.poll(() => catalogNames(page)).toEqual([
    'Pour-Over Kettle',
    'House Espresso Blend',
    'Ceramic Dripper',
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
    'Sencha Green Tea',
    'Earl Grey',
    'Chamomile',
  ]);
});

test('sorting by price keeps the featured order as an option', async ({ page }) => {
  await sortSelect(page).selectOption({ label: 'Price: low to high' });
  await expect.poll(() => catalogNames(page)).not.toEqual(PRODUCT_NAMES);

  await sortSelect(page).selectOption({ label: 'Featured' });
  await expect.poll(() => catalogNames(page)).toEqual(PRODUCT_NAMES);
});

test('search, category and sort are applied together', async ({ page }) => {
  await searchBox(page).fill('green');
  await categorySelect(page).selectOption('Tea');
  await sortSelect(page).selectOption({ label: 'Price: high to low' });
  await expect.poll(() => catalogNames(page)).toEqual(['Sencha Green Tea']);

  await searchBox(page).fill('');
  await categorySelect(page).selectOption('Gear');
  await sortSelect(page).selectOption({ label: 'Price: high to low' });
  await expect.poll(() => catalogNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

  await categorySelect(page).selectOption('All');
  await expect.poll(() => catalogNames(page)).toEqual([
    'Pour-Over Kettle',
    'House Espresso Blend',
    'Ceramic Dripper',
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
    'Sencha Green Tea',
    'Earl Grey',
    'Chamomile',
  ]);
});

test('search and category filter narrow the catalog together', async ({ page }) => {
  await searchBox(page).fill('chamomile');
  await categorySelect(page).selectOption('Coffee');
  await expect.poll(() => catalogNames(page)).toEqual([]);

  await categorySelect(page).selectOption('Tea');
  await expect.poll(() => catalogNames(page)).toEqual(['Chamomile']);
});

test('filtering does not change which products can be added to the cart', async ({ page }) => {
  await categorySelect(page).selectOption('Tea');
  await expect(productCard(page, 'Earl Grey').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  await expect(productCard(page, 'Chamomile').getByRole('button', { name: 'Add to cart' })).toBeEnabled();

  await searchBox(page).fill('chamomile');
  await expect(productCard(page, 'Chamomile').getByRole('button', { name: 'Add to cart' })).toBeEnabled();
});
