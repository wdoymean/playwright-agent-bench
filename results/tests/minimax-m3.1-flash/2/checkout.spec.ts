import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartCount,
  cartQuantity,
  checkoutRegion,
  confirmationRegion,
  confirmedOrderNumber,
  confirmedOrderTotal,
  fillCheckout,
  goToCheckout,
  openShop,
} from './helpers';

const VALID = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  address: '1 Analytical Engine Way',
};

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test('checkout shows the total of the cart', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  await expect(page.getByTestId('checkout-total')).toHaveText('$20.00');
});

test('checkout shows the total including discount and shipping', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe');
  await addToCart(page, 'Ethiopia Yirgacheffe');
  await addToCart(page, 'Ethiopia Yirgacheffe'); // $54.00
  await applyPromo(page, 'SAVE10');
  await goToCheckout(page);

  await expect(page.getByTestId('checkout-total')).toHaveText('$53.60');
});

test('an order with empty fields shows an error for every field and is not placed', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(page.locator('#name-error')).toHaveText('Name is required');
  await expect(page.locator('#email-error')).toHaveText('Email is required');
  await expect(page.locator('#address-error')).toHaveText('Address is required');
  await expect(confirmationRegion(page)).toBeHidden();
  await expect(checkoutRegion(page)).toBeVisible();
});

test('a name of only whitespace counts as empty', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  await fillCheckout(page, { name: '   ', email: VALID.email, address: VALID.address });
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(page.locator('#name-error')).toHaveText('Name is required');
  await expect(confirmationRegion(page)).toBeHidden();
});

test('an email that is not name@domain.tld is rejected', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  for (const email of ['plainaddress', '@no-local.com', 'no-at-sign.com', 'a@b', 'spaces in@mail.com']) {
    await fillCheckout(page, { name: VALID.name, email, address: VALID.address });
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');
    await expect(page.locator('#name-error')).toHaveText('');
    await expect(page.locator('#address-error')).toHaveText('');
    await expect(confirmationRegion(page)).toBeHidden();
  }
});

test('a valid order is placed and confirmed', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  await fillCheckout(page, VALID);
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(confirmationRegion(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Thank you, Ada Lovelace!' })).toBeVisible();
  await expect(confirmedOrderTotal(page)).toHaveText('Order total: $20.00');
  await expect(confirmedOrderNumber(page)).toHaveText(/^Order number: BB-\d{5}$/);
});

test('the confirmed order total includes discount and shipping', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe');
  await addToCart(page, 'Ethiopia Yirgacheffe');
  await addToCart(page, 'Ethiopia Yirgacheffe'); // $54.00
  await applyPromo(page, 'SAVE10');
  await goToCheckout(page);

  await fillCheckout(page, VALID);
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(confirmedOrderTotal(page)).toHaveText('Order total: $53.60');
});

test('the cart is empty after an order has been placed', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  await fillCheckout(page, VALID);
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(confirmationRegion(page)).toBeVisible();
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();
});

test('continue shopping returns to the shop', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  await fillCheckout(page, VALID);
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(confirmationRegion(page)).toBeVisible();

  await page.getByRole('button', { name: 'Continue shopping' }).click();

  await expect(confirmationRegion(page)).toBeHidden();
  await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
  await expect(cartCount(page)).toHaveText('Cart (0)');
});

test('back to cart returns to the shop without placing an order', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await goToCheckout(page);

  await page.getByRole('button', { name: 'Back to cart' }).click();

  await expect(checkoutRegion(page)).toBeHidden();
  await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
  await expect(confirmationRegion(page)).toBeHidden();
  await expect(cartQuantity(page, 'Colombia Supremo')).toHaveText('1');
  await expect(cartCount(page)).toHaveText('Cart (1)');
});
