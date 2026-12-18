import { expect, test } from '@playwright/test';
import {
  addUnits,
  addToCartButton,
  applyPromo,
  cartLine,
  cartLines,
  checkoutButton,
  discount,
  emptyCartMessage,
  headerCartCount,
  openShop,
  promoInput,
  promoMessage,
  shipping,
  subtotal,
  total,
} from './helpers';

test.describe('Cart', () => {
  test('empty cart shows the empty message and a disabled Checkout button', async ({ page }) => {
    await openShop(page);

    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(headerCartCount(page, 0)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();

    await expect(subtotal(page)).toHaveText('$0.00');
    await expect(shipping(page)).toHaveText('$0.00');
    await expect(total(page)).toHaveText('$0.00');
    // No discount exists, so the Discount row must not be shown.
    await expect(discount(page)).toBeHidden();
    await expect(promoMessage(page)).toHaveText('');
  });

  test('add to cart adds one unit and adding again increments the same line', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await expect(headerCartCount(page, 1)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(1);
    await expect(cartLine(page, 'Colombia Supremo').locator('[aria-label="Quantity of Colombia Supremo"]')).toHaveText(
      '1',
    );
    await expect(cartLine(page, 'Colombia Supremo').getByText('$15.00', { exact: true })).toBeVisible();
    await expect(subtotal(page)).toHaveText('$15.00');

    await addUnits(page, 'Colombia Supremo', 1);
    // Still a single line, quantity and line total went up.
    await expect(cartLines(page)).toHaveCount(1);
    await expect(headerCartCount(page, 2)).toBeVisible();
    await expect(cartLine(page, 'Colombia Supremo').locator('[aria-label="Quantity of Colombia Supremo"]')).toHaveText(
      '2',
    );
    await expect(cartLine(page, 'Colombia Supremo').getByText('$30.00', { exact: true })).toBeVisible();
    await expect(subtotal(page)).toHaveText('$30.00');
  });

  test('header "Cart (N)" counts total units, not distinct products', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Ethiopia Yirgacheffe', 1);
    await addUnits(page, 'Chamomile', 3);
    await expect(cartLines(page)).toHaveCount(2);
    await expect(headerCartCount(page, 4)).toBeVisible();

    await addUnits(page, 'Sencha Green Tea', 1);
    await expect(cartLines(page)).toHaveCount(3);
    await expect(headerCartCount(page, 5)).toBeVisible();

    // Removing one unit of a multi-unit line lowers the count by one only.
    await cartLine(page, 'Chamomile').getByRole('button', { name: 'Increase quantity of Chamomile' }).click();
    await expect(headerCartCount(page, 6)).toBeVisible();
  });

  test('a cart line shows name, quantity, line total and the three named buttons', async ({
    page,
  }) => {
    await openShop(page);
    await addUnits(page, 'Ethiopia Yirgacheffe', 2);

    const line = cartLine(page, 'Ethiopia Yirgacheffe');
    await expect(line.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })).toBeEnabled();
    await expect(line.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })).toBeEnabled();
    await expect(line.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })).toBeEnabled();
    await expect(line.locator('[aria-label="Quantity of Ethiopia Yirgacheffe"]')).toHaveText('2');
    // Line total = price x quantity = $18.00 x 2.
    await expect(line.getByText('$36.00', { exact: true })).toBeVisible();
    expect(await line.innerText()).toContain('Ethiopia Yirgacheffe');
  });

  test('the cart never holds more units than are in stock', async ({ page }) => {
    await openShop(page);
    // Pour-Over Kettle has 2 units in stock.

    await addUnits(page, 'Pour-Over Kettle', 2);
    await expect(cartLine(page, 'Pour-Over Kettle').locator('[aria-label="Quantity of Pour-Over Kettle"]')).toHaveText(
      '2',
    );

    // All units are in the cart: both buttons are disabled.
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(
      cartLine(page, 'Pour-Over Kettle').getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' }),
    ).toBeDisabled();

    // Other products are unaffected.
    await expect(addToCartButton(page, 'Ceramic Dripper')).toBeEnabled();

    // Freeing a unit re-enables both buttons.
    await cartLine(page, 'Pour-Over Kettle').getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' }).click();
    await expect(cartLine(page, 'Pour-Over Kettle').locator('[aria-label="Quantity of Pour-Over Kettle"]')).toHaveText(
      '1',
    );
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeEnabled();
    await expect(
      cartLine(page, 'Pour-Over Kettle').getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' }),
    ).toBeEnabled();

    // An out-of-stock product can never be added.
    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();
    await expect(headerCartCount(page, 1)).toBeVisible();
  });

  test('decreasing a line with quantity 1 removes the line', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Ethiopia Yirgacheffe', 1);

    await cartLine(page, 'Ethiopia Yirgacheffe').getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' }).click();

    await expect(cartLines(page)).toHaveCount(0);
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(headerCartCount(page, 0)).toBeVisible();
    await expect(subtotal(page)).toHaveText('$0.00');
    await expect(total(page)).toHaveText('$0.00');
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('Remove deletes only that product line', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Ethiopia Yirgacheffe', 1);
    await addUnits(page, 'Colombia Supremo', 2);

    await cartLine(page, 'Ethiopia Yirgacheffe').getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }).click();

    await expect(cartLines(page)).toHaveCount(1);
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(cartLine(page, 'Colombia Supremo').locator('[aria-label="Quantity of Colombia Supremo"]')).toHaveText(
      '2',
    );
    await expect(headerCartCount(page, 2)).toBeVisible();
    await expect(subtotal(page)).toHaveText('$30.00');

    // Removing the remaining line empties the cart again.
    await cartLine(page, 'Colombia Supremo').getByRole('button', { name: 'Remove Colombia Supremo' }).click();
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('cart contents survive a reload but the promo code does not', async ({ page }) => {
    await openShop(page);

    // 3 x $12.00 = $36.00, enough for SAVE10 but below the free-shipping mark.
    await addUnits(page, 'Sencha Green Tea', 3);
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toBeVisible();
    await expect(discount(page)).toHaveText('-$3.60');

    await page.reload();

    // The cart line is still there with its quantity.
    await expect(headerCartCount(page, 3)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(1);
    await expect(cartLine(page, 'Sencha Green Tea').locator('[aria-label="Quantity of Sencha Green Tea"]')).toHaveText(
      '3',
    );
    await expect(subtotal(page)).toHaveText('$36.00');

    // ...but the promo code is gone: no discount, no message, empty input.
    await expect(promoInput(page)).toHaveValue('');
    await expect(promoMessage(page)).toHaveText('');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$41.00');
    await expect(checkoutButton(page)).toBeEnabled();
  });
});
