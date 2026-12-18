import { test, expect, type Page } from '@playwright/test';
import {
  FEATURED_NAMES,
  PRICE_ASC_NAMES,
  PRODUCTS,
  addToCartButton,
  categorySelect,
  money,
  noProductsFound,
  openShop,
  productCard,
  productNames,
  productsList,
  searchBox,
  sortSelect,
} from './helpers';

const priceOf = (name: string) => money(PRODUCTS.find((p) => p.name === name)!.price);
const cardPrices = (page: Page) => productsList(page).locator('li > .price');

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test.describe('Catalog', () => {
  test('lists every product in the featured order', async ({ page }) => {
    await expect(productNames(page)).toHaveText(FEATURED_NAMES);
    await expect(productNames(page)).toHaveCount(8);
    await expect(noProductsFound(page)).toBeHidden();
  });

  test('each product card shows name, category, price and an "Add to cart" button', async ({ page }) => {
    for (const product of PRODUCTS) {
      const card = productCard(page, product.name);
      await expect(card).toBeVisible();
      await expect(card.getByRole('heading', { level: 3 })).toHaveText(product.name);
      await expect(card).toContainText(product.category);
      await expect(card).toContainText(money(product.price));
      await expect(addToCartButton(page, product.name)).toBeAttached();
      // Stock counts are not shown on in-stock products.
      if (product.name !== 'Earl Grey') {
        await expect(card).not.toContainText(/stock/i);
      }
    }
  });

  test('out-of-stock product shows "Out of stock" and a disabled Add to cart button', async ({ page }) => {
    const earlGrey = productCard(page, 'Earl Grey');
    await expect(earlGrey).toContainText('Out of stock');
    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();
    // Other products are still purchasable
    await expect(addToCartButton(page, 'Chamomile')).toBeEnabled();
    await expect(productCard(page, 'Chamomile')).not.toContainText('Out of stock');
  });
});

test.describe('Catalog search', () => {
  test('filters products by a case-insensitive substring of the name', async ({ page }) => {
    const search = searchBox(page);

    await search.fill('Yirg');
    await expect(productNames(page)).toHaveText(['Ethiopia Yirgacheffe']);

    await search.fill('SENCHA');
    await expect(productNames(page)).toHaveText(['Sencha Green Tea']);

    await search.fill('kettle');
    await expect(productNames(page)).toHaveText(['Pour-Over Kettle']);

    // A partial word matches several products (featured order is kept)
    await search.fill('er');
    await expect(productNames(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);

    // Clearing the search shows everything again
    await search.fill('');
    await expect(productNames(page)).toHaveText(FEATURED_NAMES);
    await expect(noProductsFound(page)).toBeHidden();
  });

  test('shows "No products found" when nothing matches', async ({ page }) => {
    await searchBox(page).fill('zzz');
    await expect(productNames(page)).toHaveCount(0);
    await expect(noProductsFound(page)).toBeVisible();
  });
});

test.describe('Catalog category filter', () => {
  test('shows only the products of the chosen category', async ({ page }) => {
    const category = categorySelect(page);
    await expect(category).toHaveValue('All');

    await category.selectOption({ label: 'Coffee' });
    await expect(productNames(page)).toHaveText(['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']);

    await category.selectOption({ label: 'Tea' });
    await expect(productNames(page)).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await category.selectOption({ label: 'Gear' });
    await expect(productNames(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);

    await category.selectOption({ label: 'All' });
    await expect(productNames(page)).toHaveText(FEATURED_NAMES);
  });
});

test.describe('Catalog sorting', () => {
  test('sorts by price low to high and high to low', async ({ page }) => {
    const sort = sortSelect(page);
    await expect(sort).toHaveValue('featured');

    await sort.selectOption({ label: 'Price: low to high' });
    await expect(productNames(page)).toHaveText(PRICE_ASC_NAMES);
    await expect(cardPrices(page)).toHaveText(PRICE_ASC_NAMES.map(priceOf));

    await sort.selectOption({ label: 'Price: high to low' });
    await expect(productNames(page)).toHaveText([...PRICE_ASC_NAMES].reverse());
    await expect(cardPrices(page)).toHaveText([...PRICE_ASC_NAMES].reverse().map(priceOf));

    await sort.selectOption({ label: 'Featured' });
    await expect(productNames(page)).toHaveText(FEATURED_NAMES);
  });
});

test.describe('Catalog filters combined', () => {
  test('search, category and sort work together', async ({ page }) => {
    const search = searchBox(page);
    const category = categorySelect(page);
    const sort = sortSelect(page);

    // "ch" + Tea: Sencha Green Tea ($12.00) and Chamomile ($8.00) match
    await search.fill('ch');
    await category.selectOption({ label: 'Tea' });
    await expect(productNames(page)).toHaveText(['Sencha Green Tea', 'Chamomile']);

    await sort.selectOption({ label: 'Price: low to high' });
    await expect(productNames(page)).toHaveText(['Chamomile', 'Sencha Green Tea']);

    await sort.selectOption({ label: 'Price: high to low' });
    await expect(productNames(page)).toHaveText(['Sencha Green Tea', 'Chamomile']);

    // No gear product matches "ch": category and search are both applied
    await category.selectOption({ label: 'Gear' });
    await expect(productNames(page)).toHaveCount(0);
    await expect(noProductsFound(page)).toBeVisible();

    // Removing the search shows the gear products (still high to low)
    await search.fill('');
    await expect(productNames(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);

    // "ch" + All, price low to high: Chamomile ($8), Sencha ($12), Ethiopia Yirgacheffe ($18)
    await category.selectOption({ label: 'All' });
    await sort.selectOption({ label: 'Price: low to high' });
    await search.fill('ch');
    await expect(productNames(page)).toHaveText(['Chamomile', 'Sencha Green Tea', 'Ethiopia Yirgacheffe']);

    // "e" + Coffee (all three coffees match), price high to low
    await search.fill('e');
    await category.selectOption({ label: 'Coffee' });
    await sort.selectOption({ label: 'Price: high to low' });
    await expect(productNames(page)).toHaveText(['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);
  });
});
