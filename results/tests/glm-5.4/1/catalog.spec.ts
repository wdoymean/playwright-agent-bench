import { test, expect } from '@playwright/test';
import {
  PRODUCTS,
  productNames,
  productHeadings,
  productCard,
  searchBox,
  categorySelect,
  sortSelect,
} from './helpers';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('lists every product in the featured order with name, category, price and an Add to cart button', async ({
    page,
  }) => {
    await expect(productHeadings(page)).toHaveText(productNames(PRODUCTS));

    for (const product of PRODUCTS) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading', { level: 3 })).toHaveText(product.name);

      // Only the category and the price are shown - never a stock count.
      const expectedParagraphs =
        product.stock === 0
          ? [product.category, product.price, 'Out of stock']
          : [product.category, product.price];
      await expect(card.locator('p')).toHaveText(expectedParagraphs);

      const add = card.getByRole('button', { name: 'Add to cart' });
      if (product.stock === 0) {
        await expect(add).toBeDisabled();
      } else {
        await expect(add).toBeEnabled();
      }
    }
  });

  test('search filters products by name with a case-insensitive substring match', async ({
    page,
  }) => {
    await searchBox(page).fill('yirg');
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe']);
    await expect(page.getByText('No products found')).toBeHidden();

    // Same query, different case.
    await searchBox(page).fill('YIRGACHEFFE');
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe']);

    await searchBox(page).fill('sencha');
    await expect(productHeadings(page)).toHaveText(['Sencha Green Tea']);

    await searchBox(page).fill('HOUSE');
    await expect(productHeadings(page)).toHaveText(['House Espresso Blend']);

    // A word that appears in the middle of a name matches too.
    await searchBox(page).fill('supremo');
    await expect(productHeadings(page)).toHaveText(['Colombia Supremo']);
  });

  test('search with no match shows "No products found"', async ({ page }) => {
    await searchBox(page).fill('zzz-nothing');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(productHeadings(page)).toHaveCount(0);
  });

  test('clearing the search shows every product again', async ({ page }) => {
    await searchBox(page).fill('kettle');
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle']);
    await searchBox(page).fill('');
    await expect(productHeadings(page)).toHaveText(productNames(PRODUCTS));
  });

  test('category filter shows only the products of that category', async ({ page }) => {
    await categorySelect(page).selectOption({ label: 'Coffee' });
    await expect(productHeadings(page)).toHaveText([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await categorySelect(page).selectOption({ label: 'Tea' });
    await expect(productHeadings(page)).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await categorySelect(page).selectOption({ label: 'Gear' });
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);

    await categorySelect(page).selectOption({ label: 'All' });
    await expect(productHeadings(page)).toHaveText(productNames(PRODUCTS));
  });

  test('sort by price: low to high and high to low order the products by price', async ({
    page,
  }) => {
    const lowToHigh = [
      'Chamomile', // $8.00
      'Earl Grey', // $9.50
      'Sencha Green Tea', // $12.00
      'Colombia Supremo', // $15.00
      'Ethiopia Yirgacheffe', // $18.00
      'Ceramic Dripper', // $22.00
      'House Espresso Blend', // $25.00
      'Pour-Over Kettle', // $45.00
    ];

    await sortSelect(page).selectOption({ label: 'Price: low to high' });
    await expect(productHeadings(page)).toHaveText(lowToHigh);

    await sortSelect(page).selectOption({ label: 'Price: high to low' });
    await expect(productHeadings(page)).toHaveText([...lowToHigh].reverse());

    await sortSelect(page).selectOption({ label: 'Featured' });
    await expect(productHeadings(page)).toHaveText(productNames(PRODUCTS));
  });

  test('search, category and sort work together', async ({ page }) => {
    // "a" matches Ethiopia Yirgacheffe, Colombia Supremo, Sencha Green Tea,
    // Earl Grey, Chamomile and Ceramic Dripper, but neither House Espresso
    // Blend nor Pour-Over Kettle.
    const matches = [
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
      'Ceramic Dripper',
    ];
    await searchBox(page).fill('a');
    await expect(productHeadings(page)).toHaveText(matches);

    // Restricting to Coffee keeps only the coffee matches ...
    await categorySelect(page).selectOption({ label: 'Coffee' });
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe', 'Colombia Supremo']);

    // ... and sorting reorders what is left ($18.00 vs $15.00).
    await sortSelect(page).selectOption({ label: 'Price: high to low' });
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe', 'Colombia Supremo']);

    await sortSelect(page).selectOption({ label: 'Price: low to high' });
    await expect(productHeadings(page)).toHaveText(['Colombia Supremo', 'Ethiopia Yirgacheffe']);

    // Changing the category while a search and a sort are active still applies all three.
    await categorySelect(page).selectOption({ label: 'Tea' });
    await expect(productHeadings(page)).toHaveText(['Chamomile', 'Earl Grey', 'Sencha Green Tea']);

    await categorySelect(page).selectOption({ label: 'Gear' });
    await expect(productHeadings(page)).toHaveText(['Ceramic Dripper']);

    // A search that matches nothing in the chosen category shows the empty state ...
    await categorySelect(page).selectOption({ label: 'Coffee' });
    await searchBox(page).fill('kettle');
    await expect(productHeadings(page)).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();

    // ... while the same search without the category restriction finds the product.
    await categorySelect(page).selectOption({ label: 'All' });
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle']);
    await expect(page.getByText('No products found')).toBeHidden();
  });

  test('an out-of-stock product shows "Out of stock" and its Add to cart button is disabled', async ({
    page,
  }) => {
    const card = productCard(page, 'Earl Grey');
    await expect(card.getByText('Out of stock')).toBeVisible();
    await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

    // Still true after the catalog is re-rendered by another filter change.
    await categorySelect(page).selectOption({ label: 'Tea' });
    await expect(card.getByText('Out of stock')).toBeVisible();
    await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });
});
