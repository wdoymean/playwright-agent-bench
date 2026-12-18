import { expect, test } from '@playwright/test';
import {
  PRODUCTS,
  addToCart,
  cartCount,
  cartEmptyMessage,
  cartLine,
  cartLines,
  checkoutButton,
  decreaseButton,
  expectTotals,
  increaseButton,
  lineTotal,
  productCard,
  quantityOf,
  removeButton,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('an empty cart shows "Your cart is empty" and a disabled Checkout button', async ({ page }) => {
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('Add to cart adds one unit and increases the quantity of a product already in the cart', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$15.00');
    await expect(cartEmptyMessage(page)).toBeHidden();
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(1);
    await expectTotals(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });

    await addToCart(page, 'Colombia Supremo');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(1);
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    // Line total is price x quantity.
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$30.00');
    await expect(cartLine(page, 'Colombia Supremo')).not.toContainText('$15.00');
    await expectTotals(page, { subtotal: '$30.00', discount: null, shipping: '$5.00', total: '$35.00' });

    // A different product gets its own line.
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(2);
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expect(lineTotal(page, 'Ethiopia Yirgacheffe')).toHaveText('$18.00');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$30.00');
    await expectTotals(page, { subtotal: '$48.00', discount: null, shipping: '$5.00', total: '$53.00' });
  });

  test('the header count is the total number of units, not the number of lines', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(2);
    await expect(cartCount(page)).toHaveText('Cart (3)');

    await increaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartCount(page)).toHaveText('Cart (4)');
  });

  test('each cart line shows the product name, quantity, line total and the three line buttons', async ({
    page,
  }) => {
    await addToCart(page, 'Sencha Green Tea', 3);
    const line = cartLine(page, 'Sencha Green Tea');
    await expect(line).toContainText('Sencha Green Tea');
    await expect(quantityOf(page, 'Sencha Green Tea')).toHaveText('3');
    await expect(lineTotal(page, 'Sencha Green Tea')).toHaveText('$36.00');
    await expect(decreaseButton(page, 'Sencha Green Tea')).toBeVisible();
    await expect(increaseButton(page, 'Sencha Green Tea')).toBeVisible();
    await expect(removeButton(page, 'Sencha Green Tea')).toBeVisible();
    // Exactly three buttons on the line.
    await expect(line.getByRole('button')).toHaveCount(3);
  });

  test('the quantity cannot exceed the stock: Add to cart and Increase are disabled at the stock limit', async ({
    page,
  }) => {
    const name = 'House Espresso Blend'; // stock 3
    await addToCart(page, name);
    await expect(quantityOf(page, name)).toHaveText('1');

    // Reach the stock limit through the cart's increase button.
    await increaseButton(page, name).click();
    await expect(quantityOf(page, name)).toHaveText('2');
    await expect(increaseButton(page, name)).toBeEnabled();
    await expect(productCard(page, name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();

    await increaseButton(page, name).click();
    await expect(quantityOf(page, name)).toHaveText('3');
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(increaseButton(page, name)).toBeDisabled();
    await expect(productCard(page, name).getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expectTotals(page, { subtotal: '$75.00', discount: null, shipping: 'Free', total: '$75.00' });

    // Once below the limit again, both buttons are usable again.
    await decreaseButton(page, name).click();
    await expect(quantityOf(page, name)).toHaveText('2');
    await expect(increaseButton(page, name)).toBeEnabled();
    await expect(productCard(page, name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();

    // Other products are not affected by this product's limit.
    await expect(productCard(page, 'Colombia Supremo').getByRole('button', { name: 'Add to cart' })).toBeEnabled();
  });

  test('reaching the stock limit through Add to cart disables Add to cart and the increase button', async ({
    page,
  }) => {
    const name = 'Pour-Over Kettle'; // stock 2
    const stock = PRODUCTS[name].stock;
    await addToCart(page, name, stock);
    await expect(quantityOf(page, name)).toHaveText(String(stock));
    await expect(cartCount(page)).toHaveText(`Cart (${stock})`);
    await expect(productCard(page, name).getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(increaseButton(page, name)).toBeDisabled();
    await expectTotals(page, { subtotal: '$90.00', discount: null, shipping: 'Free', total: '$90.00' });

    // Once below the limit again, both buttons are usable again.
    await decreaseButton(page, name).click();
    await expect(quantityOf(page, name)).toHaveText(String(stock - 1));
    await expect(productCard(page, name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await expect(increaseButton(page, name)).toBeEnabled();
  });

  test('Increase and Decrease change the quantity by one and update the line total', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');

    await increaseButton(page, 'Colombia Supremo').click();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$30.00');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await expectTotals(page, { subtotal: '$30.00', discount: null, shipping: '$5.00', total: '$35.00' });

    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$15.00');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expectTotals(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });
  });

  test('decreasing the quantity of a line with quantity 1 removes the line', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();

    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
    await expectTotals(page, { subtotal: '$0.00', discount: null, shipping: '$0.00', total: '$0.00' });

    // Decreasing from 2 to 1 keeps the line.
    await addToCart(page, 'Colombia Supremo', 2);
    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartCount(page)).toHaveText('Cart (1)');

    // ...and decreasing the last unit of a multi-line cart removes only that line.
    await addToCart(page, 'Sencha Green Tea');
    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLine(page, 'Sencha Green Tea')).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (1)');
  });

  test('Remove deletes only that product line', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Sencha Green Tea');
    await expect(cartCount(page)).toHaveText('Cart (4)');

    // Remove a line that is neither first nor last.
    await removeButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    await expect(cartLine(page, 'Sencha Green Tea')).toBeVisible();
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(2);
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expectTotals(page, { subtotal: '$42.00', discount: null, shipping: '$5.00', total: '$47.00' });

    // Remove the last line.
    await removeButton(page, 'Sencha Green Tea').click();
    await expect(cartLine(page, 'Sencha Green Tea')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (2)');

    // Remove a line with quantity > 1 entirely.
    await removeButton(page, 'Colombia Supremo').click();
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('the cart contents survive a page reload', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Ethiopia Yirgacheffe');

    await page.reload();

    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    await expect(lineTotal(page, 'Colombia Supremo')).toHaveText('$30.00');
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(2);
    await expect(cartEmptyMessage(page)).toBeHidden();
    await expect(checkoutButton(page)).toBeEnabled();
    await expectTotals(page, { subtotal: '$48.00', discount: null, shipping: '$5.00', total: '$53.00' });

    // The reloaded cart is still limited by the stock.
    await addToCart(page, 'Ethiopia Yirgacheffe', 4); // 1 + 4 = 5 = stock
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('5');
    await expect(productCard(page, 'Ethiopia Yirgacheffe').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(increaseButton(page, 'Ethiopia Yirgacheffe')).toBeDisabled();
  });

  test('the cart keeps working after a reload (increase/remove)', async ({ page }) => {
    await addToCart(page, 'Sencha Green Tea');
    await page.reload();
    await increaseButton(page, 'Sencha Green Tea').click();
    await expect(quantityOf(page, 'Sencha Green Tea')).toHaveText('2');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await removeButton(page, 'Sencha Green Tea').click();
    await expect(cartEmptyMessage(page)).toBeVisible();
  });
});
