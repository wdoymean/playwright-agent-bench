import { test, expect } from '@playwright/test';
import {
  CATALOG,
  FEATURED_ORDER,
  PRICE_ASC_ORDER,
  PRICE_DESC_ORDER,
  STOCK,
  addToCartButton,
  openShop,
  productCard,
  productList,
  visibleProductNames,
} from './helpers';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await openShop(page);
  });

  test('lists every product with name, category, price and an add to cart button', async ({ page }) => {
    await expect(productList(page).getByRole('listitem')).toHaveCount(CATALOG.length);

    for (const product of CATALOG) {
      const card = productCard(page, product.name);
      await expect(card.getByRole('heading', { name: product.name })).toBeVisible();
      await expect(card.getByText(product.category, { exact: true })).toBeVisible();
      await expect(card.getByText(product.price, { exact: true })).toBeVisible();
      await expect(addToCartButton(page, product.name)).toBeVisible();
      if (product.name !== 'Earl Grey') {
        await expect(addToCartButton(page, product.name)).toBeEnabled();
      }
    }
  });

  test('products are listed in featured order by default', async ({ page }) => {
    expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
  });

  test('stock counts are not shown on the product cards', async ({ page }) => {
    for (const product of CATALOG) {
      const text = await productCard(page, product.name).innerText();
      const stock = STOCK[product.name];
      expect(new RegExp(`\\b${stock}\\b`).test(text), `${product.name} shows its stock count`).toBe(false);
    }
  });

  test('a product without stock shows out of stock and cannot be added to the cart', async ({ page }) => {
    const card = productCard(page, 'Earl Grey');
    await expect(card.getByText('Out of stock')).toBeVisible();
    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();

    // No other product is out of stock.
    await expect(productList(page).getByText('Out of stock')).toHaveCount(1);
  });

  test('search filters products by name, ignoring case', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });

    await search.fill('colombia');
    expect(await visibleProductNames(page)).toEqual(['Colombia Supremo']);

    await search.fill('COLOMBIA');
    expect(await visibleProductNames(page)).toEqual(['Colombia Supremo']);

    await search.fill('yirgacheffe');
    expect(await visibleProductNames(page)).toEqual(['Ethiopia Yirgacheffe']);

    // Substring match in the middle of the name.
    await search.fill('Espresso');
    expect(await visibleProductNames(page)).toEqual(['House Espresso Blend']);

    // Only the name is searched, not the category.
    await search.fill('Coffee');
    expect(await visibleProductNames(page)).toEqual([]);
  });

  test('search shows "No products found" when nothing matches', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search' }).fill('no-such-product');

    await expect(page.getByText('No products found')).toBeVisible();
    await expect(productList(page).getByRole('listitem')).toHaveCount(0);

    // Clearing the search brings the products back.
    await page.getByRole('searchbox', { name: 'Search' }).fill('');
    await expect(page.getByText('No products found')).toBeHidden();
    await expect(productList(page).getByRole('listitem')).toHaveCount(CATALOG.length);
  });

  test('category filter shows only the products of that category', async ({ page }) => {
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

  test('sort by price low to high and high to low', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by' });

    await sort.selectOption({ label: 'Price: low to high' });
    expect(await visibleProductNames(page)).toEqual(PRICE_ASC_ORDER);

    await sort.selectOption({ label: 'Price: high to low' });
    expect(await visibleProductNames(page)).toEqual(PRICE_DESC_ORDER);

    await sort.selectOption({ label: 'Featured' });
    expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
  });

  test('search and category filter are combined', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    const category = page.getByRole('combobox', { name: 'Category' });

    await search.fill('a');
    await category.selectOption('Gear');
    expect(await visibleProductNames(page)).toEqual(['Ceramic Dripper']);

    // A search that matches a product of another category yields nothing.
    await search.fill('sencha');
    await category.selectOption('Coffee');
    await expect(page.getByText('No products found')).toBeVisible();
    expect(await visibleProductNames(page)).toEqual([]);
  });

  test('category filter and sort are combined', async ({ page }) => {
    const category = page.getByRole('combobox', { name: 'Category' });
    const sort = page.getByRole('combobox', { name: 'Sort by' });

    await category.selectOption('Gear');
    await sort.selectOption({ label: 'Price: low to high' });
    expect(await visibleProductNames(page)).toEqual(['Ceramic Dripper', 'Pour-Over Kettle']);

    await sort.selectOption({ label: 'Price: high to low' });
    expect(await visibleProductNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);
  });

  test('search and sort are combined', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    const sort = page.getByRole('combobox', { name: 'Sort by' });

    await search.fill('tea');
    await sort.selectOption({ label: 'Price: low to high' });
    expect(await visibleProductNames(page)).toEqual(['Sencha Green Tea']);

    await search.fill('blend');
    await sort.selectOption({ label: 'Price: high to low' });
    expect(await visibleProductNames(page)).toEqual(['House Espresso Blend']);
  });
});
