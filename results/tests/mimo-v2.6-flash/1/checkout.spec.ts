import { test, expect } from '@playwright/test';
import {
  addUnits,
  applyPromo,
  cart,
  catalog,
  checkoutButton,
  checkoutView,
  confirmationView,
  expectCartCount,
  promoStatus,
  readTotals,
} from './helpers';

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  async function openCheckout(page: import('@playwright/test').Page) {
    await checkoutButton(page).click();
    await expect(checkoutView(page)).toBeVisible();
  }

  test('checkout shows the order total and the form fields', async ({ page }) => {
    await addUnits(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');

    const cartTotal = (await readTotals(page)).Total;
    await openCheckout(page);

    await expect(checkoutView(page).getByRole('heading', { name: 'Checkout' })).toBeVisible();
    // The order total is the cart total, discount and shipping included.
    await expect(checkoutView(page)).toContainText(`Order total: ${cartTotal}`);
    expect(cartTotal).toBe('$53.60');

    await expect(checkoutView(page).getByLabel('Name')).toBeVisible();
    await expect(checkoutView(page).getByLabel('Email')).toBeVisible();
    await expect(checkoutView(page).getByLabel('Address')).toBeVisible();
    await expect(checkoutView(page).getByRole('button', { name: 'Place order' })).toBeVisible();
    await expect(checkoutView(page).getByRole('button', { name: 'Back to cart' })).toBeVisible();
  });

  test('"Back to cart" returns to the shop', async ({ page }) => {
    await addUnits(page, 'Chamomile', 1);
    await openCheckout(page);

    await checkoutView(page).getByRole('button', { name: 'Back to cart' }).click();

    await expect(checkoutView(page)).toBeHidden();
    await expect(catalog(page)).toBeVisible();
    await expect(catalog(page).getByRole('listitem', { name: 'Chamomile' })).toBeVisible();
    await expectCartCount(page, 1);
  });

  test('validation happens on pressing Place order, not before', async ({ page }) => {
    await addUnits(page, 'Chamomile', 1);
    await openCheckout(page);

    // Nothing is invalid until the button is pressed.
    await expect(checkoutView(page).getByText('Name is required')).toHaveCount(0);
    await expect(checkoutView(page).getByText('Email is required')).toHaveCount(0);
    await expect(checkoutView(page).getByText('Address is required')).toHaveCount(0);
    await expect(confirmationView(page)).toHaveCount(0);
  });

  test('each empty field shows its own error and the order is not placed', async ({ page }) => {
    await addUnits(page, 'Chamomile', 1);
    await openCheckout(page);

    await checkoutView(page).getByRole('button', { name: 'Place order' }).click();

    await expect(checkoutView(page).getByText('Name is required')).toBeVisible();
    await expect(checkoutView(page).getByText('Email is required')).toBeVisible();
    await expect(checkoutView(page).getByText('Address is required')).toBeVisible();
    // An empty email is "required", not a format error.
    await expect(checkoutView(page).getByText('Enter a valid email address')).toHaveCount(0);

    // No confirmation, cart untouched.
    await expect(confirmationView(page)).toHaveCount(0);
    await expectCartCount(page, 1);
    await expect(cart(page).getByRole('listitem', { name: 'Chamomile' })).toBeVisible();
  });

  test('a single invalid email shows only the email format error', async ({ page }) => {
    await addUnits(page, 'Chamomile', 1);
    await openCheckout(page);

    await checkoutView(page).getByLabel('Name').fill('Ada Lovelace');
    await checkoutView(page).getByLabel('Email').fill('not-an-email');
    await checkoutView(page).getByLabel('Address').fill('12 Lambda Street');
    await checkoutView(page).getByRole('button', { name: 'Place order' }).click();

    await expect(checkoutView(page).getByText('Enter a valid email address')).toBeVisible();
    await expect(checkoutView(page).getByText('Name is required')).toHaveCount(0);
    await expect(checkoutView(page).getByText('Address is required')).toHaveCount(0);
    await expect(confirmationView(page)).toHaveCount(0);
    await expectCartCount(page, 1);

    // Emails without a domain.tld part are rejected too.
    await checkoutView(page).getByLabel('Email').fill('ada@localhost');
    await checkoutView(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkoutView(page).getByText('Enter a valid email address')).toBeVisible();
    await expect(confirmationView(page)).toHaveCount(0);
  });

  test('a partially empty form only reports the missing fields', async ({ page }) => {
    await addUnits(page, 'Chamomile', 1);
    await openCheckout(page);

    await checkoutView(page).getByLabel('Email').fill('ada@example.com');
    await checkoutView(page).getByLabel('Address').fill('12 Lambda Street');
    await checkoutView(page).getByRole('button', { name: 'Place order' }).click();

    await expect(checkoutView(page).getByText('Name is required')).toBeVisible();
    await expect(checkoutView(page).getByText('Email is required')).toHaveCount(0);
    await expect(checkoutView(page).getByText('Address is required')).toHaveCount(0);
    await expect(confirmationView(page)).toHaveCount(0);
  });

  test('a valid order is placed, confirmed and empties the cart', async ({ page }) => {
    // 3 x Ethiopia Yirgacheffe + SAVE10 -> Order total $53.60 (see SPEC example).
    await addUnits(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expectCartCount(page, 3);

    await openCheckout(page);
    const orderTotal = (await readTotals(page)).Total;

    await checkoutView(page).getByLabel('Name').fill('Ada Lovelace');
    await checkoutView(page).getByLabel('Email').fill('ada@example.com');
    await checkoutView(page).getByLabel('Address').fill('12 Lambda Street');
    await checkoutView(page).getByRole('button', { name: 'Place order' }).click();

    // Confirmation page.
    const confirmation = confirmationView(page);
    await expect(confirmation).toBeVisible();
    await expect(checkoutView(page)).toBeHidden();
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!' })).toBeVisible();
    await expect(confirmation).toContainText(`Order total: ${orderTotal}`);
    expect(orderTotal).toBe('$53.60');

    // Order number in the form BB-12345.
    const text = await confirmation.innerText();
    expect(text).toMatch(/Order number: BB-\d{5}/);

    // The cart is emptied.
    await expectCartCount(page, 0);
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();

    // "Continue shopping" returns to the shop.
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).toBeHidden();
    await expect(catalog(page)).toBeVisible();
    await expect(catalog(page).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' })).toBeVisible();
    await expectCartCount(page, 0);
  });

  test('a second order can be placed after the first one', async ({ page }) => {
    await addUnits(page, 'Ceramic Dripper', 1);
    await openCheckout(page);
    await checkoutView(page).getByLabel('Name').fill('Grace Hopper');
    await checkoutView(page).getByLabel('Email').fill('grace@example.com');
    await checkoutView(page).getByLabel('Address').fill('1 Compiler Way');
    await checkoutView(page).getByRole('button', { name: 'Place order' }).click();

    const confirmation = confirmationView(page);
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Grace Hopper!' })).toBeVisible();
    await expect(confirmation).toContainText('Order total: $27.00'); // $22.00 + $5.00 shipping

    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();

    await addUnits(page, 'Ceramic Dripper', 1);
    await expectCartCount(page, 1);
    await checkoutButton(page).click();
    await expect(checkoutView(page)).toBeVisible();
    await expect(checkoutView(page)).toContainText('Order total: $27.00');
  });
});
