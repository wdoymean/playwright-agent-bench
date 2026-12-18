import { expect, test } from '@playwright/test';
import {
  addToCart,
  cartCount,
  cartItems,
  cartLine,
  cartQuantity,
  checkoutButton,
  decreaseButton,
  increaseButton,
  openShop,
  productCard,
  removeButton,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test('an empty cart says so and disables the checkout button', async ({ page }) => {
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(checkoutButton(page)).toBeDisabled();
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(0);
  await expect(cartCount(page)).toHaveText('Cart (0)');
});

test('adding a product puts exactly one unit into the cart', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');

  await expect(cartCount(page)).toHaveText('Cart (1)');
  const line = cartLine(page, 'Colombia Supremo');
  await expect(line).toContainText('Colombia Supremo');
  await expect(cartQuantity(page, 'Colombia Supremo')).toHaveText('1');
  await expect(line).toContainText('$15.00');
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeHidden();
});

test('adding the same product again increases its quantity by one', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo');

  await expect(cartQuantity(page, 'Colombia Supremo')).toHaveText('2');
  await expect(cartCount(page)).toHaveText('Cart (2)');
  await expect(cartLine(page, 'Colombia Supremo')).toContainText('$30.00');
});

test('the cart count is the number of units, not the number of products', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Chamomile');

  await expect(cartCount(page)).toHaveText('Cart (3)');
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(2);
});

test('every cart line shows name, quantity, line total and the three line buttons', async ({ page }) => {
  await addToCart(page, 'Chamomile');
  await addToCart(page, 'Chamomile');
  await addToCart(page, 'Colombia Supremo');

  const chamomile = cartLine(page, 'Chamomile');
  await expect(chamomile).toContainText('Chamomile');
  await expect(chamomile).toContainText('$16.00');
  await expect(cartQuantity(page, 'Chamomile')).toHaveText('2');
  await expect(decreaseButton(page, 'Chamomile')).toBeVisible();
  await expect(increaseButton(page, 'Chamomile')).toBeVisible();
  await expect(removeButton(page, 'Chamomile')).toBeVisible();

  const colombia = cartLine(page, 'Colombia Supremo');
  await expect(colombia).toContainText('$15.00');
  await expect(cartQuantity(page, 'Colombia Supremo')).toHaveText('1');
});

test('the increase button adds one unit', async ({ page }) => {
  await addToCart(page, 'Chamomile');
  await increaseButton(page, 'Chamomile').click();

  await expect(cartQuantity(page, 'Chamomile')).toHaveText('2');
  await expect(cartCount(page)).toHaveText('Cart (2)');
  await expect(cartLine(page, 'Chamomile')).toContainText('$16.00');
});

test('the decrease button removes one unit', async ({ page }) => {
  await addToCart(page, 'Chamomile');
  await addToCart(page, 'Chamomile');
  await decreaseButton(page, 'Chamomile').click();

  await expect(cartQuantity(page, 'Chamomile')).toHaveText('1');
  await expect(cartCount(page)).toHaveText('Cart (1)');
  await expect(cartLine(page, 'Chamomile')).toContainText('$8.00');
});

test('decreasing the last unit removes the line from the cart', async ({ page }) => {
  await addToCart(page, 'Chamomile');
  await decreaseButton(page, 'Chamomile').click();

  await expect(cartLine(page, 'Chamomile')).toHaveCount(0);
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(checkoutButton(page)).toBeDisabled();
});

test('removing a product removes only that line', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Chamomile');

  await removeButton(page, 'Chamomile').click();

  await expect(cartLine(page, 'Chamomile')).toHaveCount(0);
  await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(1);
  await expect(cartCount(page)).toHaveText('Cart (1)');
});

test('removing the first line keeps the other lines', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Chamomile');

  await removeButton(page, 'Colombia Supremo').click();

  await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
  await expect(cartLine(page, 'Chamomile')).toHaveCount(1);
  await expect(cartCount(page)).toHaveText('Cart (1)');
});

test('a product cannot be added more times than there is stock', async ({ page }) => {
  // House Espresso Blend has 3 units in stock
  await addToCart(page, 'House Espresso Blend');
  await addToCart(page, 'House Espresso Blend');
  await addToCart(page, 'House Espresso Blend');

  await expect(cartQuantity(page, 'House Espresso Blend')).toHaveText('3');
  await expect(
    productCard(page, 'House Espresso Blend').getByRole('button', { name: 'Add to cart' }),
  ).toBeDisabled();
  await expect(increaseButton(page, 'House Espresso Blend')).toBeDisabled();
  await expect(cartLine(page, 'House Espresso Blend')).toContainText('$75.00');
});

test('all stock can be taken and then both add buttons are disabled', async ({ page }) => {
  // Colombia Supremo has 10 units in stock
  for (let i = 0; i < 10; i++) {
    await addToCart(page, 'Colombia Supremo');
  }

  await expect(cartQuantity(page, 'Colombia Supremo')).toHaveText('10');
  await expect(
    productCard(page, 'Colombia Supremo').getByRole('button', { name: 'Add to cart' }),
  ).toBeDisabled();
  await expect(increaseButton(page, 'Colombia Supremo')).toBeDisabled();
  await expect(cartCount(page)).toHaveText('Cart (10)');
});

test('a product with stock left can still be increased', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend');
  await increaseButton(page, 'House Espresso Blend').click();

  await expect(cartQuantity(page, 'House Espresso Blend')).toHaveText('2');
  await expect(increaseButton(page, 'House Espresso Blend')).toBeEnabled();
  await expect(
    productCard(page, 'House Espresso Blend').getByRole('button', { name: 'Add to cart' }),
  ).toBeEnabled();
});

test('the checkout button is enabled once the cart has items', async ({ page }) => {
  await expect(checkoutButton(page)).toBeDisabled();
  await addToCart(page, 'Chamomile');
  await expect(checkoutButton(page)).toBeEnabled();
});
