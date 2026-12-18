import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartBadge,
  decreaseButton,
  discount,
  openShop,
  promoMessage,
  shipping,
  subtotal,
  total,
} from './helpers';

test.describe('Totals', () => {
  test.beforeEach(async ({ page }) => {
    await openShop(page);
  });

  test('the cart labels the subtotal, the discount, the shipping and the total', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');

    await expect(page.getByText('Subtotal', { exact: true })).toBeVisible();
    await expect(page.getByText('Shipping', { exact: true })).toBeVisible();
    await expect(page.getByText('Total', { exact: true })).toBeVisible();
    // The discount is only shown when there is one.
    await expect(page.getByText('Discount', { exact: true })).toBeHidden();

    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'SAVE10');
    await expect(page.getByText('Discount', { exact: true })).toBeVisible();
  });

  test('subtotal, shipping and total are shown for a simple cart', async ({ page }) => {
    // Example from the specification: 1 x Colombia Supremo, no promo code.
    await addToCart(page, 'Colombia Supremo');

    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(page.getByText('Discount', { exact: true })).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('shipping is free from a subtotal of $50.00', async ({ page }) => {
    // Example from the specification: 2 x House Espresso Blend, no promo code.
    await addToCart(page, 'House Espresso Blend');
    await addToCart(page, 'House Espresso Blend');

    await expect(subtotal(page)).toHaveText('$50.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('the SAVE10 promo code gives 10% off', async ({ page }) => {
    // Example from the specification: 3 x Ethiopia Yirgacheffe with SAVE10.
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(discount(page)).toBeVisible();
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(page.getByText('Discount', { exact: true })).toBeVisible();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('the promo code is case insensitive', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'save10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(total(page)).toHaveText('$32.00');
  });

  test('the promo code requires a subtotal of $30.00 or more', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
    await expect(page.getByText('Discount', { exact: true })).toBeHidden();
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('the promo code applies to a subtotal of exactly $30.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$32.00');
  });

  test('an unknown promo code is rejected', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'NOPE');

    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(total(page)).toHaveText('$35.00');
  });

  test('the discount is dropped when the subtotal falls below $30.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');

    await decreaseButton(page, 'Colombia Supremo').click();

    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(page.getByText('Discount', { exact: true })).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('shipping is based on the subtotal after the discount', async ({ page }) => {
    // $50.00 subtotal, $5.00 discount -> $45.00, which is below the free shipping limit.
    await addToCart(page, 'House Espresso Blend');
    await addToCart(page, 'House Espresso Blend');
    await applyPromo(page, 'SAVE10');

    await expect(subtotal(page)).toHaveText('$50.00');
    await expect(discount(page)).toHaveText('-$5.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('the total is the subtotal minus the discount plus shipping', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await addToCart(page, 'Ceramic Dripper');
    await applyPromo(page, 'SAVE10');

    // 8.00 + 22.00 = 30.00 subtotal, 10% = 3.00 discount, 5.00 shipping
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$32.00');
  });

  test('money is displayed with a dollar sign and two decimals', async ({ page }) => {
    await addToCart(page, 'Pour-Over Kettle');

    await expect(subtotal(page)).toHaveText(/^\$\d+\.\d{2}$/);
    await expect(shipping(page)).toHaveText(/^\$\d+\.\d{2}$/);
    await expect(total(page)).toHaveText(/^\$\d+\.\d{2}$/);
    await expect(cartBadge(page)).toHaveText(/^Cart \(\d+\)$/);
  });
});
