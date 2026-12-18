import { Page, expect, test } from '@playwright/test';
import {
  addToCart,
  addressField,
  applyPromo,
  cartLine,
  cartLines,
  checkoutButton,
  checkoutPage,
  confirmationPage,
  emailField,
  expectCartCount,
  expectTotals,
  expectValidationError,
  fillCheckoutForm,
  nameField,
  placeOrderButton,
} from './helpers';

const validCustomer = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  address: '1 Analytical Engine Way, London',
};

async function goToCheckout(page: Page): Promise<void> {
  await checkoutButton(page).click();
  await expect(checkoutPage(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Checkout', () => {
  test('"Checkout" opens the checkout page with the cart total and the form', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10'); // $54.00 - $5.40 + $5.00 = $53.60

    await goToCheckout(page);

    await expect(checkoutPage(page).getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(checkoutPage(page)).toContainText('Order total: $53.60');
    await expect(nameField(page)).toBeVisible();
    await expect(emailField(page)).toBeVisible();
    await expect(addressField(page)).toBeVisible();
    await expect(placeOrderButton(page)).toBeVisible();
  });

  test('the checkout total matches the cart total (discount and shipping included)', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'SAVE10'); // -$3.00, shipping $5.00, total $32.00
    await expectTotals(page, { total: '$32.00' });

    await goToCheckout(page);

    await expect(checkoutPage(page)).toContainText('Order total: $32.00');
  });

  test('validation only runs when "Place order" is pressed', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);

    await expectValidationError(page, 'Name is required', false);
    await expectValidationError(page, 'Email is required', false);
    await expectValidationError(page, 'Address is required', false);

    await placeOrderButton(page).click();

    await expectValidationError(page, 'Name is required');
    await expectValidationError(page, 'Email is required');
    await expectValidationError(page, 'Address is required');
    await expect(confirmationPage(page)).toBeHidden();
  });

  test('an empty form shows one error per field and does not place the order', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);

    await placeOrderButton(page).click();

    await expectValidationError(page, 'Name is required');
    await expectValidationError(page, 'Email is required');
    await expectValidationError(page, 'Address is required');
    await expect(confirmationPage(page)).toBeHidden();
    await expect(cartLines(page)).toHaveCount(1);
    await expectCartCount(page, 1);
  });

  test('an empty name shows only the name error', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);
    await fillCheckoutForm(page, { email: validCustomer.email, address: validCustomer.address });

    await placeOrderButton(page).click();

    await expectValidationError(page, 'Name is required');
    await expectValidationError(page, 'Email is required', false);
    await expectValidationError(page, 'Address is required', false);
    await expect(confirmationPage(page)).toBeHidden();
  });

  test('an empty email shows only the email error', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);
    await fillCheckoutForm(page, { name: validCustomer.name, address: validCustomer.address });

    await placeOrderButton(page).click();

    await expectValidationError(page, 'Email is required');
    await expectValidationError(page, 'Enter a valid email address', false);
    await expectValidationError(page, 'Name is required', false);
    await expectValidationError(page, 'Address is required', false);
    await expect(confirmationPage(page)).toBeHidden();
  });

  test('an empty address shows only the address error', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);
    await fillCheckoutForm(page, { name: validCustomer.name, email: validCustomer.email });

    await placeOrderButton(page).click();

    await expectValidationError(page, 'Address is required');
    await expectValidationError(page, 'Name is required', false);
    await expectValidationError(page, 'Email is required', false);
    await expect(confirmationPage(page)).toBeHidden();
  });

  for (const badEmail of ['ada@example', 'ada.example.com', 'ada @example.com', 'ada@']) {
    test(`"${badEmail}" is rejected as an invalid email address`, async ({ page }) => {
      await addToCart(page, 'Chamomile');
      await goToCheckout(page);
      await fillCheckoutForm(page, {
        name: validCustomer.name,
        email: badEmail,
        address: validCustomer.address,
      });

      await placeOrderButton(page).click();

      await expectValidationError(page, 'Enter a valid email address');
      await expectValidationError(page, 'Email is required', false);
      await expect(confirmationPage(page)).toBeHidden();
      await expect(cartLines(page)).toHaveCount(1);
    });
  }

  test('a valid order shows the confirmation with name, total and order number', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10'); // total $53.60

    await goToCheckout(page);
    await fillCheckoutForm(page, validCustomer);
    await placeOrderButton(page).click();

    await expect(confirmationPage(page)).toBeVisible();
    await expect(confirmationPage(page).getByRole('heading', { name: 'Thank you, Ada Lovelace!' })).toBeVisible();
    await expect(confirmationPage(page)).toContainText('Order total: $53.60');
    await expect(confirmationPage(page)).toContainText(/Order number: BB-\d{5}\b/);
  });

  test('the confirmation heading uses the name that was entered', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);
    await fillCheckoutForm(page, { ...validCustomer, name: 'Grace Hopper' });
    await placeOrderButton(page).click();

    await expect(confirmationPage(page).getByRole('heading', { name: 'Thank you, Grace Hopper!' })).toBeVisible();
    await expect(confirmationPage(page)).toContainText('Order total: $13.00');
  });

  test('placing an order empties the cart', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);
    await fillCheckoutForm(page, validCustomer);
    await placeOrderButton(page).click();

    await expect(confirmationPage(page)).toBeVisible();
    await expectCartCount(page, 0);
    await expect(cartLines(page)).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();
    await expect(page.getByRole('complementary', { name: 'Cart' })).toContainText('Your cart is empty');

    // and the empty cart is also what a reload shows
    await page.reload();
    await expectCartCount(page, 0);
    await expect(cartLines(page)).toHaveCount(0);
  });

  test('"Continue shopping" returns to the shop', async ({ page }) => {
    await addToCart(page, 'Chamomile');
    await goToCheckout(page);
    await fillCheckoutForm(page, validCustomer);
    await placeOrderButton(page).click();

    await confirmationPage(page).getByRole('button', { name: 'Continue shopping' }).click();

    await expect(confirmationPage(page)).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Products' })).toBeVisible();
    await expect(cartLines(page)).toHaveCount(0);
  });

  test('"Back to cart" returns to the shop and keeps the cart', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await goToCheckout(page);

    await checkoutPage(page).getByRole('button', { name: 'Back to cart' }).click();

    await expect(checkoutPage(page)).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expectCartCount(page, 2);
  });
});
