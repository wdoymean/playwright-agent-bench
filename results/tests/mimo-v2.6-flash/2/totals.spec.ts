import { expect, test } from '@playwright/test';
import {
  addUnits,
  applyPromo,
  decreaseButton,
  discountRow,
  openShop,
  promoStatus,
  totals,
} from './helpers';

test.describe('Cart totals', () => {
  test('1 × Colombia Supremo, no promo: subtotal $15.00 + $5.00 shipping = $20.00', async ({
    page,
  }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);

    expect(await totals(page)).toEqual([
      'Subtotal',
      '$15.00',
      'Shipping',
      '$5.00',
      'Total',
      '$20.00',
    ]);
    // Discount row only appears when there is a discount.
    await expect(discountRow(page)).toBeHidden();
  });

  test('2 × House Espresso Blend: shipping free at a $50.00 subtotal', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'House Espresso Blend', 2); // 2 × $25.00 = $50.00

    expect(await totals(page)).toEqual([
      'Subtotal',
      '$50.00',
      'Shipping',
      'Free',
      'Total',
      '$50.00',
    ]);
    await expect(discountRow(page)).toBeHidden();
  });

  test('3 × Ethiopia Yirgacheffe with SAVE10: -$5.40 discount, $5.00 shipping, $53.60 total', async ({
    page,
  }) => {
    await openShop(page);

    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // 3 × $18.00 = $54.00
    await applyPromo(page, 'SAVE10');

    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$54.00',
      'Discount',
      '-$5.40',
      'Shipping',
      '$5.00',
      'Total',
      '$53.60',
    ]);
  });

  test('promo code is case-insensitive and applies at exactly $30.00 subtotal', async ({
    page,
  }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 2); // exactly $30.00
    await applyPromo(page, 'save10');

    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$30.00',
      'Discount',
      '-$3.00',
      'Shipping',
      '$5.00',
      'Total',
      '$32.00',
    ]);
  });

  test('SAVE10 is rejected below a $30.00 subtotal', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1); // $15.00
    await applyPromo(page, 'SAVE10');

    await expect(promoStatus(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discountRow(page)).toBeHidden();
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$15.00',
      'Shipping',
      '$5.00',
      'Total',
      '$20.00',
    ]);
  });

  test('any other promo code is invalid', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 2); // $30.00, above the threshold
    await applyPromo(page, 'SAVE20');

    await expect(promoStatus(page)).toHaveText('Invalid promo code');
    await expect(discountRow(page)).toBeHidden();
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$30.00',
      'Shipping',
      '$5.00',
      'Total',
      '$35.00',
    ]);
  });

  test('discount is dropped again when the subtotal falls below $30.00', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discountRow(page)).toBeVisible();

    // Drop to 1 × $18.00 = $18.00 < $30.00: no discount any more.
    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();

    await expect(discountRow(page)).toBeHidden();
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$18.00',
      'Shipping',
      '$5.00',
      'Total',
      '$23.00',
    ]);
  });

  test('shipping is free when the subtotal after the discount is $50.00 or more', async ({
    page,
  }) => {
    await openShop(page);

    await addUnits(page, 'House Espresso Blend', 3); // $75.00
    await applyPromo(page, 'SAVE10');

    // $75.00 − $7.50 = $67.50 ≥ $50.00 → free shipping.
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$75.00',
      'Discount',
      '-$7.50',
      'Shipping',
      'Free',
      'Total',
      '$67.50',
    ]);
  });
});
