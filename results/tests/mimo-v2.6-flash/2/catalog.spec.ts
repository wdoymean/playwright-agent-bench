import { expect, test } from '@playwright/test';
import {
  PRODUCTS,
  addToCartButton,
  cardText,
  catalog,
  categorySelect,
  openShop,
  productCard,
  searchBox,
  sortSelect,
  visibleProductNames,
} from './helpers';

test.describe('Catalog', () => {
  test('lists all products in featured order with name, category and price, and no stock counts', async ({
    page,
  }) => {
    await openShop(page);

    // Default ("Featured") order.
    expect(await visibleProductNames(page)).toEqual(PRODUCTS.map((p) => p.name));

    for (const product of PRODUCTS) {
      // Each card shows exactly the name, category, price, the "Add to cart"
      // button and (only if out of stock) the "Out of stock" note — stock
      // counts are never shown.
      const expected = [product.name, product.category, product.price];
      if (product.stock === 0) {
        expected.push('Out of stock');
      }
      expected.push('Add to cart');
      expect(await cardText(page, product.name)).toEqual(expected);

      const button = addToCartButton(page, product.name);
      if (product.stock === 0) {
        await expect(button).toBeDisabled();
      } else {
        await expect(button).toBeEnabled();
      }
    }
  });

  test('out-of-stock product is labelled and its Add to cart button is disabled', async ({ page }) => {
    await openShop(page);

    const earlGrey = productCard(page, 'Earl Grey');
    await expect(earlGrey).toContainText('Out of stock');
    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();

    // In-stock products are not labelled out of stock.
    for (const product of PRODUCTS.filter((p) => p.stock > 0)) {
      await expect(productCard(page, product.name)).not.toContainText('Out of stock');
    }
  });

  test('search filters products by case-insensitive substring of the name', async ({ page }) => {
    await openShop(page);

    await searchBox(page).fill('sUpReMo');
    expect(await visibleProductNames(page)).toEqual(['Colombia Supremo']);

    await searchBox(page).fill('earl');
    expect(await visibleProductNames(page)).toEqual(['Earl Grey']);

    await searchBox(page).fill('GREEN');
    expect(await visibleProductNames(page)).toEqual(['Sencha Green Tea']);

    // "o" appears in Ethiopia Yirgacheffe, Colombia Supremo,
    // House Espresso Blend, Chamomile and Pour-Over Kettle.
    await searchBox(page).fill('o');
    expect(await visibleProductNames(page)).toEqual([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
      'Chamomile',
      'Pour-Over Kettle',
    ]);
  });

  test('search with no match shows "No products found"', async ({ page }) => {
    await openShop(page);

    await searchBox(page).fill('zzz');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(catalog(page).getByRole('listitem')).toHaveCount(0);
  });

  test('category select shows only the products of that category', async ({ page }) => {
    await openShop(page);

    await categorySelect(page).selectOption({ label: 'Coffee' });
    expect(await visibleProductNames(page)).toEqual([
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'House Espresso Blend',
    ]);

    await categorySelect(page).selectOption({ label: 'Tea' });
    expect(await visibleProductNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await categorySelect(page).selectOption({ label: 'Gear' });
    expect(await visibleProductNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

    await categorySelect(page).selectOption({ label: 'All' });
    expect(await visibleProductNames(page)).toEqual(PRODUCTS.map((p) => p.name));
  });

  test('sort by price low to high and high to low', async ({ page }) => {
    await openShop(page);

    await sortSelect(page).selectOption({ label: 'Price: low to high' });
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

    await sortSelect(page).selectOption({ label: 'Price: high to low' });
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

    // Back to Featured restores the default order.
    await sortSelect(page).selectOption({ label: 'Featured' });
    expect(await visibleProductNames(page)).toEqual(PRODUCTS.map((p) => p.name));
  });

  test('search, category and sort work together', async ({ page }) => {
    await openShop(page);

    await searchBox(page).fill('o');
    await categorySelect(page).selectOption({ label: 'Coffee' });
    // Coffee products containing "o": Ethiopia ($18.00), Colombia ($15.00),
    // House Espresso ($25.00).
    await sortSelect(page).selectOption({ label: 'Price: high to low' });
    expect(await visibleProductNames(page)).toEqual([
      'House Espresso Blend',
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
    ]);

    await sortSelect(page).selectOption({ label: 'Price: low to high' });
    expect(await visibleProductNames(page)).toEqual([
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'House Espresso Blend',
    ]);

    // Narrow further: only the kettle matches "o" within Gear.
    await categorySelect(page).selectOption({ label: 'Gear' });
    expect(await visibleProductNames(page)).toEqual(['Pour-Over Kettle']);

    // A search term matching nothing in the selected category shows the message.
    await searchBox(page).fill('zzz');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(catalog(page).getByRole('listitem')).toHaveCount(0);
  });
});
