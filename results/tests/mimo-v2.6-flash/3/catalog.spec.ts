import { expect, test } from '@playwright/test';
import {
  PRODUCTS,
  addUnits,
  card,
  categorySelect,
  noResults,
  openShop,
  productHeadings,
  searchBox,
  setCategory,
  setSort,
  textOf,
} from './helpers';

test.describe('Catalog', () => {
  test('lists every product in featured order with name, category, price and no stock counts', async ({
    page,
  }) => {
    await openShop(page);

    // Default "Featured" order.
    await expect(productHeadings(page)).toHaveText(PRODUCTS.map((p) => p.name));

    for (const p of PRODUCTS) {
      const expected =
        `${p.name} ${p.category} ${p.price} ` + (p.stock === 0 ? 'Out of stock Add to cart' : 'Add to cart');
      // The exact card text pins down name, category, price, the out-of-stock
      // label and proves that raw stock counts are never displayed.
      expect(await textOf(card(page, p.name)), `card text of ${p.name}`).toBe(expected);
    }
  });

  test('out of stock product is labelled and its Add to cart button is disabled', async ({ page }) => {
    await openShop(page);

    await expect(card(page, 'Earl Grey').getByText('Out of stock', { exact: true })).toBeVisible();
    await expect(card(page, 'Earl Grey').getByRole('button', { name: 'Add to cart' })).toBeDisabled();

    // Every in-stock product can be added.
    for (const p of PRODUCTS.filter((x) => x.stock > 0)) {
      await expect(card(page, p.name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    }
  });

  test('search filters by case-insensitive substring of the product name', async ({ page }) => {
    await openShop(page);

    await searchBox(page).fill('yirg');
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe']);

    // Mixed-case query still matches.
    await searchBox(page).fill('eTh');
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe']);

    // 'ea' appears in "Sencha Green Tea" and "Earl Grey" only.
    await searchBox(page).fill('EA');
    await expect(productHeadings(page)).toHaveText(['Sencha Green Tea', 'Earl Grey']);

    // Clearing the search restores the whole catalog.
    await searchBox(page).fill('');
    await expect(productHeadings(page)).toHaveText(PRODUCTS.map((p) => p.name));
  });

  test('search matches names only and shows "No products found" when nothing matches', async ({
    page,
  }) => {
    await openShop(page);

    // "coffee" is a category, never part of a product name.
    await searchBox(page).fill('coffee');
    await expect(noResults(page)).toBeVisible();
    await expect(productHeadings(page)).toHaveCount(0);

    await searchBox(page).fill('zzz');
    await expect(noResults(page)).toBeVisible();
    await expect(productHeadings(page)).toHaveCount(0);

    await searchBox(page).fill('kettle');
    await expect(noResults(page)).toBeHidden();
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle']);
  });

  test('category select shows only the products of that category', async ({ page }) => {
    await openShop(page);

    await setCategory(page, 'Tea');
    await expect(productHeadings(page)).toHaveText([
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);
    await expect(categorySelect(page)).toHaveValue(/Tea/);

    await setCategory(page, 'Coffee');
    await expect(productHeadings(page)).toHaveText([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await setCategory(page, 'Gear');
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);

    await setCategory(page, 'All');
    await expect(productHeadings(page)).toHaveText(PRODUCTS.map((p) => p.name));
  });

  test('sort by price low to high and high to low', async ({ page }) => {
    await openShop(page);

    const byPriceAsc = [...PRODUCTS]
      .sort((a, b) => parseFloat(a.price.slice(1)) - parseFloat(b.price.slice(1)))
      .map((p) => p.name);
    const byPriceDesc = [...byPriceAsc].reverse();

    await setSort(page, 'Price: low to high');
    await expect(productHeadings(page)).toHaveText(byPriceAsc);

    await setSort(page, 'Price: high to low');
    await expect(productHeadings(page)).toHaveText(byPriceDesc);

    // Explicit expectations so a broken fixture cannot hide a sorting bug.
    expect(byPriceAsc[0]).toBe('Chamomile');
    expect(byPriceAsc[byPriceAsc.length - 1]).toBe('Pour-Over Kettle');

    await setSort(page, 'Featured');
    await expect(productHeadings(page)).toHaveText(PRODUCTS.map((p) => p.name));
  });

  test('search, category and sort work together', async ({ page }) => {
    await openShop(page);

    await searchBox(page).fill('e');
    await setCategory(page, 'Tea');
    await setSort(page, 'Price: low to high');
    await expect(productHeadings(page)).toHaveText(['Chamomile', 'Earl Grey', 'Sencha Green Tea']);

    // A search that cannot match anything inside the chosen category.
    await setCategory(page, 'Gear');
    await searchBox(page).fill('green');
    await expect(noResults(page)).toBeVisible();
    await expect(productHeadings(page)).toHaveCount(0);

    // Reordering still applies while a category filter is active.
    await searchBox(page).fill('');
    await setSort(page, 'Price: high to low');
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);
  });

  test('stock counts are never shown on a card, even after interacting with the cart', async ({
    page,
  }) => {
    await openShop(page);
    // Put several units of the lowest-stock in-store product in the cart.
    await addUnits(page, 'Pour-Over Kettle', 2);

    for (const p of PRODUCTS) {
      const text = await textOf(card(page, p.name));
      expect(text, `stock count leaked on ${p.name}`).not.toMatch(/\bstock[:\s]?\d+/i);
      expect(text).toContain(p.price);
    }
  });
});
