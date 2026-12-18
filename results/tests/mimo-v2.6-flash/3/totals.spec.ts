import { expect, test } from '@playwright/test';
import {
  addUnits,
  applyPromo,
  cartLine,
  discount,
  openShop,
  promoMessage,
  setSort,
  shipping,
  subtotal,
  total,
} from './helpers';

test.describe('Totals', () => {
  test('1 x Colombia Supremo: subtotal $15.00, no discount, shipping $5.00, total $20.00', async ({
    page,
  }) => {
    await openShop(page);
    await addUnits(page, 'Colombia Supremo', 1);

    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('2 x House Espresso Blend: shipping is free from $50.00', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'House Espresso Blend', 2);

    await expect(subtotal(page)).toHaveText('$50.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('3 x Ethiopia Yirgacheffe with SAVE10: 10% discount, shipping, total', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$54.00');
    // Discount is a negative amount.
    await expect(discount(page)).toBeVisible();
    await expect(discount(page)).toHaveText('-$5.40');
    // $54.00 - $5.40 = $48.60 is below $50.00, so shipping is still charged.
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('promo codes are case-insensitive', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Sencha Green Tea', 3); // $36.00
    await applyPromo(page, 'save10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.60');
    await expect(total(page)).toHaveText('$37.40'); // 36.00 - 3.60 + 5.00
  });

  test('SAVE10 below a $30.00 subtotal is rejected and gives no discount', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Ethiopia Yirgacheffe', 1); // $18.00
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$18.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$23.00');
  });

  test('SAVE10 applies at exactly a $30.00 subtotal', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Colombia Supremo', 2); // exactly $30.00
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$32.00'); // 30.00 - 3.00 + 5.00
  });

  test('an unknown promo code is invalid and changes nothing', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'BOGUS');

    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$35.00');
  });

  test('the discount is dropped when the subtotal falls below $30.00', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(total(page)).toHaveText('$32.00');

    await cartLine(page, 'Colombia Supremo').getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();

    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('free shipping is decided by the subtotal after the discount', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'House Espresso Blend', 3); // $75.00
    await applyPromo(page, 'SAVE10');

    await expect(subtotal(page)).toHaveText('$75.00');
    await expect(discount(page)).toHaveText('-$7.50');
    // $75.00 - $7.50 = $67.50 >= $50.00, so shipping is free.
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$67.50');
  });

  test('totals follow the visible sort order without breaking', async ({ page }) => {
    await openShop(page);
    await setSort(page, 'Price: low to high');
    await addUnits(page, 'Ceramic Dripper', 1); // $22.00

    await expect(subtotal(page)).toHaveText('$22.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$27.00');
  });
});
