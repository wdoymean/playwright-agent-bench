import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartCount,
  cartLines,
  checkoutButton,
  checkoutRegion,
  confirmationLine,
  confirmationRegion,
  emptyCartNotice,
  fillCheckoutForm,
  gotoShop,
  placeOrder,
  productList,
  totalsRow,
  totalsValue,
} from './helpers';

const VALID = { name: 'Ada Lovelace', email: 'ada@example.com', address: '1 Analytical Way' };

test.beforeEach(async ({ page }) => {
  await gotoShop(page);
});

test('Checkout opens the checkout page with the order total, and "Back to cart" returns', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');
  await checkoutButton(page).click();

  const checkout = checkoutRegion(page);
  await expect(checkout).toBeVisible();
  await expect(checkout.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  await expect(checkout.getByText('Order total: $20.00')).toBeVisible();
  await expect(checkout.getByRole('textbox', { name: 'Name' })).toBeVisible();
  await expect(checkout.getByRole('textbox', { name: 'Email' })).toBeVisible();
  await expect(checkout.getByRole('textbox', { name: 'Address' })).toBeVisible();
  await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();

  await checkout.getByRole('button', { name: 'Back to cart' }).click();

  await expect(checkoutRegion(page)).toHaveCount(0);
  await expect(productList(page)).toBeVisible();
  await expect(cartCount(page)).toHaveText('Cart (1)');
  await expect(totalsValue(page, 'Total')).toHaveText('$20.00');
  await expect(confirmationRegion(page)).toHaveCount(0);
});

test('the checkout total includes the discount and shipping', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');
  await expect(totalsRow(page, 'Discount')).toBeVisible();
  await expect(totalsValue(page, 'Total')).toHaveText('$53.60');

  await checkoutButton(page).click();
  await expect(checkoutRegion(page).getByText('Order total: $53.60')).toBeVisible();
});

test('the checkout total reflects free shipping', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 2);
  await expect(totalsValue(page, 'Shipping')).toHaveText('Free');

  await checkoutButton(page).click();
  await expect(checkoutRegion(page).getByText('Order total: $50.00')).toBeVisible();
});

test('pressing Place order with an empty form shows one error per field and places no order', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');
  await checkoutButton(page).click();
  await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();

  const checkout = checkoutRegion(page);
  await expect(checkout.getByText('Name is required')).toBeVisible();
  await expect(checkout.getByText('Email is required')).toBeVisible();
  await expect(checkout.getByText('Address is required')).toBeVisible();
  await expect(confirmationRegion(page)).toHaveCount(0);
  await expect(cartCount(page)).toHaveText('Cart (1)');
});

test('a missing name shows only "Name is required"', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await checkoutButton(page).click();
  await fillCheckoutForm(page, { email: VALID.email, address: VALID.address });
  await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();

  const checkout = checkoutRegion(page);
  await expect(checkout.getByText('Name is required')).toBeVisible();
  await expect(checkout.getByText('Email is required')).toHaveCount(0);
  await expect(checkout.getByText('Address is required')).toHaveCount(0);
  await expect(confirmationRegion(page)).toHaveCount(0);
});

test('a missing email shows only "Email is required"', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await checkoutButton(page).click();
  await fillCheckoutForm(page, { name: VALID.name, address: VALID.address });
  await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();

  const checkout = checkoutRegion(page);
  await expect(checkout.getByText('Email is required')).toBeVisible();
  await expect(checkout.getByText('Name is required')).toHaveCount(0);
  await expect(checkout.getByText('Address is required')).toHaveCount(0);
  await expect(confirmationRegion(page)).toHaveCount(0);
});

test('an email address that does not look like name@domain.tld is rejected', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await checkoutButton(page).click();

  for (const email of ['ada', 'ada@example', 'ada.example.com', 'ada@example.']) {
    await fillCheckoutForm(page, { name: VALID.name, email, address: VALID.address });
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();

    await expect(checkoutRegion(page).getByText('Enter a valid email address')).toBeVisible();
    await expect(checkoutRegion(page).getByText('Email is required')).toHaveCount(0);
    await expect(confirmationRegion(page)).toHaveCount(0);
  }

  await expect(cartCount(page)).toHaveText('Cart (1)');
  await expect(checkoutRegion(page)).toBeVisible();
});

test('a missing address shows only "Address is required"', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await checkoutButton(page).click();
  await fillCheckoutForm(page, { name: VALID.name, email: VALID.email });
  await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();

  const checkout = checkoutRegion(page);
  await expect(checkout.getByText('Address is required')).toBeVisible();
  await expect(checkout.getByText('Name is required')).toHaveCount(0);
  await expect(checkout.getByText('Email is required')).toHaveCount(0);
  await expect(confirmationRegion(page)).toHaveCount(0);
});

test('a valid order shows the confirmation page and empties the cart', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');
  await placeOrder(page, VALID);

  const confirmation = confirmationRegion(page);
  await expect(confirmation).toBeVisible();
  await expect(
    confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!', level: 2 }),
  ).toBeVisible();
  await expect(confirmationLine(page, 'Order total:')).toHaveText('Order total: $53.60');
  await expect(confirmationLine(page, 'Order number:')).toHaveText(/^Order number: BB-\d{5}$/);

  // The cart is empty after the order was placed.
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
  await expect(emptyCartNotice(page)).toBeVisible();
  await expect(checkoutButton(page)).toBeDisabled();
  await expect(totalsValue(page, 'Total')).toHaveText('$0.00');
});

test('the confirmation total matches the cart total for a plain order with a real-world email', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await placeOrder(page, {
    name: 'Grace Hopper',
    email: 'grace.hopper+shop@mail.example.co.uk',
    address: '2 Compiler Court',
  });

  const confirmation = confirmationRegion(page);
  await expect(
    confirmation.getByRole('heading', { name: 'Thank you, Grace Hopper!' }),
  ).toBeVisible();
  await expect(confirmationLine(page, 'Order total:')).toHaveText('Order total: $35.00');
  await expect(confirmationLine(page, 'Order number:')).toHaveText(/^Order number: BB-\d{5}$/);
});

test('"Continue shopping" returns to the shop with an empty cart', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await placeOrder(page, VALID);

  await confirmationRegion(page).getByRole('button', { name: 'Continue shopping' }).click();

  await expect(confirmationRegion(page)).toHaveCount(0);
  await expect(productList(page)).toBeVisible();
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
  await expect(emptyCartNotice(page)).toBeVisible();
  await expect(checkoutButton(page)).toBeDisabled();

  // The emptied cart stays empty after a reload.
  await page.reload();
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
});
