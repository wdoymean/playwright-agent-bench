import { expect, test } from '@playwright/test';
import {
  FEATURED_ORDER,
  PRODUCTS,
  addToCart,
  addToCartButton,
  cartLines,
  categorySelect,
  expectCartCount,
  money,
  namesIn,
  productCard,
  productNames,
  searchField,
  sortSelect,
  sortedByPrice,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Catalog', () => {
  test('lists every product in the default "Featured" order', async ({ page }) => {
    await expect(productNames(page)).toHaveText(FEATURED_ORDER);
  });

  test('each product card shows name, category, price and an "Add to cart" button', async ({ page }) => {
    for (const item of PRODUCTS) {
      const card = productCard(page, item.name);
      await expect(card.getByRole('heading', { name: item.name })).toBeVisible();
      await expect(card).toContainText(item.category);
      await expect(card).toContainText(money(item.cents));
      await expect(addToCartButton(page, item.name)).toBeVisible();
    }
  });

  test('product cards show name, category, price and stock state only (no stock counts)', async ({ page }) => {
    for (const item of PRODUCTS) {
      const card = productCard(page, item.name);
      await expect(card).toContainText(item.name);
      const text = (await card.innerText()).replace(/\s+/g, ' ').trim();
      const expected =
        item.stock === 0
          ? `${item.name} ${item.category} ${money(item.cents)} Out of stock Add to cart`
          : `${item.name} ${item.category} ${money(item.cents)} Add to cart`;
      expect(text, `unexpected content on the card of ${item.name}`).toBe(expected);
    }
  });

  test('an out-of-stock product shows "Out of stock" and cannot be added to the cart', async ({ page }) => {
    const card = productCard(page, 'Earl Grey');
    await expect(card).toContainText('Out of stock');
    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();

    // the out-of-stock product cannot be added, so the cart stays empty
    await expect(cartLines(page)).toHaveCount(0);
    await expectCartCount(page, 0);
  });

  test('all in-stock products have an enabled "Add to cart" button', async ({ page }) => {
    for (const item of PRODUCTS.filter((p) => p.stock > 0)) {
      await expect(addToCartButton(page, item.name), `${item.name} should be addable`).toBeEnabled();
    }
  });

  test('search matches names case-insensitively as a substring', async ({ page }) => {
    const search = searchField(page);

    await search.fill('GREEN');
    await expect(productNames(page)).toHaveText(['Sencha Green Tea']);

    // mid-word substring, lowercase query
    await search.fill('presso');
    await expect(productNames(page)).toHaveText(['House Espresso Blend']);

    // mixed case query; several matches keep the featured order
    await search.fill('Ea');
    await expect(productNames(page)).toHaveText(['Sencha Green Tea', 'Earl Grey']);

    // clearing the search restores the full catalog
    await search.fill('');
    await expect(productNames(page)).toHaveText(FEATURED_ORDER);
  });

  test('search shows "No products found" when nothing matches', async ({ page }) => {
    await searchField(page).fill('matcha powder');

    await expect(page.getByText('No products found', { exact: true })).toBeVisible();
    await expect(productNames(page)).toHaveCount(0);
  });

  test('the category select shows only the products of the chosen category', async ({ page }) => {
    const category = categorySelect(page);

    await expect(category.getByRole('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

    await category.selectOption('Coffee');
    await expect(productNames(page)).toHaveText(namesIn('Coffee'));

    await category.selectOption('Tea');
    await expect(productNames(page)).toHaveText(namesIn('Tea'));

    await category.selectOption('Gear');
    await expect(productNames(page)).toHaveText(namesIn('Gear'));

    await category.selectOption('All');
    await expect(productNames(page)).toHaveText(FEATURED_ORDER);
  });

  test('sort by price orders products low to high and high to low', async ({ page }) => {
    const sort = sortSelect(page);

    await sort.selectOption('Price: low to high');
    await expect(productNames(page)).toHaveText(sortedByPrice('asc'));

    await sort.selectOption('Price: high to low');
    await expect(productNames(page)).toHaveText(sortedByPrice('desc'));

    await sort.selectOption('Featured');
    await expect(productNames(page)).toHaveText(FEATURED_ORDER);
  });

  test('search, category and sort work together', async ({ page }) => {
    await categorySelect(page).selectOption('Coffee');
    await sortSelect(page).selectOption('Price: high to low');
    await searchField(page).fill('o');

    // all coffees contain an "o" in their name, sorted by descending price
    await expect(productNames(page)).toHaveText(['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);

    await categorySelect(page).selectOption('Tea');
    await sortSelect(page).selectOption('Price: low to high');
    await searchField(page).fill('ea');

    // only the teas matching "ea", cheapest first
    await expect(productNames(page)).toHaveText(['Earl Grey', 'Sencha Green Tea']);

    // a filter combination without matches shows the empty state
    await searchField(page).fill('kettle');
    await expect(page.getByText('No products found', { exact: true })).toBeVisible();
  });

  test('filtering the catalog does not change the cart', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await categorySelect(page).selectOption('Gear');
    await searchField(page).fill('');

    await expectCartCount(page, 1);
    await expect(cartLines(page)).toHaveCount(1);
  });
});
