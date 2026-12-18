import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartBadge,
  cartProductNames,
  discount,
  lineQuantity,
  openShop,
  subtotal,
  total,
} from './helpers';

test.describe('Persistence', () => {
  test.beforeEach(async ({ page }) => {
    await openShop(page);
  });

  test('the cart contents survive a page reload', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Chamomile');

    await page.reload();

    expect(await cartProductNames(page)).toEqual(['Colombia Supremo', 'Chamomile']);
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    await expect(lineQuantity(page, 'Chamomile')).toHaveText('1');
    await expect(cartBadge(page)).toHaveText('Cart (3)');
    await expect(subtotal(page)).toHaveText('$38.00');
    await expect(total(page)).toHaveText('$43.00');
  });

  test('the promo code does not survive a page reload', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');

    await page.reload();

    await expect(discount(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(total(page)).toHaveText('$35.00');
    await expect(cartBadge(page)).toHaveText('Cart (2)');
  });
});
