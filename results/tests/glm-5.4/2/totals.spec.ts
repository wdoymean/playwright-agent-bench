import { test, expect } from '@playwright/test';
import {
  addProducts,
  applyPromo,
  cartCount,
  decreaseButton,
  discount,
  openShop,
  promoMessage,
  shipping,
  subtotal,
  total,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test.describe('Cart totals', () => {
  test('empty cart shows a zero subtotal and total', async ({ page }) => {
    await expect(subtotal(page)).toHaveText('$0.00');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$0.00');
  });

  test('subtotal, $5.00 shipping and total (SPEC example: 1 x Colombia Supremo)', async ({ page }) => {
    await addProducts(page, 'Colombia Supremo');
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('subtotal is the sum of the line totals', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 2); // $36.00
    await addProducts(page, 'Colombia Supremo'); // $15.00
    await addProducts(page, 'Chamomile'); // $8.00
    await expect(subtotal(page)).toHaveText('$59.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$59.00');
  });

  test('shipping is free when the subtotal is $50.00 or more (SPEC example: 2 x House Espresso Blend)', async ({ page }) => {
    await addProducts(page, 'House Espresso Blend', 2);
    await expect(subtotal(page)).toHaveText('$50.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('shipping is $5.00 when the subtotal is below $50.00', async ({ page }) => {
    await addProducts(page, 'Colombia Supremo', 3); // $45.00
    await expect(subtotal(page)).toHaveText('$45.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$50.00');

    // One unit more crosses the threshold
    await addProducts(page, 'Colombia Supremo'); // $60.00
    await expect(subtotal(page)).toHaveText('$60.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$60.00');
  });
});

test.describe('Promo code SAVE10', () => {
  test('gives 10% off and is case-insensitive (SPEC example: 3 x Ethiopia Yirgacheffe)', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 3);
    await expect(subtotal(page)).toHaveText('$54.00');

    await applyPromo(page, 'save10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toBeVisible();
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('works with the upper-case code as well', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 2); // $36.00
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.60');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$37.40');
  });

  test('is not applied below a $30.00 subtotal', async ({ page }) => {
    await addProducts(page, 'Colombia Supremo'); // $15.00
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('is not applied at $27.00, the closest subtotal below the threshold', async ({ page }) => {
    await addProducts(page, 'Colombia Supremo'); // $15.00
    await addProducts(page, 'Sencha Green Tea'); // $12.00
    await expect(subtotal(page)).toHaveText('$27.00');
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$32.00');

    // Once the subtotal is high enough, applying the code works: $35.00 - $3.50 + $5.00
    await addProducts(page, 'Chamomile'); // $35.00
    await expect(subtotal(page)).toHaveText('$35.00');
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.50');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$36.50');
  });

  test('is applied exactly at a $30.00 subtotal', async ({ page }) => {
    await addProducts(page, 'Colombia Supremo', 2); // $30.00
    await expect(subtotal(page)).toHaveText('$30.00');
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$32.00');
  });

  test('any other code is invalid', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 2); // $36.00
    await applyPromo(page, 'SAVE20');
    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$41.00');

    await applyPromo(page, 'welcome');
    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$41.00');
  });

  test('discount is no longer given once the subtotal drops below $30.00', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(total(page)).toHaveText('$53.60');

    await decreaseButton(page, 'Ethiopia Yirgacheffe').click(); // $36.00
    await expect(subtotal(page)).toHaveText('$36.00');
    await expect(discount(page)).toBeVisible();
    await expect(discount(page)).toHaveText('-$3.60');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$37.40');

    await decreaseButton(page, 'Ethiopia Yirgacheffe').click(); // $18.00
    await expect(subtotal(page)).toHaveText('$18.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$23.00');
  });

  test('does not survive a page reload (the cart does)', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toBeVisible();
    await expect(total(page)).toHaveText('$53.60');

    await page.reload();

    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$54.00');
  });
});
