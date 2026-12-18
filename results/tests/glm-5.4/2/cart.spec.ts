import { test, expect } from '@playwright/test';
import {
  addProducts,
  addToCartButton,
  cartCount,
  cartEmptyMessage,
  cartItemsList,
  cartLine,
  cartLines,
  checkoutButton,
  decreaseButton,
  increaseButton,
  lineTotal,
  openShop,
  quantityOf,
  removeButton,
  subtotal,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test.describe('Cart', () => {
  test('with an empty cart: "Your cart is empty" is shown and Checkout is disabled', async ({ page }) => {
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('Add to cart adds one unit, updates the header count and the line total', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cartLines(page)).toHaveCount(1);

    const line = cartLine(page, 'Ethiopia Yirgacheffe');
    await expect(line).toBeVisible();
    await expect(line).toContainText('Ethiopia Yirgacheffe');
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expect(lineTotal(page, 'Ethiopia Yirgacheffe')).toHaveText('$18.00');

    // Adding the same product again raises its quantity instead of adding a line
    await addProducts(page, 'Ethiopia Yirgacheffe');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await expect(cartLines(page)).toHaveCount(1);
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(lineTotal(page, 'Ethiopia Yirgacheffe')).toHaveText('$36.00');

    // Another product adds a second line; the count is the number of units
    await addProducts(page, 'Colombia Supremo');
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(cartLines(page)).toHaveCount(2);
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('Colombia Supremo');
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$15.00');
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('2');

    // Four units in two lines: the count is units, not lines
    await addProducts(page, 'Colombia Supremo');
    await expect(cartCount(page)).toHaveText('Cart (4)');
    await expect(cartLines(page)).toHaveCount(2);
  });

  test('each cart line offers decrease, increase and remove buttons', async ({ page }) => {
    await addProducts(page, 'Sencha Green Tea');
    await expect(decreaseButton(page, 'Sencha Green Tea')).toBeVisible();
    await expect(increaseButton(page, 'Sencha Green Tea')).toBeVisible();
    await expect(removeButton(page, 'Sencha Green Tea')).toBeVisible();
  });

  test('Increase quantity raises the quantity by one', async ({ page }) => {
    await addProducts(page, 'Sencha Green Tea');
    await increaseButton(page, 'Sencha Green Tea').click();
    await expect(quantityOf(page, 'Sencha Green Tea')).toHaveText('2');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await expect(lineTotal(page, 'Sencha Green Tea')).toHaveText('$24.00');
    await increaseButton(page, 'Sencha Green Tea').click();
    await expect(quantityOf(page, 'Sencha Green Tea')).toHaveText('3');
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(lineTotal(page, 'Sencha Green Tea')).toHaveText('$36.00');
  });

  test('Decrease quantity of a line with quantity above 1 lowers it by one', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 3);
    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await expect(lineTotal(page, 'Ethiopia Yirgacheffe')).toHaveText('$36.00');
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
  });

  test('Decrease quantity of a line with quantity 1 removes the line', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe');
    await addProducts(page, 'Colombia Supremo');
    await expect(cartLines(page)).toHaveCount(2);

    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(cartLines(page)).toHaveCount(1);
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(subtotal(page)).toHaveText('$15.00');
  });

  test('Remove removes only that product line', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 2);
    await addProducts(page, 'Colombia Supremo');
    await addProducts(page, 'Chamomile');
    await expect(cartCount(page)).toHaveText('Cart (4)');

    await removeButton(page, 'Colombia Supremo').click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLines(page)).toHaveCount(2);
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(quantityOf(page, 'Chamomile')).toHaveText('1');
    await expect(cartCount(page)).toHaveText('Cart (3)');

    await removeButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
    await expect(quantityOf(page, 'Chamomile')).toHaveText('1');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cartLines(page)).toHaveCount(1);
  });

  test('cart is empty again after its last line is removed', async ({ page }) => {
    await addProducts(page, 'Chamomile');
    await removeButton(page, 'Chamomile').click();
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();

    await addProducts(page, 'Ethiopia Yirgacheffe');
    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('the cart cannot hold more units than are in stock', async ({ page }) => {
    const product = 'House Espresso Blend'; // stock 3

    await addProducts(page, product, 3);
    await expect(quantityOf(page, product)).toHaveText('3');
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(addToCartButton(page, product)).toBeDisabled();
    await expect(increaseButton(page, product)).toBeDisabled();

    // Below the limit both buttons are usable again
    await decreaseButton(page, product).click();
    await expect(quantityOf(page, product)).toHaveText('2');
    await expect(addToCartButton(page, product)).toBeEnabled();
    await expect(increaseButton(page, product)).toBeEnabled();

    // Reaching the limit via the increase button disables it as well
    await increaseButton(page, product).click();
    await expect(quantityOf(page, product)).toHaveText('3');
    await expect(increaseButton(page, product)).toBeDisabled();
    await expect(addToCartButton(page, product)).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(cartLines(page)).toHaveCount(1);
  });

  test('stock limit also applies to a product with 2 units in stock', async ({ page }) => {
    const product = 'Pour-Over Kettle'; // stock 2
    await addProducts(page, product, 2);
    await expect(quantityOf(page, product)).toHaveText('2');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await expect(addToCartButton(page, product)).toBeDisabled();
    await expect(increaseButton(page, product)).toBeDisabled();
    await expect(lineTotal(page, product)).toHaveText('$90.00');

    await removeButton(page, product).click();
    await expect(addToCartButton(page, product)).toBeEnabled();
  });

  test('cart contents survive a page reload', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 2);
    await addProducts(page, 'Chamomile');
    await expect(cartCount(page)).toHaveText('Cart (3)');

    await page.reload();
    await expect(cartItemsList(page)).toBeVisible();

    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(cartLines(page)).toHaveCount(2);
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(lineTotal(page, 'Ethiopia Yirgacheffe')).toHaveText('$36.00');
    await expect(quantityOf(page, 'Chamomile')).toHaveText('1');
    await expect(cartEmptyMessage(page)).toBeHidden();
    await expect(subtotal(page)).toHaveText('$44.00');
    await expect(checkoutButton(page)).toBeEnabled();
  });
});
