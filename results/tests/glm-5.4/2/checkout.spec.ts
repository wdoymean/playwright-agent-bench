import { test, expect, type Page } from '@playwright/test';
import {
  addProducts,
  addressInput,
  applyPromo,
  backToCartButton,
  cartCount,
  cartEmptyMessage,
  cartLine,
  checkoutButton,
  checkoutRegion,
  confirmationRegion,
  continueShoppingButton,
  emailInput,
  expectFieldErrors,
  expectOrderNotPlaced,
  fillCheckoutForm,
  nameInput,
  openShop,
  placeOrderButton,
  productsList,
  quantityOf,
  total,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

/** Opens the checkout page with a cart of 2 x Colombia Supremo and SAVE10 applied: total $32.00. */
async function openCheckoutWithDiscount(page: Page): Promise<string> {
  await addProducts(page, 'Colombia Supremo', 2); // $30.00
  await applyPromo(page, 'SAVE10'); // -$3.00
  await expect(total(page)).toHaveText('$32.00'); // $30.00 - $3.00 + $5.00 shipping
  const cartTotal = (await total(page).textContent())!;
  await checkoutButton(page).click();
  await expect(checkoutRegion(page)).toBeVisible();
  return cartTotal;
}

test.describe('Checkout page', () => {
  test('opens with the cart order total and the order form', async ({ page }) => {
    const cartTotal = await openCheckoutWithDiscount(page);

    const checkout = checkoutRegion(page);
    await expect(checkout.getByRole('heading', { name: 'Checkout', exact: true })).toBeVisible();
    await expect(checkout.getByText(`Order total: ${cartTotal}`, { exact: true })).toBeVisible();
    await expect(checkout.getByText('Order total: $32.00', { exact: true })).toBeVisible();
    await expect(nameInput(page)).toBeVisible();
    await expect(emailInput(page)).toBeVisible();
    await expect(addressInput(page)).toBeVisible();
    await expect(placeOrderButton(page)).toBeVisible();
    await expect(backToCartButton(page)).toBeVisible();
  });

  test('the order total includes discount and shipping', async ({ page }) => {
    await addProducts(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10'); // -$5.40
    await expect(total(page)).toHaveText('$53.60');
    await checkoutButton(page).click();
    await expect(checkoutRegion(page).getByText('Order total: $53.60', { exact: true })).toBeVisible();
  });

  test('Back to cart returns to the shop with the cart intact', async ({ page }) => {
    await openCheckoutWithDiscount(page);
    await backToCartButton(page).click();
    await expect(checkoutRegion(page)).toBeHidden();
    await expect(productsList(page)).toBeVisible();
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
    await expect(total(page)).toHaveText('$32.00');
    await expect(checkoutButton(page)).toBeEnabled();
  });
});

test.describe('Checkout validation', () => {
  test.beforeEach(async ({ page }) => {
    await addProducts(page, 'Chamomile');
    await checkoutButton(page).click();
    await expect(checkoutRegion(page)).toBeVisible();
  });

  test('errors only appear once Place order is pressed', async ({ page }) => {
    await expectFieldErrors(page, {});
    await expect(nameInput(page)).toHaveValue('');
    await expect(emailInput(page)).toHaveValue('');
    await expect(addressInput(page)).toHaveValue('');
  });

  test('every empty field shows its own error and the order is not placed', async ({ page }) => {
    await placeOrderButton(page).click();
    await expectFieldErrors(page, {
      name: 'Name is required',
      email: 'Email is required',
      address: 'Address is required',
    });
    await expectOrderNotPlaced(page);
  });

  test('empty name: "Name is required"', async ({ page }) => {
    await fillCheckoutForm(page, { name: '', email: 'alice@example.com', address: '1 Main St' });
    await placeOrderButton(page).click();
    await expectFieldErrors(page, { name: 'Name is required' });
    await expectOrderNotPlaced(page);
  });

  test('empty email: "Email is required"', async ({ page }) => {
    await fillCheckoutForm(page, { name: 'Alice', email: '', address: '1 Main St' });
    await placeOrderButton(page).click();
    await expectFieldErrors(page, { email: 'Email is required' });
    await expectOrderNotPlaced(page);
  });

  test('empty address: "Address is required"', async ({ page }) => {
    await fillCheckoutForm(page, { name: 'Alice', email: 'alice@example.com', address: '' });
    await placeOrderButton(page).click();
    await expectFieldErrors(page, { address: 'Address is required' });
    await expectOrderNotPlaced(page);
  });

  test('malformed email: "Enter a valid email address"', async ({ page }) => {
    for (const badEmail of ['alice', 'alice@example', 'alice.example.com', 'alice @example.com', 'a@b']) {
      await fillCheckoutForm(page, { name: 'Alice', email: badEmail, address: '1 Main St' });
      await placeOrderButton(page).click();
      await expectFieldErrors(page, { email: 'Enter a valid email address' });
      await expectOrderNotPlaced(page);
    }
  });

  test('a corrected form places the order', async ({ page }) => {
    await placeOrderButton(page).click();
    await expectFieldErrors(page, {
      name: 'Name is required',
      email: 'Email is required',
      address: 'Address is required',
    });
    await fillCheckoutForm(page, { name: 'Alice', email: 'alice@example.com', address: '1 Main St' });
    await placeOrderButton(page).click();
    await expect(checkoutRegion(page)).toBeHidden();
    await expect(confirmationRegion(page)).toBeVisible();
  });
});

test.describe('Placing an order', () => {
  test('shows the confirmation with name, order total and order number, and empties the cart', async ({ page }) => {
    const cartTotal = await openCheckoutWithDiscount(page);
    await fillCheckoutForm(page, { name: 'Alice Johnson', email: 'alice@example.com', address: '1 Main St' });
    await placeOrderButton(page).click();

    const confirmation = confirmationRegion(page);
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Alice Johnson!', exact: true })).toBeVisible();
    await expect(confirmation.getByText(`Order total: ${cartTotal}`, { exact: true })).toBeVisible();
    await expect(confirmation.getByText('Order total: $32.00', { exact: true })).toBeVisible();
    await expect(confirmation.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();

    // The cart is empty after the order
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();

    // Continue shopping returns to the shop
    await continueShoppingButton(page).click();
    await expect(confirmation).toBeHidden();
    await expect(productsList(page)).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('confirmation reflects a cart without discount as well', async ({ page }) => {
    await addProducts(page, 'Pour-Over Kettle'); // $45.00 + $5.00 shipping
    await expect(total(page)).toHaveText('$50.00');
    await checkoutButton(page).click();
    await fillCheckoutForm(page, { name: 'Bob', email: 'bob@brew.org', address: '2 Side Rd' });
    await placeOrderButton(page).click();

    const confirmation = confirmationRegion(page);
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Bob!', exact: true })).toBeVisible();
    await expect(confirmation.getByText('Order total: $50.00', { exact: true })).toBeVisible();
    await expect(confirmation.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('a new order after the previous one starts from an empty cart', async ({ page }) => {
    await addProducts(page, 'Chamomile');
    await checkoutButton(page).click();
    await fillCheckoutForm(page, { name: 'Cara', email: 'cara@example.com', address: '3 High St' });
    await placeOrderButton(page).click();
    await expect(confirmationRegion(page)).toBeVisible();
    await continueShoppingButton(page).click();

    await addProducts(page, 'Colombia Supremo');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cartLine(page, 'Chamomile')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
  });
});
