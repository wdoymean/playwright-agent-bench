import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  gotoShop,
  promoMessage,
  totalsRow,
  totalsValue,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await gotoShop(page);
});

test('a plain cart shows subtotal, shipping and total without a discount', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');

  await expect(totalsValue(page, 'Subtotal')).toHaveText('$15.00');
  await expect(totalsRow(page, 'Discount')).toBeHidden();
  await expect(totalsValue(page, 'Shipping')).toHaveText('$5.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$20.00');
});

test('shipping is free when the subtotal is $50.00 or more', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 2); // $50.00

  await expect(totalsValue(page, 'Subtotal')).toHaveText('$50.00');
  await expect(totalsRow(page, 'Discount')).toBeHidden();
  await expect(totalsValue(page, 'Shipping')).toHaveText('Free');
  await expect(totalsValue(page, 'Total')).toHaveText('$50.00');
});

test('shipping is charged below the $50.00 threshold', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2); // $30.00
  await addToCart(page, 'Ethiopia Yirgacheffe'); // $48.00

  await expect(totalsValue(page, 'Subtotal')).toHaveText('$48.00');
  await expect(totalsValue(page, 'Shipping')).toHaveText('$5.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$53.00');
});

test('SAVE10 on 3 x Ethiopia Yirgacheffe: 10% off, shipping charged, total as specified', async ({
  page,
}) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$54.00');
  await expect(totalsRow(page, 'Discount')).toBeVisible();
  await expect(totalsValue(page, 'Discount')).toHaveText('-$5.40');
  await expect(totalsValue(page, 'Shipping')).toHaveText('$5.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$53.60');
});

test('promo codes are case-insensitive', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'save10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expect(totalsValue(page, 'Discount')).toHaveText('-$5.40');
  await expect(totalsValue(page, 'Shipping')).toHaveText('$5.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$53.60');
});

test('shipping is free when the subtotal after the discount is still $50.00 or more', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo', 4); // $60.00
  await applyPromo(page, 'SAVE10');

  await expect(totalsValue(page, 'Subtotal')).toHaveText('$60.00');
  await expect(totalsValue(page, 'Discount')).toHaveText('-$6.00');
  await expect(totalsValue(page, 'Shipping')).toHaveText('Free');
  await expect(totalsValue(page, 'Total')).toHaveText('$54.00');
});

test('SAVE10 is allowed when the subtotal is exactly $30.00', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$30.00');
  await expect(totalsValue(page, 'Discount')).toHaveText('-$3.00');
  await expect(totalsValue(page, 'Shipping')).toHaveText('$5.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$32.00');
});

test('SAVE10 is refused below a $30.00 subtotal and gives no discount', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend'); // $25.00
  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
  await expect(totalsRow(page, 'Discount')).toBeHidden();
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$25.00');
  await expect(totalsValue(page, 'Shipping')).toHaveText('$5.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$30.00');
});

test('an unknown promo code is rejected', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE20');

  await expect(promoMessage(page)).toHaveText('Invalid promo code');
  await expect(totalsRow(page, 'Discount')).toBeHidden();
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$54.00');
  await expect(totalsValue(page, 'Shipping')).toHaveText('Free');
  await expect(totalsValue(page, 'Total')).toHaveText('$54.00');
});

test('the discount is no longer given when the subtotal drops below $30.00', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');
  await expect(totalsValue(page, 'Discount')).toHaveText('-$3.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$32.00');

  await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();

  await expect(totalsValue(page, 'Subtotal')).toHaveText('$15.00');
  await expect(totalsRow(page, 'Discount')).toBeHidden();
  await expect(totalsValue(page, 'Shipping')).toHaveText('$5.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$20.00');
});

test('the discount is given again once the subtotal is back at $30.00', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');
  await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
  await expect(totalsRow(page, 'Discount')).toBeHidden();

  await page.getByRole('button', { name: 'Increase quantity of Colombia Supremo' }).click();

  await expect(totalsValue(page, 'Subtotal')).toHaveText('$30.00');
  await expect(totalsValue(page, 'Discount')).toHaveText('-$3.00');
  await expect(totalsValue(page, 'Total')).toHaveText('$32.00');
});

test('every money value is formatted like $12.34', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');

  await expect(totalsRow(page, 'Discount')).toBeVisible();
  for (const label of ['Subtotal', 'Discount', 'Shipping', 'Total']) {
    const value = await totalsValue(page, label).textContent();
    expect(value?.trim()).toMatch(/^-?\$\d+\.\d{2}$/);
  }
});
