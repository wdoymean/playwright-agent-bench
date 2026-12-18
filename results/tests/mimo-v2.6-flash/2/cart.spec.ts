import { expect, test } from '@playwright/test';
import {
  addUnits,
  addToCartButton,
  applyPromo,
  cart,
  cartLine,
  checkoutButton,
  decreaseButton,
  discountRow,
  expectCartCount,
  increaseButton,
  openShop,
  promoInput,
  promoStatus,
  quantity,
  removeButton,
  totals,
} from './helpers';

test.describe('Cart', () => {
  test('starts empty: message shown, checkout disabled, no discount row', async ({ page }) => {
    await openShop(page);

    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('listitem')).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();
    await expect(discountRow(page)).toBeHidden();
    await expectCartCount(page, 0);
  });

  test('adding the same product repeatedly increases its quantity by one each time', async ({
    page,
  }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await expectCartCount(page, 1);
    await expect(quantity(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('$15.00');

    await addUnits(page, 'Colombia Supremo', 1);
    await expectCartCount(page, 2);
    await expect(quantity(page, 'Colombia Supremo')).toHaveText('2');
    // The line total is price × quantity.
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('$30.00');
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$30.00',
      'Shipping',
      '$5.00',
      'Total',
      '$35.00',
    ]);
  });

  test('the header counts total units in the cart, not the number of products', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await addUnits(page, 'Chamomile', 1);
    await expectCartCount(page, 2);
    await expect(cart(page).getByRole('listitem')).toHaveCount(2);

    await increaseButton(page, 'Colombia Supremo').click();
    await expectCartCount(page, 3);
    await expect(cart(page).getByRole('listitem')).toHaveCount(2);
  });

  test('increase button raises the quantity and line total', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Sencha Green Tea', 1);
    await increaseButton(page, 'Sencha Green Tea').click();

    await expectCartCount(page, 2);
    await expect(quantity(page, 'Sencha Green Tea')).toHaveText('2');
    await expect(cartLine(page, 'Sencha Green Tea')).toContainText('$24.00');
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$24.00',
      'Shipping',
      '$5.00',
      'Total',
      '$29.00',
    ]);
  });

  test('cannot hold more units than are in stock (House Espresso Blend, stock 3)', async ({
    page,
  }) => {
    await openShop(page);

    await addUnits(page, 'House Espresso Blend', 3);
    await expectCartCount(page, 3);
    await expect(quantity(page, 'House Espresso Blend')).toHaveText('3');

    // All stock is in the cart: both the catalog button and the cart's
    // increase button are disabled.
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeDisabled();
    await expect(increaseButton(page, 'House Espresso Blend')).toBeDisabled();

    // Removing one unit re-enables both.
    await decreaseButton(page, 'House Espresso Blend').click();
    await expectCartCount(page, 2);
    await expect(quantity(page, 'House Espresso Blend')).toHaveText('2');
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeEnabled();
    await expect(increaseButton(page, 'House Espresso Blend')).toBeEnabled();
  });

  test('stock cap applies per product (Pour-Over Kettle, stock 2)', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'House Espresso Blend', 2);
    await addUnits(page, 'Pour-Over Kettle', 2);

    await expectCartCount(page, 4);
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();

    // The other product is below its own stock limit and stays clickable.
    await expect(increaseButton(page, 'House Espresso Blend')).toBeEnabled();
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeEnabled();
  });

  test('decreasing a line with quantity 1 removes the line', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 2);
    await addUnits(page, 'Chamomile', 1);
    await expectCartCount(page, 3);

    // Bring Colombia down to quantity 1, then one more decrease removes it.
    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(quantity(page, 'Colombia Supremo')).toHaveText('1');
    await expectCartCount(page, 2);

    await decreaseButton(page, 'Colombia Supremo').click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expectCartCount(page, 1);
    await expect(cartLine(page, 'Chamomile')).toBeVisible();
  });

  test('Remove deletes only that product line', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await addUnits(page, 'Chamomile', 2);
    await expectCartCount(page, 3);

    await removeButton(page, 'Colombia Supremo').click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLine(page, 'Chamomile')).toBeVisible();
    await expect(quantity(page, 'Chamomile')).toHaveText('2');
    await expectCartCount(page, 2);

    await removeButton(page, 'Chamomile').click();
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
    await expectCartCount(page, 0);
  });

  test('cart contents survive a reload, the promo code does not', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Ethiopia Yirgacheffe', 2); // 2 × $18.00 = $36.00
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(promoInput(page)).toHaveValue('SAVE10');
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$36.00',
      'Discount',
      '-$3.60',
      'Shipping',
      '$5.00',
      'Total',
      '$37.40',
    ]);

    await page.reload();

    // Cart lines survive.
    await expectCartCount(page, 2);
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(quantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');

    // The promo code does not: no message, no discount.
    await expect(promoInput(page)).toHaveValue('');
    await expect(promoStatus(page)).toHaveText('');
    await expect(discountRow(page)).toBeHidden();
    expect(await totals(page)).toEqual([
      'Subtotal',
      '$36.00',
      'Shipping',
      '$5.00',
      'Total',
      '$41.00',
    ]);
  });
});
