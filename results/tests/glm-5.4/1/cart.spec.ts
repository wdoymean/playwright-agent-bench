import { test, expect } from '@playwright/test';
import {
  addToCart,
  addToCartButton,
  cartBadge,
  cartLine,
  lineQuantity,
  decreaseButton,
  increaseButton,
  removeButton,
  emptyCartMessage,
  checkoutButton,
  subtotal,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Add to cart adds one unit, and adds another unit when the product is already in the cart', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo');
    await expect(cartBadge(page)).toHaveText('Cart (1)');
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('$15.00');
    await expect(subtotal(page)).toHaveText('$15.00');

    await addToCart(page, 'Colombia Supremo');
    await expect(cartBadge(page)).toHaveText('Cart (2)');
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    // Still a single line, now with the new line total (price x quantity).
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(1);
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('$30.00');
    await expect(subtotal(page)).toHaveText('$30.00');
  });

  test('the header shows the total number of units, not the number of products', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cartBadge(page)).toHaveText('Cart (3)');

    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(cartLine(page, 'Sencha Green Tea')).toHaveCount(0);
  });

  test('a cart line shows the name, quantity, line total and the three line buttons', async ({
    page,
  }) => {
    await addToCart(page, 'Sencha Green Tea', 3);

    const line = cartLine(page, 'Sencha Green Tea');
    await expect(line).toBeVisible();
    await expect(line).toContainText('Sencha Green Tea');
    await expect(lineQuantity(page, 'Sencha Green Tea')).toHaveText('3');
    await expect(line).toContainText('$36.00'); // 3 x $12.00

    await expect(decreaseButton(page, 'Sencha Green Tea')).toBeVisible();
    await expect(increaseButton(page, 'Sencha Green Tea')).toBeVisible();
    await expect(removeButton(page, 'Sencha Green Tea')).toBeVisible();
  });

  test('Decrease quantity lowers the quantity and keeps the line while it is above 1', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo', 3);
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('3');

    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (2)');

    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (1)');
  });

  test('Decrease quantity on a line with quantity 1 removes the line', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cartBadge(page)).toHaveText('Cart (2)');

    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    // Other lines are untouched.
    await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expect(cartBadge(page)).toHaveText('Cart (1)');
    await expect(subtotal(page)).toHaveText('$18.00');

    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (0)');
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('Increase quantity raises the quantity by one', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await increaseButton(page, 'Chamomile').click();
    await expect(lineQuantity(page, 'Chamomile')).toHaveText('2');
    await expect(cartBadge(page)).toHaveText('Cart (2)');
    await expect(cartLine(page, 'Chamomile')).toContainText('$16.00');
  });

  test('Remove takes only that product out of the cart', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Ethiopia Yirgacheffe', 2);

    // Remove a line that is not the first one in the cart.
    await removeButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartBadge(page)).toHaveText('Cart (1)');

    await removeButton(page, 'Colombia Supremo').click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (0)');
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('an empty cart shows "Your cart is empty" and a disabled Checkout button', async ({
    page,
  }) => {
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (0)');
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('a product cannot be added to the cart beyond its stock', async ({ page }) => {
    // House Espresso Blend has 3 units in stock.
    await addToCart(page, 'House Espresso Blend', 3);
    await expect(lineQuantity(page, 'House Espresso Blend')).toHaveText('3');
    await expect(cartBadge(page)).toHaveText('Cart (3)');

    // The cart now holds every unit in stock: neither button may add more.
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeDisabled();
    await expect(increaseButton(page, 'House Espresso Blend')).toBeDisabled();

    // Lowering the quantity makes both buttons available again.
    await decreaseButton(page, 'House Espresso Blend').click();
    await expect(lineQuantity(page, 'House Espresso Blend')).toHaveText('2');
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeEnabled();
    await expect(increaseButton(page, 'House Espresso Blend')).toBeEnabled();

    // ... and the limit is reached again through the cart's own button.
    await increaseButton(page, 'House Espresso Blend').click();
    await expect(lineQuantity(page, 'House Espresso Blend')).toHaveText('3');
    await expect(increaseButton(page, 'House Espresso Blend')).toBeDisabled();
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeDisabled();

    // Taking a unit out of the cart makes the product addable again.
    await decreaseButton(page, 'House Espresso Blend').click();
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeEnabled();
    await addToCart(page, 'House Espresso Blend');
    await expect(lineQuantity(page, 'House Espresso Blend')).toHaveText('3');
  });

  test('the stock limit is per product', async ({ page }) => {
    // Pour-Over Kettle has 2 units in stock, Ceramic Dripper has 4.
    await addToCart(page, 'Pour-Over Kettle', 2);
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeDisabled();

    await expect(addToCartButton(page, 'Ceramic Dripper')).toBeEnabled();
    await addToCart(page, 'Ceramic Dripper');
    await expect(lineQuantity(page, 'Ceramic Dripper')).toHaveText('1');
    await expect(addToCartButton(page, 'Ceramic Dripper')).toBeEnabled();
    await expect(lineQuantity(page, 'Pour-Over Kettle')).toHaveText('2');
  });

  test('the cart contents survive a page reload', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cartBadge(page)).toHaveText('Cart (3)');

    await page.reload();

    await expect(cartBadge(page)).toHaveText('Cart (3)');
    await expect(emptyCartMessage(page)).toBeHidden();
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expect(subtotal(page)).toHaveText('$48.00');
    await expect(checkoutButton(page)).toBeEnabled();

    // The cart keeps working after the reload.
    await increaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(cartBadge(page)).toHaveText('Cart (4)');
  });
});
