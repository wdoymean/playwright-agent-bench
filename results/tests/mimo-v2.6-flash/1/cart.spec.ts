import { test, expect } from '@playwright/test';
import {
  addToCartButton,
  applyPromo,
  cart,
  checkoutButton,
  emptyCartMessage,
  expectCartCount,
  expectCartLine,
  expectTotals,
  promoInput,
  promoStatus,
  readTotals,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('shows an empty cart with a disabled Checkout button initially', async ({ page }) => {
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(cart(page).getByRole('listitem')).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();
    await expectCartCount(page, 0);
    expect((await readTotals(page)).Subtotal).toBe('$0.00');
  });

  test('adding a product shows a line with name, quantity, line total and the three buttons', async ({
    page,
  }) => {
    await addToCartButton(page, 'Colombia Supremo').click();

    await expectCartCount(page, 1);
    await expect(emptyCartMessage(page)).toBeHidden();
    await expectCartLine(page, 'Colombia Supremo', 1, '$15.00');
    await expect(checkoutButton(page)).toBeEnabled();

    // Adding the same product again increases the quantity of the existing line.
    await addToCartButton(page, 'Colombia Supremo').click();
    await expectCartCount(page, 2);
    await expect(cart(page).getByRole('listitem')).toHaveCount(1);
    await expectCartLine(page, 'Colombia Supremo', 2, '$30.00');
  });

  test('the header count is the total number of units, not the number of products', async ({
    page,
  }) => {
    await addToCartButton(page, 'Ethiopia Yirgacheffe').click();
    await addToCartButton(page, 'Ethiopia Yirgacheffe').click();
    await addToCartButton(page, 'Chamomile').click();

    await expectCartCount(page, 3); // 2 + 1 units over 2 products
    await expect(cart(page).getByRole('listitem')).toHaveCount(2);
    await expectCartLine(page, 'Ethiopia Yirgacheffe', 2, '$36.00');
    await expectCartLine(page, 'Chamomile', 1, '$8.00');
  });

  test('the cart cannot hold more units than are in stock', async ({ page }) => {
    // House Espresso Blend has a stock of 3.
    await addToCartButton(page, 'House Espresso Blend').click();
    await addToCartButton(page, 'House Espresso Blend').click();
    await addToCartButton(page, 'House Espresso Blend').click();

    await expectCartCount(page, 3);
    await expectCartLine(page, 'House Espresso Blend', 3, '$75.00');
    // Cart holds every unit in stock -> both add and increase are disabled.
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeDisabled();
    await expect(
      cart(page).getByRole('button', { name: 'Increase quantity of House Espresso Blend' }),
    ).toBeDisabled();

    // Decreasing frees a unit, which re-enables both buttons.
    await cart(page)
      .getByRole('button', { name: 'Decrease quantity of House Espresso Blend' })
      .click();
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeEnabled();
    await expect(
      cart(page).getByRole('button', { name: 'Increase quantity of House Espresso Blend' }),
    ).toBeEnabled();
  });

  test('the increase button is capped at the stock count too', async ({ page }) => {
    // Pour-Over Kettle has a stock of 2.
    await addToCartButton(page, 'Pour-Over Kettle').click();
    await cart(page).getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' }).click();

    await expectCartCount(page, 2);
    await expectCartLine(page, 'Pour-Over Kettle', 2, '$90.00');
    await expect(
      cart(page).getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' }),
    ).toBeDisabled();
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();

    // An out-of-stock product can never be added.
    await expect(addToCartButton(page, 'Earl Grey')).toBeDisabled();
  });

  test('decreasing a line with quantity 1 removes the line', async ({ page }) => {
    await addToCartButton(page, 'Chamomile').click();
    await expectCartLine(page, 'Chamomile', 1, '$8.00');

    await cart(page).getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();

    await expect(cart(page).getByRole('listitem')).toHaveCount(0);
    await expect(emptyCartMessage(page)).toBeVisible();
    await expectCartCount(page, 0);
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('decreasing a line with quantity above 1 only lowers the quantity', async ({ page }) => {
    await addToCartButton(page, 'Chamomile').click();
    await addToCartButton(page, 'Chamomile').click();
    await addToCartButton(page, 'Ethiopia Yirgacheffe').click();

    await cart(page).getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();

    await expect(cart(page).getByRole('listitem')).toHaveCount(2);
    await expectCartLine(page, 'Chamomile', 1, '$8.00');
    await expectCartLine(page, 'Ethiopia Yirgacheffe', 1, '$18.00');
    await expectCartCount(page, 2);
  });

  test('Remove deletes only that product line', async ({ page }) => {
    await addToCartButton(page, 'Ethiopia Yirgacheffe').click();
    await addToCartButton(page, 'Ethiopia Yirgacheffe').click();
    await addToCartButton(page, 'Chamomile').click();

    await cart(page).getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }).click();

    await expect(cart(page).getByRole('listitem')).toHaveCount(1);
    await expect(cart(page).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' })).toHaveCount(0);
    await expectCartLine(page, 'Chamomile', 1, '$8.00');
    await expectCartCount(page, 1);
    await expectTotals(page, { subtotal: '$8.00', shipping: '$5.00', total: '$13.00' });

    await cart(page).getByRole('button', { name: 'Remove Chamomile' }).click();
    await expect(emptyCartMessage(page)).toBeVisible();
    await expectCartCount(page, 0);
  });

  test('the cart survives a page reload but the promo code does not', async ({ page }) => {
    await addToCartButton(page, 'Ethiopia Yirgacheffe').click();
    await addToCartButton(page, 'Ethiopia Yirgacheffe').click();
    await addToCartButton(page, 'Chamomile').click();
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$44.00',
      discount: '-$4.40',
      shipping: '$5.00',
      total: '$44.60',
    });

    await page.reload();

    // Cart contents survive.
    await expectCartCount(page, 3);
    await expect(cart(page).getByRole('listitem')).toHaveCount(2);
    await expectCartLine(page, 'Ethiopia Yirgacheffe', 2, '$36.00');
    await expectCartLine(page, 'Chamomile', 1, '$8.00');
    await expect(checkoutButton(page)).toBeEnabled();

    // The promo code does not.
    await expect(promoStatus(page)).not.toContainText('SAVE10');
    await expect(promoInput(page)).toHaveValue('');
    await expectTotals(page, { subtotal: '$44.00', shipping: '$5.00', total: '$49.00' });
  });
});
