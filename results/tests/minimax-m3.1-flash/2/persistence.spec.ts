import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartCount,
  cartQuantity,
  discount,
  openShop,
  shipping,
  subtotal,
  total,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test('the cart contents survive a page reload', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Chamomile');

  await page.reload();

  await expect(cartCount(page)).toHaveText('Cart (3)');
  await expect(cartQuantity(page, 'Colombia Supremo')).toHaveText('2');
  await expect(cartQuantity(page, 'Chamomile')).toHaveText('1');
  await expect(subtotal(page)).toHaveText('$38.00');
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$43.00');
});

test('the promo code does not survive a page reload', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo'); // $30.00
  await applyPromo(page, 'SAVE10');
  await expect(discount(page)).toHaveText('-$3.00');
  await expect(total(page)).toHaveText('$32.00');

  await page.reload();

  await expect(discount(page)).toBeHidden();
  await expect(subtotal(page)).toHaveText('$30.00');
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$35.00');
  // the cart itself is still there
  await expect(cartQuantity(page, 'Colombia Supremo')).toHaveText('2');
  await expect(cartCount(page)).toHaveText('Cart (2)');
});
