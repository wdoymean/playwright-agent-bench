import { test, expect } from '@playwright/test';
import {
  FEATURED,
  addToCartButton,
  catalog,
  categorySelect,
  expectProductNames,
  noResults,
  productCard,
  searchBox,
  sortSelect,
} from './helpers';

const BY_NAME = FEATURED.map((p) => p.name);

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('lists every product in the default Featured order with name, category, price and add button', async ({
    page,
  }) => {
    await expectProductNames(page, BY_NAME);

    for (const product of FEATURED) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading', { level: 3, name: product.name })).toBeVisible();
      await expect(card).toContainText(product.category);
      await expect(card).toContainText(product.price);
      if (product.stock === 0) {
        await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
      } else {
        await expect(card.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
      }
    }
  });

  test('does not show stock counts for products that are in stock', async ({ page }) => {
    for (const product of FEATURED) {
      const text = await productCard(page, product.name).innerText();
      if (product.stock === 0) {
        expect(text).toContain('Out of stock');
      } else {
        expect(text).not.toMatch(/stock/i);
        // The raw stock number must not be rendered anywhere on the card.
        expect(text).not.toMatch(new RegExp(`\\b${product.stock}\\b`));
      }
    }
  });

  test('an out-of-stock product shows "Out of stock" and a disabled Add to cart button', async ({
    page,
  }) => {
    const earlGrey = productCard(page, 'Earl Grey');
    await expect(earlGrey).toContainText('Out of stock');
    await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

    // In-stock products do not show that message.
    await expect(productCard(page, 'Chamomile')).not.toContainText('Out of stock');
    await expect(addToCartButton(page, 'Chamomile')).toBeEnabled();
  });

  test('search filters products by name with a case-insensitive substring match', async ({
    page,
  }) => {
    await searchBox(page).fill('earl');
    await expectProductNames(page, ['Earl Grey']);

    await searchBox(page).fill('EARL');
    await expectProductNames(page, ['Earl Grey']);

    await searchBox(page).fill('green tea');
    await expectProductNames(page, ['Sencha Green Tea']);

    await searchBox(page).fill('kettle');
    await expectProductNames(page, ['Pour-Over Kettle']);

    // Searching only matches names, not categories or prices.
    await searchBox(page).fill('coffee');
    await expect(noResults(page)).toBeVisible();

    await searchBox(page).clear();
    await expectProductNames(page, BY_NAME);
  });

  test('shows "No products found" when nothing matches the search', async ({ page }) => {
    await searchBox(page).fill('zzz');
    await expect(noResults(page)).toBeVisible();
    await expectProductNames(page, []);

    await searchBox(page).clear();
    await expect(noResults(page)).toBeHidden();
    await expectProductNames(page, BY_NAME);
  });

  test('the Category select shows only the products of that category', async ({ page }) => {
    await categorySelect(page).selectOption({ label: 'Coffee' });
    await expectProductNames(page, [
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await categorySelect(page).selectOption({ label: 'Tea' });
    await expectProductNames(page, ['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await categorySelect(page).selectOption({ label: 'Gear' });
    await expectProductNames(page, ['Pour-Over Kettle', 'Ceramic Dripper']);

    await categorySelect(page).selectOption({ label: 'All' });
    await expectProductNames(page, BY_NAME);
  });

  test('Sort by "Price: low to high" orders products by ascending price', async ({ page }) => {
    await sortSelect(page).selectOption({ label: 'Price: low to high' });
    await expectProductNames(page, [
      'Chamomile', // $8.00
      'Earl Grey', // $9.50
      'Sencha Green Tea', // $12.00
      'Colombia Supremo', // $15.00
      'Ethiopia Yirgacheffe', // $18.00
      'Ceramic Dripper', // $22.00
      'House Espresso Blend', // $25.00
      'Pour-Over Kettle', // $45.00
    ]);
  });

  test('Sort by "Price: high to low" orders products by descending price', async ({ page }) => {
    await sortSelect(page).selectOption({ label: 'Price: high to low' });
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

    // Featured restores the default order.
    await sortSelect(page).selectOption({ label: 'Featured' });
    await expectProductNames(page, BY_NAME);
  });

  test('search, category and sort work together', async ({ page }) => {
    await searchBox(page).fill('GREEN');
    await categorySelect(page).selectOption({ label: 'Tea' });
    await sortSelect(page).selectOption({ label: 'Price: low to high' });
    await expectProductNames(page, ['Sencha Green Tea']);

    // The search still applies after changing category and sort.
    await sortSelect(page).selectOption({ label: 'Price: high to low' });
    await expectProductNames(page, ['Sencha Green Tea']);

    // A search that matches nothing in the selected category shows the empty state.
    await searchBox(page).fill('espresso');
    await expect(noResults(page)).toBeVisible();
    await expectProductNames(page, []);

    // Clearing the search leaves the category + sort filters in effect.
    await searchBox(page).clear();
    await categorySelect(page).selectOption({ label: 'Gear' });
    await expectProductNames(page, ['Pour-Over Kettle', 'Ceramic Dripper']);

    // Resetting everything shows the full featured catalog.
    await categorySelect(page).selectOption({ label: 'All' });
    await sortSelect(page).selectOption({ label: 'Featured' });
    await expectProductNames(page, BY_NAME);
  });

  test('all eight products are rendered inside the catalog region', async ({ page }) => {
    const listed = catalog(page).getByRole('list', { name: 'Products' }).getByRole('listitem');
    await expect(listed).toHaveCount(FEATURED.length);
  });
});
