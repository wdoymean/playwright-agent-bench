import { test, expect } from '@playwright/test';
import {
  addToCart,
  addToCartButton,
  cartBadge,
  cartList,
  cartProductNames,
  decreaseButton,
  increaseButton,
  lineQuantity,
  lineTotal,
  openShop,
  removeButton,
  subtotal,
  total,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await openShop(page);
  });

  test('an empty cart shows an empty message and disables checkout', async ({ page }) => {
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(cartList(page).getByRole('listitem')).toHaveCount(0);
    await expect(cartBadge(page)).toHaveText('Cart (0)');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('add to cart adds one unit and shows the line in the cart', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');

    await expect(cartBadge(page)).toHaveText('Cart (1)');
    expect(await cartProductNames(page)).toEqual(['Colombia Supremo']);
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$15.00');
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(page.getByText('Your cart is empty')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });

  test('a cart line offers decrease, increase and remove buttons', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');

    await expect(decreaseButton(page, 'Colombia Supremo')).toBeVisible();
    await expect(increaseButton(page, 'Colombia Supremo')).toBeVisible();
    await expect(removeButton(page, 'Colombia Supremo')).toBeVisible();
  });

  test('adding the same product again increases its quantity', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Colombia Supremo');

    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$30.00');
    await expect(subtotal(page)).toHaveText('$30.00');
    await expect(total(page)).toHaveText('$35.00');
  });

  test('the header badge counts units, not distinct products', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Chamomile');
    await addToCart(page, 'Colombia Supremo');

    expect(await cartProductNames(page)).toEqual(['Colombia Supremo', 'Chamomile']);
    await expect(cartBadge(page)).toHaveText('Cart (3)');
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    await expect(lineQuantity(page, 'Chamomile')).toHaveText('1');
  });

  test('increasing the quantity of a line adds one unit', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await increaseButton(page, 'Chamomile').click();

    await expect(lineQuantity(page, 'Chamomile')).toHaveText('2');
    await expect(lineTotal(page, 'Chamomile')).toHaveText('$16.00');
    await expect(cartBadge(page)).toHaveText('Cart (2)');
  });

  test('decreasing the quantity of a line removes one unit', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await addToCart(page, 'Chamomile');
    await decreaseButton(page, 'Chamomile').click();

    expect(await cartProductNames(page)).toEqual(['Chamomile']);
    await expect(lineQuantity(page, 'Chamomile')).toHaveText('1');
    await expect(lineTotal(page, 'Chamomile')).toHaveText('$8.00');
    await expect(subtotal(page)).toHaveText('$8.00');
    await expect(cartBadge(page)).toHaveText('Cart (1)');
  });

  test('decreasing a line with quantity 1 removes the line from the cart', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await decreaseButton(page, 'Colombia Supremo').click();

    await expect(cartList(page).getByRole('listitem')).toHaveCount(0);
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (0)');
    await expect(subtotal(page)).toHaveText('$0.00');
    await expect(total(page)).toHaveText('$0.00');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('remove removes only the selected product', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Chamomile');
    await addToCart(page, 'Sencha Green Tea');

    await removeButton(page, 'Chamomile').click();

    expect(await cartProductNames(page)).toEqual(['Colombia Supremo', 'Sencha Green Tea']);
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');
    await expect(lineQuantity(page, 'Sencha Green Tea')).toHaveText('1');
    await expect(subtotal(page)).toHaveText('$27.00');
    await expect(cartBadge(page)).toHaveText('Cart (2)');
  });

  test('a customer cannot hold more units than are in stock', async ({ page }) => {
    // Pour-Over Kettle has 2 units in stock.
    await addToCart(page, 'Pour-Over Kettle');
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeEnabled();

    await increaseButton(page, 'Pour-Over Kettle').click();
    await expect(lineQuantity(page, 'Pour-Over Kettle')).toHaveText('2');

    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(lineTotal(page, 'Pour-Over Kettle')).toHaveText('$90.00');
    await expect(subtotal(page)).toHaveText('$90.00');
  });

  test('a product that is out of stock cannot be added to the cart', async ({ page }) => {
    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();

    await expect(cartBadge(page)).toHaveText('Cart (0)');
    await expect(cartList(page).getByRole('listitem')).toHaveCount(0);
  });

  test('the cart can hold several different products', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Sencha Green Tea');
    await addToCart(page, 'Pour-Over Kettle');

    expect(await cartProductNames(page)).toEqual([
      'Ethiopia Yirgacheffe',
      'Sencha Green Tea',
      'Pour-Over Kettle',
    ]);
    await expect(cartBadge(page)).toHaveText('Cart (3)');
    await expect(subtotal(page)).toHaveText('$75.00');
  });
});
