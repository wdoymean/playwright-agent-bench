import { expect, test, type Page } from '@playwright/test';
import {
  addToCart,
  addressError,
  addressField,
  applyPromo,
  cartCount,
  cartEmptyMessage,
  checkoutButton,
  checkoutRegion,
  confirmationRegion,
  emailError,
  emailField,
  expectTotals,
  nameError,
  nameField,
  placeOrderButton,
  productHeadings,
} from './helpers';

interface OrderForm {
  name?: string;
  email?: string;
  address?: string;
}

/** Fills the given checkout fields (all empty by default) and presses "Place order". */
async function placeOrderWith(page: Page, data: OrderForm = {}): Promise<void> {
  if (data.name !== undefined) await nameField(page).fill(data.name);
  if (data.email !== undefined) await emailField(page).fill(data.email);
  if (data.address !== undefined) await addressField(page).fill(data.address);
  await placeOrderButton(page).click();
}

async function openCheckoutWith(page: Page, items: [string, number][], promo?: string): Promise<void> {
  await page.goto('/');
  for (const [name, qty] of items) {
    await addToCart(page, name, qty);
  }
  if (promo) {
    await applyPromo(page, promo);
  }
  await checkoutButton(page).click();
}

test.describe('Checkout page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Checkout is disabled with an empty cart', async ({ page }) => {
    await expect(checkoutButton(page)).toBeDisabled();
    await expect(checkoutRegion(page)).toBeHidden();
  });

  test('Checkout opens the checkout page with the order total and the order form', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00 + $5.00 = $35.00
    await checkoutButton(page).click();

    await expect(checkoutRegion(page)).toBeVisible();
    await expect(checkoutRegion(page).getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(checkoutRegion(page).getByText('Order total: $35.00')).toBeVisible();
    await expect(nameField(page)).toBeVisible();
    await expect(emailField(page)).toBeVisible();
    await expect(addressField(page)).toBeVisible();
    await expect(placeOrderButton(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to cart' })).toBeVisible();

    // No validation message is shown before "Place order" is pressed.
    for (const error of [nameError(page), emailError(page), addressError(page)]) {
      await expect(error).toHaveText('');
    }
    await expect(confirmationRegion(page)).toBeHidden();
  });

  const cases: { title: string; items: [string, number][]; promo?: string; total: string }[] = [
    { title: '1 x Colombia Supremo -> $20.00', items: [['Colombia Supremo', 1]], total: '$20.00' },
    { title: '2 x House Espresso Blend (free shipping) -> $50.00', items: [['House Espresso Blend', 2]], total: '$50.00' },
    {
      title: '3 x Ethiopia Yirgacheffe with SAVE10 -> $53.60',
      items: [['Ethiopia Yirgacheffe', 3]],
      promo: 'SAVE10',
      total: '$53.60',
    },
  ];

  for (const { title, items, promo, total } of cases) {
    test(`the order total on the checkout page is the cart total including discount and shipping: ${title}`, async ({
      page,
    }) => {
      await openCheckoutWith(page, items, promo);
      await expect(checkoutRegion(page).getByText(`Order total: ${total}`)).toBeVisible();
    });
  }

  test('Back to cart returns to the shop with the cart intact', async ({ page }) => {
    await addToCart(page, 'Sencha Green Tea');
    await checkoutButton(page).click();
    await expect(checkoutRegion(page)).toBeVisible();

    await page.getByRole('button', { name: 'Back to cart' }).click();

    await expect(checkoutRegion(page)).toBeHidden();
    await expect(productHeadings(page)).toHaveCount(8);
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cartEmptyMessage(page)).toBeHidden();
    await expectTotals(page, { subtotal: '$12.00', discount: null, shipping: '$5.00', total: '$17.00' });
  });
});

