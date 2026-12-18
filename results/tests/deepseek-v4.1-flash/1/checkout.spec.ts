import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartItems,
  cartPanel,
  catalogRegion,
  checkoutButton,
  checkoutPage,
  confirmationPage,
  expectCartCount,
  expectTotals,
  fillCheckoutForm,
  openCheckout,
  placeOrder,
  productsList,
  quantityOf,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('Checkout opens the checkout page with the cart total (shipping included)', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');
  await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });

  await openCheckout(page);

  await expect(checkoutPage(page).getByText('Order total: $20.00')).toBeVisible();
  await expect(checkoutPage(page).getByRole('textbox', { name: 'Name' })).toBeVisible();
  await expect(checkoutPage(page).getByRole('textbox', { name: 'Email' })).toBeVisible();
  await expect(checkoutPage(page).getByRole('textbox', { name: 'Address' })).toBeVisible();
  await expect(checkoutPage(page).getByRole('button', { name: 'Place order' })).toBeVisible();
});

test('the checkout order total includes the discount and shipping', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');
  await expectTotals(page, {
    subtotal: '$54.00',
    discount: '-$5.40',
    shipping: '$5.00',
    total: '$53.60',
  });

  await openCheckout(page);

  await expect(checkoutPage(page).getByText('Order total: $53.60')).toBeVisible();
});

test('Back to cart returns to the shop with the cart intact', async ({ page }) => {
  await addToCart(page, 'Sencha Green Tea', 2);
  await openCheckout(page);

  await checkoutPage(page).getByRole('button', { name: 'Back to cart' }).click();

  await expect(checkoutPage(page)).toBeHidden();
  await expect(catalogRegion(page)).toBeVisible();
  await expectCartCount(page, 2);
  await expect(quantityOf(page, 'Sencha Green Tea')).toHaveText('2');
});

test('placing an order with empty fields shows one error per field and places nothing', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');
  await openCheckout(page);
  await placeOrder(page);

  const checkout = checkoutPage(page);
  await expect(checkout.getByText('Name is required')).toBeVisible();
  await expect(checkout.getByText('Email is required')).toBeVisible();
  await expect(checkout.getByText('Enter a valid email address')).toHaveCount(0);
  await expect(checkout.getByText('Address is required')).toBeVisible();

  await expect(confirmationPage(page)).toBeHidden();
  await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();
});

test('a malformed email address is rejected', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await openCheckout(page);

  const checkout = checkoutPage(page);
  for (const email of ['nope', 'ada@example', 'ada.example.com', 'ada@example.']) {
    await fillCheckoutForm(page, { name: 'Ada Lovelace', email, address: '1 Main St' });
    await placeOrder(page);

    await expect(checkout.getByText('Enter a valid email address')).toBeVisible();
    await expect(checkout.getByText('Email is required')).toHaveCount(0);
    await expect(checkout.getByText('Name is required')).toHaveCount(0);
    await expect(checkout.getByText('Address is required')).toHaveCount(0);
    await expect(confirmationPage(page)).toBeHidden();
  }
});

test('a missing name or address is reported individually', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await openCheckout(page);

  const checkout = checkoutPage(page);

  await fillCheckoutForm(page, { name: '', email: 'ada@example.com', address: '1 Main St' });
  await placeOrder(page);
  await expect(checkout.getByText('Name is required')).toBeVisible();
  await expect(checkout.getByText('Email is required')).toHaveCount(0);
  await expect(checkout.getByText('Enter a valid email address')).toHaveCount(0);
  await expect(checkout.getByText('Address is required')).toHaveCount(0);

  await fillCheckoutForm(page, { name: 'Ada Lovelace', email: 'ada@example.com', address: '' });
  await placeOrder(page);
  await expect(checkout.getByText('Address is required')).toBeVisible();
  await expect(checkout.getByText('Name is required')).toHaveCount(0);
  await expect(checkout.getByText('Email is required')).toHaveCount(0);

  await expect(confirmationPage(page)).toBeHidden();
});

test('a valid order shows the confirmation page and empties the cart', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');
  await openCheckout(page);

  await fillCheckoutForm(page, {
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    address: '1 Main St, London',
  });
  await placeOrder(page);

  const confirmation = confirmationPage(page);
  await expect(confirmation).toBeVisible();
  await expect(
    confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!' }),
  ).toBeVisible();
  await expect(confirmation.getByText('Order total: $53.60')).toBeVisible();
  await expect(confirmation.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
  await expect(checkoutPage(page)).toBeHidden();

  await confirmation.getByRole('button', { name: 'Continue shopping' }).click();

  await expect(confirmation).toBeHidden();
  await expect(catalogRegion(page)).toBeVisible();
  await expect(productsList(page).getByRole('listitem')).toHaveCount(8);
  await expectCartCount(page, 0);
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(0);
  await expect(cartPanel(page).getByText('Your cart is empty')).toBeVisible();
  await expect(checkoutButton(page)).toBeDisabled();
});
