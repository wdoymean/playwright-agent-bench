import { expect, test } from '@playwright/test';
import {
  addToCart,
  addToCartButton,
  applyPromo,
  cartCount,
  cartLine,
  cartLines,
  checkoutButton,
  emptyCartNotice,
  gotoShop,
  lineQuantity,
  money,
  product,
  promoInput,
  promoMessage,
  totalsRow,
  totalsValue,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await gotoShop(page);
});

test('an empty cart shows a message and a disabled Checkout button', async ({ page }) => {
  await expect(emptyCartNotice(page)).toBeVisible();
  await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
  await expect(checkoutButton(page)).toBeDisabled();
  await expect(cartCount(page)).toHaveText('Cart (0)');
});

test('adding a product creates a cart line with quantity and line total', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');

  await expect(cartCount(page)).toHaveText('Cart (1)');
  await expect(emptyCartNotice(page)).toBeHidden();
  await expect(checkoutButton(page)).toBeEnabled();

  const line = cartLine(page, 'Colombia Supremo');
  await expect(line).toBeVisible();
  await expect(line).toContainText('Colombia Supremo');
  await expect(line).toContainText('$15.00');
  await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');

  for (const button of [
    'Decrease quantity of Colombia Supremo',
    'Increase quantity of Colombia Supremo',
    'Remove Colombia Supremo',
  ]) {
    await expect(line.getByRole('button', { name: button })).toBeEnabled();
  }
});

test('adding a product already in the cart increases its quantity and line total', async ({
  page,
}) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 2);

  await expect(cartLines(page).getByRole('listitem')).toHaveCount(1);
  await expect(cartCount(page)).toHaveText('Cart (2)');
  await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$36.00');
});

test('"Increase" adds one unit to an existing line', async ({ page }) => {
  await addToCart(page, 'Chamomile');

  await page.getByRole('button', { name: 'Increase quantity of Chamomile' }).click();

  await expect(lineQuantity(page, 'Chamomile')).toHaveText('2');
  await expect(cartLine(page, 'Chamomile')).toContainText('$16.00');
  await expect(cartCount(page)).toHaveText('Cart (2)');
});

test('the header count is the total number of units, not the number of products', async ({
  page,
}) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 2);
  await addToCart(page, 'Chamomile', 3);

  await expect(cartLines(page).getByRole('listitem')).toHaveCount(2);
  await expect(cartCount(page)).toHaveText('Cart (5)');
  await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
  await expect(lineQuantity(page, 'Chamomile')).toHaveText('3');
  await expect(cartLine(page, 'Chamomile')).toContainText('$24.00');
});

test('decreasing the quantity of a single-unit line removes it from the cart', async ({
  page,
}) => {
  await addToCart(page, 'Ceramic Dripper', 2);
  await expect(lineQuantity(page, 'Ceramic Dripper')).toHaveText('2');

  await page.getByRole('button', { name: 'Decrease quantity of Ceramic Dripper' }).click();
  await expect(lineQuantity(page, 'Ceramic Dripper')).toHaveText('1');
  await expect(cartLine(page, 'Ceramic Dripper')).toContainText('$22.00');
  await expect(cartCount(page)).toHaveText('Cart (1)');

  await page.getByRole('button', { name: 'Decrease quantity of Ceramic Dripper' }).click();
  await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(emptyCartNotice(page)).toBeVisible();
  await expect(checkoutButton(page)).toBeDisabled();
});

test('"Remove" removes only that product line', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 2);
  await addToCart(page, 'Chamomile', 1);
  await expect(cartLines(page).getByRole('listitem')).toHaveCount(2);

  await page.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }).click();

  await expect(cartLines(page).getByRole('listitem')).toHaveCount(1);
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
  await expect(lineQuantity(page, 'Chamomile')).toHaveText('1');
  await expect(cartCount(page)).toHaveText('Cart (1)');
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$8.00');

  await page.getByRole('button', { name: 'Remove Chamomile' }).click();
  await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
  await expect(cartCount(page)).toHaveText('Cart (0)');
});

test('the cart never holds more units than are in stock', async ({ page }) => {
  const { name, stock, price } = product('House Espresso Blend'); // stock 3
  await addToCart(page, name, stock);

  await expect(lineQuantity(page, name)).toHaveText(String(stock));
  await expect(cartCount(page)).toHaveText(`Cart (${stock})`);
  await expect(addToCartButton(page, name)).toBeDisabled();
  await expect(page.getByRole('button', { name: `Increase quantity of ${name}` })).toBeDisabled();
  await expect(cartLine(page, name)).toContainText(money(Number(price.replace('$', '')) * stock));

  // Freeing a unit re-enables both add and increase buttons.
  await page.getByRole('button', { name: `Decrease quantity of ${name}` }).click();
  await expect(lineQuantity(page, name)).toHaveText(String(stock - 1));
  await expect(addToCartButton(page, name)).toBeEnabled();
  await expect(page.getByRole('button', { name: `Increase quantity of ${name}` })).toBeEnabled();
});

test('a product with small stock respects its own limit', async ({ page }) => {
  const { name, stock } = product('Pour-Over Kettle'); // stock 2
  await addToCart(page, name, stock);

  await expect(lineQuantity(page, name)).toHaveText(String(stock));
  await expect(addToCartButton(page, name)).toBeDisabled();
  await expect(page.getByRole('button', { name: `Increase quantity of ${name}` })).toBeDisabled();
});

test('an out-of-stock product cannot be added to the cart', async ({ page }) => {
  await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();
  await expect(page.getByRole('list', { name: 'Products' })).toContainText('Out of stock');

  await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(emptyCartNotice(page)).toBeVisible();
});

test('the cart survives a page reload but the promo code does not', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await addToCart(page, 'Chamomile', 3);
  await applyPromo(page, 'SAVE10');
  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$54.00');
  await expect(totalsValue(page, 'Discount')).toHaveText('-$5.40');
  await expect(totalsValue(page, 'Total')).toHaveText('$53.60');

  await page.reload();

  await expect(cartLines(page).getByRole('listitem')).toHaveCount(2);
  await expect(cartCount(page)).toHaveText('Cart (5)');
  await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
  await expect(lineQuantity(page, 'Chamomile')).toHaveText('3');
  await expect(totalsValue(page, 'Subtotal')).toHaveText('$54.00');

  // The promo code is gone: no discount, no message, empty input, free shipping again.
  await expect(totalsRow(page, 'Discount')).toBeHidden();
  await expect(promoMessage(page)).toHaveText('');
  await expect(promoInput(page)).toHaveValue('');
  await expect(totalsValue(page, 'Shipping')).toHaveText('Free');
  await expect(totalsValue(page, 'Total')).toHaveText('$54.00');
});
