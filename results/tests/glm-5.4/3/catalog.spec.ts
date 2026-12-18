import { expect, test } from '@playwright/test';
import {
  FEATURED_ORDER,
  PRICE_LOW_TO_HIGH,
  PRODUCTS,
  categorySelect,
  noProductsFound,
  productCard,
  productHeadings,
  searchBox,
  sortSelect,
} from './helpers';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('lists every product in Featured order with name, category and price', async ({ page }) => {
    await expect(productHeadings(page)).toHaveText(FEATURED_ORDER);

    for (const [name, info] of Object.entries(PRODUCTS)) {
      const card = productCard(page, name);
      await expect(card.getByRole('heading')).toHaveText(name);
      await expect(card.getByText(info.category, { exact: true })).toHaveText(info.category);
      await expect(card.getByText(info.price, { exact: true })).toHaveText(info.price);
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
      // Stock counts are not shown on the cards.
      await expect(card).not.toContainText(/\d+\s*(in stock|left|available)|stock:/i);
    }
  });

  test('search filters products by a case-insensitive substring of the name', async ({ page }) => {
    const search = searchBox(page);

    await search.fill('YIRG');
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe']);

    await search.fill('tea');
    await expect(productHeadings(page)).toHaveText(['Sencha Green Tea']);

    await search.fill('grey');
    await expect(productHeadings(page)).toHaveText(['Earl Grey']);

    await search.fill('');
    await expect(productHeadings(page)).toHaveText(FEATURED_ORDER);
  });

  test('search with no matches shows "No products found"', async ({ page }) => {
    await expect(noProductsFound(page)).toBeHidden();

    await searchBox(page).fill('zzz');
    await expect(noProductsFound(page)).toBeVisible();
    await expect(productHeadings(page)).toHaveText([]);

    await searchBox(page).fill('coffee');
    await expect(noProductsFound(page)).toBeVisible(); // no product is named "coffee"
    await expect(productHeadings(page)).toHaveText([]);

    await searchBox(page).fill('kettle');
    await expect(noProductsFound(page)).toBeHidden();
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle']);
  });

  test('category select shows only the products of that category', async ({ page }) => {
    const category = categorySelect(page);

    await category.selectOption({ label: 'Coffee' });
    await expect(productHeadings(page)).toHaveText(['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']);

    await category.selectOption({ label: 'Tea' });
    await expect(productHeadings(page)).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await category.selectOption({ label: 'Gear' });
    await expect(productHeadings(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);

    await category.selectOption({ label: 'All' });
    await expect(productHeadings(page)).toHaveText(FEATURED_ORDER);
  });

  test('sort by price orders products from low to high or high to low', async ({ page }) => {
    const sort = sortSelect(page);

    await sort.selectOption({ label: 'Price: low to high' });
    await expect(productHeadings(page)).toHaveText(PRICE_LOW_TO_HIGH);

    await sort.selectOption({ label: 'Price: high to low' });
    await expect(productHeadings(page)).toHaveText([...PRICE_LOW_TO_HIGH].reverse());

    await sort.selectOption({ label: 'Featured' });
    await expect(productHeadings(page)).toHaveText(FEATURED_ORDER);
  });

  test('search, category and sort work together', async ({ page }) => {
    const search = searchBox(page);
    const category = categorySelect(page);
    const sort = sortSelect(page);

    // Names containing the letter "a": Ethiopia Yirgacheffe, Colombia Supremo, Sencha Green Tea,
    // Earl Grey, Chamomile, Ceramic Dripper.
    await search.fill('A');
    await expect(productHeadings(page)).toHaveText([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
      'Ceramic Dripper',
    ]);

    // Restrict to Tea while the search is active.
    await category.selectOption({ label: 'Tea' });
    await expect(productHeadings(page)).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await sort.selectOption({ label: 'Price: low to high' });
    await expect(productHeadings(page)).toHaveText(['Chamomile', 'Earl Grey', 'Sencha Green Tea']);

    await sort.selectOption({ label: 'Price: high to low' });
    await expect(productHeadings(page)).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    // Gear products containing "a": only Ceramic Dripper.
    await category.selectOption({ label: 'Gear' });
    await expect(productHeadings(page)).toHaveText(['Ceramic Dripper']);

    // Back to All, keep the search and the sort.
    await category.selectOption({ label: 'All' });
    await sort.selectOption({ label: 'Price: low to high' });
    await expect(productHeadings(page)).toHaveText([
      'Chamomile',
      'Earl Grey',
      'Sencha Green Tea',
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'Ceramic Dripper',
    ]);

    // Category alone (no search) with sort still applied.
    await search.fill('');
    await category.selectOption({ label: 'Coffee' });
    await expect(productHeadings(page)).toHaveText(['Colombia Supremo', 'Ethiopia Yirgacheffe', 'House Espresso Blend']);

    await search.fill('nothing-matches');
    await expect(noProductsFound(page)).toBeVisible();
    await expect(productHeadings(page)).toHaveText([]);
  });

  test('a product with zero stock shows "Out of stock" and a disabled Add to cart button', async ({ page }) => {
    const earlGrey = productCard(page, 'Earl Grey');
    await expect(earlGrey.getByText('Out of stock')).toBeVisible();
    await expect(earlGrey.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

    // In-stock products show neither the label nor a disabled button.
    const colombia = productCard(page, 'Colombia Supremo');
    await expect(colombia).not.toContainText('Out of stock');
    await expect(colombia.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
  });
});
