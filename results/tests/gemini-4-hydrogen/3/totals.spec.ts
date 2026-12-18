import { test, expect, Locator } from '@playwright/test';

async function getSummaryValue(cart: Locator, label: string) {
  return cart.locator('dt', { hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]');
}

test.describe('Totals & Promo codes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('spec example 1: 1 x Colombia Supremo without promo has $5.00 shipping and no discount', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    await products.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(await getSummaryValue(cart, 'Subtotal')).toHaveText('$15.00');
    await expect(cart.getByRole('term').filter({ hasText: 'Discount' })).toHaveCount(0);
    await expect(await getSummaryValue(cart, 'Shipping')).toHaveText('$5.00');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$20.00');
  });

  test('spec example 2: free shipping when subtotal is $50.00 or more, $5.00 below $50.00', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    // Below $50: 2 x Ethiopia Yirgacheffe ($36) + 1 x Sencha Green Tea ($12) = $48.00
    const ethAdd = products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await ethAdd.click();
    await ethAdd.click();
    await products.getByRole('listitem', { name: 'Sencha Green Tea' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(await getSummaryValue(cart, 'Subtotal')).toHaveText('$48.00');
    await expect(await getSummaryValue(cart, 'Shipping')).toHaveText('$5.00');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$53.00');

    // Clear and test exact $50.00: 2 x House Espresso Blend
    await cart.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }).click();
    await cart.getByRole('button', { name: 'Remove Sencha Green Tea' }).click();

    const espressoAdd = products.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' });
    await espressoAdd.click();
    await espressoAdd.click();

    await expect(await getSummaryValue(cart, 'Subtotal')).toHaveText('$50.00');
    await expect(cart.getByRole('term').filter({ hasText: 'Discount' })).toHaveCount(0);
    await expect(await getSummaryValue(cart, 'Shipping')).toHaveText('Free');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$50.00');
  });

  test('spec example 3: 3 x Ethiopia Yirgacheffe with SAVE10 pays shipping because subtotal after discount is below $50.00', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    const ethAdd = products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await ethAdd.click();
    await ethAdd.click();
    await ethAdd.click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(await getSummaryValue(cart, 'Subtotal')).toHaveText('$54.00');
    await expect(await getSummaryValue(cart, 'Discount')).toHaveText('-$5.40');
    await expect(await getSummaryValue(cart, 'Shipping')).toHaveText('$5.00');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$53.60');
  });

  test('free shipping applies when subtotal after discount is $50.00 or more', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    // 2 x House Espresso Blend ($50) + 1 x Chamomile ($8) = $58.00 -> 10% off = -$5.80 -> $52.20 >= $50 -> Free shipping
    const espressoAdd = products.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' });
    await espressoAdd.click();
    await espressoAdd.click();
    await products.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(await getSummaryValue(cart, 'Subtotal')).toHaveText('$58.00');
    await expect(await getSummaryValue(cart, 'Discount')).toHaveText('-$5.80');
    await expect(await getSummaryValue(cart, 'Shipping')).toHaveText('Free');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$52.20');
  });

  test('promo code is case-insensitive and works at exact $30.00 subtotal boundary', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    const colombiaAdd = products.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await colombiaAdd.click();
    await colombiaAdd.click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('save10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(await getSummaryValue(cart, 'Subtotal')).toHaveText('$30.00');
    await expect(await getSummaryValue(cart, 'Discount')).toHaveText('-$3.00');
    await expect(await getSummaryValue(cart, 'Shipping')).toHaveText('$5.00');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$32.00');
  });

  test('SAVE10 requires a subtotal of $30.00 or more and invalid promo shows error', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    // $25.00 < $30.00
    await products.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' }).click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(cart.getByRole('term').filter({ hasText: 'Discount' })).toHaveCount(0);
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$30.00');

    // Invalid promo code
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('BOGUS');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('Invalid promo code');
    await expect(cart.getByRole('term').filter({ hasText: 'Discount' })).toHaveCount(0);
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$30.00');
  });

  test('discount is no longer given if subtotal later drops below $30.00', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    const ethAdd = products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await ethAdd.click();
    await ethAdd.click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(await getSummaryValue(cart, 'Discount')).toHaveText('-$3.60');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$37.40');

    // Drop subtotal from $36.00 to $18.00
    await cart.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' }).click();

    await expect(await getSummaryValue(cart, 'Subtotal')).toHaveText('$18.00');
    await expect(cart.getByRole('term').filter({ hasText: 'Discount' })).toHaveCount(0);
    await expect(await getSummaryValue(cart, 'Shipping')).toHaveText('$5.00');
    await expect(await getSummaryValue(cart, 'Total')).toHaveText('$23.00');
  });
});
