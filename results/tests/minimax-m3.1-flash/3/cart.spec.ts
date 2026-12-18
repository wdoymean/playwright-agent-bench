import { test, expect } from '@playwright/test';
import {
  gotoShop,
  addToCart,
  addToCartButton,
  increaseButton,
  decreaseButton,
  removeButton,
  cartLine,
  cartCount,
  quantityOf,
  subtotal,
} from './helpers';

test.describe('Cart', () => {
  test('adds one unit of a product to the cart', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');

    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('Colombia Supremo');
  });

  test('shows the name, the quantity, the line total and the three buttons of a cart line', async ({
    page,
  }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);

    const line = cartLine(page, 'Colombia Supremo');
    await expect(line).toContainText('Colombia Supremo');
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    await expect(line).toContainText('$30.00');
    await expect(decreaseButton(page, 'Colombia Supremo')).toBeVisible();
    await expect(increaseButton(page, 'Colombia Supremo')).toBeVisible();
    await expect(removeButton(page, 'Colombia Supremo')).toBeVisible();
  });

  test('increases the quantity when the same product is added again', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);

    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    await expect(cartCount(page)).toHaveText('Cart (2)');
  });

  test('counts every unit of every product in the header badge', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Chamomile');

    await expect(cartCount(page)).toHaveText('Cart (3)');
  });

  test('shows the line total (price times quantity) for a cart line', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 3);

    await expect(cartLine(page, 'Colombia Supremo')).toContainText('$45.00');
    await expect(subtotal(page)).toHaveText('$45.00');
  });

  test('shows the line total of a product with a fractional price', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Chamomile', 3);

    await expect(cartLine(page, 'Chamomile')).toContainText('$24.00');
  });

  test('never lets the cart hold more units than are in stock', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Pour-Over Kettle');

    await expect(quantityOf(page, 'Pour-Over Kettle')).toHaveText('1');
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeEnabled();
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeEnabled();

    await addToCart(page, 'Pour-Over Kettle');

    await expect(quantityOf(page, 'Pour-Over Kettle')).toHaveText('2');
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (2)');
  });

  test('stops adding units when the stock of a product runs out', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'House Espresso Blend', 3);

    await expect(quantityOf(page, 'House Espresso Blend')).toHaveText('3');
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeDisabled();
    await expect(increaseButton(page, 'House Espresso Blend')).toBeDisabled();
  });

  test('does not add an out of stock product to the cart', async ({ page }) => {
    await gotoShop(page);

    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();

    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('decreases the quantity of a cart line', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await decreaseButton(page, 'Colombia Supremo').click();

    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(subtotal(page)).toHaveText('$15.00');
  });

  test('removes the cart line when the quantity of one unit is decreased', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await decreaseButton(page, 'Colombia Supremo').click();

    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('removes only the selected line from the cart', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Chamomile');

    // The second line is removed, the first one has to stay untouched.
    await removeButton(page, 'Chamomile').click();

    await expect(cartLine(page, 'Chamomile')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(subtotal(page)).toHaveText('$15.00');
  });

  test('removes the first line and keeps the other lines', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Chamomile');

    await removeButton(page, 'Colombia Supremo').click();

    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLine(page, 'Chamomile')).toBeVisible();
    await expect(quantityOf(page, 'Chamomile')).toHaveText('1');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(subtotal(page)).toHaveText('$8.00');
  });

  test('shows an empty cart and disables checkout when nothing was added', async ({ page }) => {
    await gotoShop(page);

    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('keeps the cart contents after a page reload', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Chamomile');

    await page.reload();

    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    await expect(quantityOf(page, 'Chamomile')).toHaveText('1');
    await expect(subtotal(page)).toHaveText('$38.00');
    await expect(page.getByText('Your cart is empty')).toBeHidden();
  });
});
