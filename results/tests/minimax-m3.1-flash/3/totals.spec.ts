import { test, expect } from '@playwright/test';
import {
  gotoShop,
  addToCart,
  applyPromo,
  promoMessage,
  subtotal,
  discount,
  shipping,
  total,
  decreaseButton,
} from './helpers';

test.describe('Totals', () => {
  test('adds up the line totals as subtotal', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Chamomile');

    await expect(subtotal(page)).toHaveText('$23.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$28.00');
  });

  test('shows no discount when no promo code was used', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');

    await expect(discount(page)).toBeHidden();
    await expect(page.getByRole('term', { name: 'Discount' })).toBeHidden();
  });

  test('charges $5.00 shipping below the free shipping threshold', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Pour-Over Kettle');

    await expect(subtotal(page)).toHaveText('$45.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('shipping is free from a subtotal of $50.00', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'House Espresso Blend', 2);

    await expect(subtotal(page)).toHaveText('$50.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('gives 10% off the subtotal for the promo code SAVE10', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('accepts the promo code in lower case', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'save10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('accepts the promo code at a subtotal of exactly $30.00', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(total(page)).toHaveText('$32.00');
  });

  test('refuses the promo code below a subtotal of $30.00', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('rejects an unknown promo code', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'NOPE');

    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$54.00');
  });

  test('an unknown promo code removes a previously applied discount', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');

    await applyPromo(page, 'NOPE');

    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$35.00');
  });

  test('drops the discount when the subtotal falls below $30.00', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');

    await decreaseButton(page, 'Colombia Supremo').click();

    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('free shipping is based on the subtotal after the discount', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'House Espresso Blend', 2);
    await applyPromo(page, 'SAVE10');

    await expect(subtotal(page)).toHaveText('$50.00');
    await expect(discount(page)).toHaveText('-$5.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('the total is subtotal minus discount plus shipping', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');

    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('shows money with two decimals', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Chamomile', 3);

    await expect(subtotal(page)).toHaveText(/^\$\d+\.\d{2}$/);
    await expect(shipping(page)).toHaveText(/^\$\d+\.\d{2}$/);
    await expect(total(page)).toHaveText(/^\$\d+\.\d{2}$/);
  });

  test('does not keep the promo code after a page reload', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');

    await page.reload();

    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(total(page)).toHaveText('$35.00');
  });
});
