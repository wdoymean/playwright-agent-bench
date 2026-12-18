import { test, expect } from '@playwright/test';
import {
  P,
  FEATURED_ORDER,
  productCard,
  visibleProductNames,
  visibleProductPrices,
} from './helpers';

test.describe('Catalog', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('shows all eight products in Featured order by default', async ({ page }) => {
    expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
    await expect(page.getByRole('combobox', { name: 'Sort by' })).toHaveValue(/featured/i);
  });

  test('each card shows category, price and Add to cart', async ({ page }) => {
    const expected: Array<[string, string, string]> = [
      [P.ethiopia, 'Coffee', '$18.00'],
      [P.colombia, 'Coffee', '$15.00'],
      [P.house, 'Coffee', '$25.00'],
      [P.sencha, 'Tea', '$12.00'],
      [P.earl, 'Tea', '$9.50'],
      [P.chamomile, 'Tea', '$8.00'],
      [P.kettle, 'Gear', '$45.00'],
      [P.dripper, 'Gear', '$22.00'],
    ];
    for (const [name, category, price] of expected) {
      const card = productCard(page, name);
      await expect(card.getByText(category, { exact: true })).toBeVisible();
      await expect(card.getByText(price, { exact: true })).toBeVisible();
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('does not show stock counts', async ({ page }) => {
    await expect(page.getByRole('list', { name: 'Products' }).getByText(/in stock/i)).toHaveCount(0);
    await expect(productCard(page, P.house).getByText(/\d+\s*(left|units|available)/i)).toHaveCount(0);
  });

  test.describe('Search', () => {
    test('filters by name, case-insensitive substring', async ({ page }) => {
      await page.getByRole('searchbox', { name: 'Search' }).fill('ESPRESSO');
      expect(await visibleProductNames(page)).toEqual([P.house]);
    });

    test('substring match finds a product by a word in its name', async ({ page }) => {
      await page.getByRole('searchbox', { name: 'Search' }).fill('tea');
      expect(await visibleProductNames(page)).toEqual([P.sencha]);
    });

    test('matches part of a word in the middle of the name', async ({ page }) => {
      await page.getByRole('searchbox', { name: 'Search' }).fill('press');
      expect(await visibleProductNames(page)).toEqual([P.house]);
    });

    test('shows "No products found" when nothing matches', async ({ page }) => {
      await page.getByRole('searchbox', { name: 'Search' }).fill('zzz-nothing');
      await expect(page.getByText('No products found')).toBeVisible();
      expect(await visibleProductNames(page)).toEqual([]);
    });

    test('clearing the search restores all products', async ({ page }) => {
      const search = page.getByRole('searchbox', { name: 'Search' });
      await search.fill('zzz-nothing');
      await search.fill('');
      expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
    });
  });

  test.describe('Category', () => {
    test('Coffee shows only coffee products', async ({ page }) => {
      await page.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
      expect(await visibleProductNames(page)).toEqual([P.ethiopia, P.colombia, P.house]);
    });

    test('Tea shows only tea products', async ({ page }) => {
      await page.getByRole('combobox', { name: 'Category' }).selectOption('Tea');
      expect(await visibleProductNames(page)).toEqual([P.sencha, P.earl, P.chamomile]);
    });

    test('Gear shows only gear products', async ({ page }) => {
      await page.getByRole('combobox', { name: 'Category' }).selectOption('Gear');
      expect(await visibleProductNames(page)).toEqual([P.kettle, P.dripper]);
    });

    test('All shows every product again', async ({ page }) => {
      const category = page.getByRole('combobox', { name: 'Category' });
      await category.selectOption('Gear');
      await category.selectOption('All');
      expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
    });
  });

  test.describe('Sort by', () => {
    test('Price: low to high', async ({ page }) => {
      await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Price: low to high' });
      expect(await visibleProductPrices(page)).toEqual([8, 9.5, 12, 15, 18, 22, 25, 45]);
      expect(await visibleProductNames(page)).toEqual([
        P.chamomile,
        P.earl,
        P.sencha,
        P.colombia,
        P.ethiopia,
        P.dripper,
        P.house,
        P.kettle,
      ]);
    });

    test('Price: high to low', async ({ page }) => {
      await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Price: high to low' });
      expect(await visibleProductPrices(page)).toEqual([45, 25, 22, 18, 15, 12, 9.5, 8]);
      expect(await visibleProductNames(page)).toEqual([
        P.kettle,
        P.house,
        P.dripper,
        P.ethiopia,
        P.colombia,
        P.sencha,
        P.earl,
        P.chamomile,
      ]);
    });

    test('Featured restores the catalogue order', async ({ page }) => {
      const sort = page.getByRole('combobox', { name: 'Sort by' });
      await sort.selectOption({ label: 'Price: high to low' });
      await sort.selectOption({ label: 'Featured' });
      expect(await visibleProductNames(page)).toEqual(FEATURED_ORDER);
    });
  });

  test.describe('Combined filters', () => {
    test('search, category and sort work together', async ({ page }) => {
      await page.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
      await page.getByRole('searchbox', { name: 'Search' }).fill('e');
      await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Price: low to high' });
      expect(await visibleProductNames(page)).toEqual([P.colombia, P.ethiopia, P.house]);
    });

    test('category and search can narrow to nothing', async ({ page }) => {
      await page.getByRole('combobox', { name: 'Category' }).selectOption('Gear');
      await page.getByRole('searchbox', { name: 'Search' }).fill('espresso');
      await expect(page.getByText('No products found')).toBeVisible();
    });
  });

  test.describe('Out of stock', () => {
    test('Earl Grey shows "Out of stock" and a disabled Add to cart', async ({ page }) => {
      const card = productCard(page, P.earl);
      await expect(card.getByText('Out of stock', { exact: true })).toBeVisible();
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    });

    test('products in stock do not show "Out of stock"', async ({ page }) => {
      await expect(page.getByText('Out of stock', { exact: true })).toHaveCount(1);
      await expect(productCard(page, P.chamomile).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    });
  });
});
