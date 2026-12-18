import { test, expect } from '@playwright/test';
import {
  PRODUCTS,
  gotoShop,
  productCard,
  productCards,
  productHeadings,
  expectProductNames,
  searchField,
  categoryFilter,
  sortSelector,
  money,
} from './helpers';

test.describe('Catalog', () => {
  test('lists every product in featured order with name, category and price', async ({ page }) => {
    await gotoShop(page);

    await expect(productCards(page)).toHaveCount(PRODUCTS.length);
    await expect(productHeadings(page)).toHaveText(PRODUCTS.map((p) => p.name));

    for (const product of PRODUCTS) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading')).toHaveText(product.name);
      await expect(card.getByText(product.category, { exact: true })).toBeVisible();
      await expect(card.getByText(money(product.price), { exact: true })).toBeVisible();
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('offers the documented category and sort options', async ({ page }) => {
    await gotoShop(page);

    await expect(categoryFilter(page).locator('option')).toHaveText([
      'All',
      'Coffee',
      'Tea',
      'Gear',
    ]);
    await expect(sortSelector(page).locator('option')).toHaveText([
      'Featured',
      'Price: low to high',
      'Price: high to low',
    ]);

    await expect(categoryFilter(page)).toHaveValue('All');
    await expect(sortSelector(page)).toHaveValue('featured');
  });

  test('shows stock counts nowhere', async ({ page }) => {
    await gotoShop(page);

    await expect(page.getByText('Out of stock')).toHaveCount(1);
    for (const product of PRODUCTS) {
      await expect(productCard(page, product.name)).not.toContainText(/\d+\s*(units?\s*)?in stock/i);
    }
  });

  test('marks the out of stock product and disables its add to cart button', async ({ page }) => {
    await gotoShop(page);

    const earlGrey = productCard(page, 'Earl Grey');
    await expect(earlGrey.getByText('Out of stock')).toBeVisible();
    await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });

  test('filters products by name', async ({ page }) => {
    await gotoShop(page);

    await searchField(page).fill('colombia');
    await expect(productCards(page)).toHaveCount(1);
    await expectProductNames(page, ['Colombia Supremo']);

    await searchField(page).fill('yirgacheffe');
    await expect(productCards(page)).toHaveCount(1);
    await expectProductNames(page, ['Ethiopia Yirgacheffe']);

    await searchField(page).fill('green');
    await expect(productCards(page)).toHaveCount(1);
    await expectProductNames(page, ['Sencha Green Tea']);
  });

  test('matches the search case-insensitively', async ({ page }) => {
    await gotoShop(page);

    await searchField(page).fill('COLOMBIA');
    await expectProductNames(page, ['Colombia Supremo']);

    await searchField(page).fill('sEnChA gReEn tEa');
    await expectProductNames(page, ['Sencha Green Tea']);

    await searchField(page).fill('TEA');
    await expectProductNames(page, ['Sencha Green Tea']);
  });

  test('shows "No products found" when the search matches nothing', async ({ page }) => {
    await gotoShop(page);

    await searchField(page).fill('zzzz-nothing');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(productCards(page)).toHaveCount(0);
  });

  test('restores the full catalog when the search is cleared', async ({ page }) => {
    await gotoShop(page);

    await searchField(page).fill('colombia');
    await expect(productCards(page)).toHaveCount(1);

    await searchField(page).fill('');
    await expect(productCards(page)).toHaveCount(PRODUCTS.length);
    await expectProductNames(page, PRODUCTS.map((p) => p.name));
  });

  test('shows only the products of the selected category', async ({ page }) => {
    await gotoShop(page);

    await categoryFilter(page).selectOption('Coffee');
    await expect(productCards(page)).toHaveCount(3);
    await expectProductNames(page, [
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await categoryFilter(page).selectOption('Tea');
    await expect(productCards(page)).toHaveCount(3);
    await expectProductNames(page, ['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await categoryFilter(page).selectOption('Gear');
    await expect(productCards(page)).toHaveCount(2);
    await expectProductNames(page, ['Pour-Over Kettle', 'Ceramic Dripper']);

    await categoryFilter(page).selectOption('All');
    await expect(productCards(page)).toHaveCount(PRODUCTS.length);
  });

  test('sorts the products by price', async ({ page }) => {
    await gotoShop(page);

    await sortSelector(page).selectOption('price-asc');
    await expectProductNames(page, [
      'Chamomile',
      'Earl Grey',
      'Sencha Green Tea',
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'Ceramic Dripper',
      'House Espresso Blend',
      'Pour-Over Kettle',
    ]);

    await sortSelector(page).selectOption('price-desc');
    await expectProductNames(page, [
      'Pour-Over Kettle',
      'House Espresso Blend',
      'Ceramic Dripper',
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);

    await sortSelector(page).selectOption('featured');
    await expectProductNames(page, PRODUCTS.map((p) => p.name));
  });

  test('combines search, category and sort', async ({ page }) => {
    await gotoShop(page);

    await searchField(page).fill('green');
    await categoryFilter(page).selectOption('Tea');
    await expectProductNames(page, ['Sencha Green Tea']);

    await categoryFilter(page).selectOption('Coffee');
    await expect(productCards(page)).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();

    await searchField(page).fill('');
    await categoryFilter(page).selectOption('Gear');
    await sortSelector(page).selectOption('price-asc');
    await expectProductNames(page, ['Ceramic Dripper', 'Pour-Over Kettle']);
  });
});