test.describe('Checkout validation', () => {
  test.beforeEach(async ({ page }) => {
    await openCheckoutWith(page, [['Colombia Supremo', 1]]);
  });

  test('pressing Place order with every field empty shows each error and does not place the order', async ({
    page,
  }) => {
    await placeOrderWith(page, {});

    await expect(nameError(page)).toHaveText('Name is required');
    await expect(emailError(page)).toHaveText('Email is required');
    await expect(addressError(page)).toHaveText('Address is required');
    await expect(nameError(page)).toBeVisible();
    await expect(emailError(page)).toBeVisible();
    await expect(addressError(page)).toBeVisible();

    // Still on the checkout page, nothing was confirmed, cart untouched.
    await expect(checkoutRegion(page)).toBeVisible();
    await expect(confirmationRegion(page)).toBeHidden();
    await expect(cartCount(page)).toHaveText('Cart (1)');
  });

  test('an empty Name shows "Name is required" only', async ({ page }) => {
    await placeOrderWith(page, { email: 'ada@example.com', address: '1 Main Street' });

    await expect(nameError(page)).toHaveText('Name is required');
    await expect(emailError(page)).toHaveText('');
    await expect(addressError(page)).toHaveText('');
    await expect(confirmationRegion(page)).toBeHidden();
  });

  test('an empty Email shows "Email is required" only', async ({ page }) => {
    await placeOrderWith(page, { name: 'Ada Lovelace', address: '1 Main Street' });

    await expect(nameError(page)).toHaveText('');
    await expect(emailError(page)).toHaveText('Email is required');
    await expect(addressError(page)).toHaveText('');
    await expect(confirmationRegion(page)).toBeHidden();
  });

  test('an empty Address shows "Address is required" only', async ({ page }) => {
    await placeOrderWith(page, { name: 'Ada Lovelace', email: 'ada@example.com' });

    await expect(nameError(page)).toHaveText('');
    await expect(emailError(page)).toHaveText('');
    await expect(addressError(page)).toHaveText('Address is required');
    await expect(confirmationRegion(page)).toBeHidden();
  });

  test('an email that is not name@domain.tld shows "Enter a valid email address"', async ({ page }) => {
    for (const email of ['not-an-email', 'user@domain', 'user@domain.', '@domain.com', 'user name@domain.com']) {
      await placeOrderWith(page, { name: 'Ada Lovelace', email, address: '1 Main Street' });

      await expect(nameError(page)).toHaveText('');
      await expect(emailError(page)).toHaveText('Enter a valid email address');
      await expect(addressError(page)).toHaveText('');
      await expect(confirmationRegion(page)).toBeHidden();
    }
  });

  test('errors from a previous attempt are cleared when the order is placed with valid data', async ({
    page,
  }) => {
    await placeOrderWith(page, {});
    await expect(nameError(page)).toHaveText('Name is required');

    await placeOrderWith(page, { name: 'Ada Lovelace', email: 'ada@example.com', address: '1 Main Street' });

    await expect(nameError(page)).toHaveText('');
    await expect(emailError(page)).toHaveText('');
    await expect(addressError(page)).toHaveText('');
    await expect(confirmationRegion(page)).toBeVisible();
  });
});

test.describe('Order confirmation', () => {
  test('a valid order shows the thank-you heading, the order total, an order number and empties the cart', async ({
    page,
  }) => {
    await openCheckoutWith(page, [['Ethiopia Yirgacheffe', 3]], 'SAVE10'); // total $53.60
    await expect(checkoutRegion(page).getByText('Order total: $53.60')).toBeVisible();

    await placeOrderWith(page, { name: 'Ada Lovelace', email: 'ada@example.com', address: '1 Main Street' });

    const confirmation = confirmationRegion(page);
    await expect(confirmation).toBeVisible();
    await expect(checkoutRegion(page)).toBeHidden();
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!' })).toBeVisible();
    await expect(confirmation.getByText('Order total: $53.60')).toBeVisible();
    await expect(confirmation.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();

    // The cart is empty after the order.
    await expect(cartCount(page)).toHaveText('Cart (0)');

    await page.getByRole('button', { name: 'Continue shopping' }).click();

    await expect(confirmation).toBeHidden();
    await expect(productHeadings(page)).toHaveCount(8);
    await expect(cartEmptyMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
    await expectTotals(page, { subtotal: '$0.00', discount: null, shipping: '$0.00', total: '$0.00' });
  });

  test('the order total of the confirmation matches the cart total', async ({ page }) => {
    // 1 x Pour-Over Kettle ($45) + 1 x Sencha ($12) + 1 x Chamomile ($8) = $65, Free shipping.
    await openCheckoutWith(page, [['Pour-Over Kettle', 1], ['Sencha Green Tea', 1], ['Chamomile', 1]]);
    await placeOrderWith(page, { name: 'Grace Hopper', email: 'grace@navy.mil', address: '2 Harbor Road' });

    const confirmation = confirmationRegion(page);
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Grace Hopper!' })).toBeVisible();
    await expect(confirmation.getByText('Order total: $65.00')).toBeVisible();
    await expect(confirmation.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });
});
