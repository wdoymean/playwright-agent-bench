import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartBadge,
  checkoutButton,
  emptyCartMessage,
  expectTotals,
  lineQuantity,
  openCheckout,
  checkoutRegion,
  checkoutTotal,
  nameField,
  emailField,
  addressField,
  placeOrderButton,
  backToCartButton,
  continueShoppingButton,
  confirmationRegion,
  productHeadings,
  searchBox,
  total,
} from './helpers';

const VALID = { name: 'Ada Lovelace', email: 'ada@example.com', address: '12 Analytical Way' };

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Checkout opens the checkout page with the order total and a form', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await expect(total(page)).toHaveText('$20.00');
    await checkoutButton(page).click();

    await expect(checkoutRegion(page)).toBeVisible();
    await expect(checkoutRegion(page).getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(checkoutTotal(page)).toHaveText('$20.00');
    await expect(checkoutRegion(page).getByText('Order total: $20.00')).toBeVisible();

    // The form with Name, Email, Address and a "Place order" button.
    await expect(nameField(page)).toBeVisible();
    await expect(emailField(page)).toBeVisible();
    await expect(addressField(page)).toBeVisible();
    await expect(placeOrderButton(page)).toBeVisible();
  });

  test('the order total on the checkout page is the cart total, discount and shipping included', async ({
    page,
  }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });

    await checkoutButton(page).click();
    await expect(checkoutTotal(page)).toHaveText('$53.60');
    await expect(checkoutRegion(page).getByText('Order total: $53.60')).toBeVisible();
  });

  test('Back to cart returns to the shop with the cart intact', async ({ page }) => {
    await openCheckout(page, [['Sencha Green Tea', 2]]);
    await expect(checkoutRegion(page)).toBeVisible();

    await backToCartButton(page).click();

    await expect(checkoutRegion(page)).toBeHidden();
    await expect(productHeadings(page)).toHaveCount(8);
    await expect(searchBox(page)).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (2)');
    await expect(lineQuantity(page, 'Sencha Green Tea')).toHaveText('2');
    await expect(checkoutButton(page)).toBeEnabled();
  });

  test('an empty name shows "Name is required" and the order is not placed', async ({ page }) => {
    await openCheckout(page, [['Colombia Supremo']]);
    await emailField(page).fill(VALID.email);
    await addressField(page).fill(VALID.address);
    await placeOrderButton(page).click();

    await expect(page.getByText('Name is required')).toBeVisible();
    await expect(page.getByText('Email is required')).toHaveCount(0);
    await expect(page.getByText('Address is required')).toHaveCount(0);
    await expect(confirmationRegion(page)).toBeHidden();
    await expect(checkoutRegion(page)).toBeVisible();

    // Fixing the name places the order.
    await nameField(page).fill(VALID.name);
    await placeOrderButton(page).click();
    await expect(confirmationRegion(page)).toBeVisible();
    await expect(confirmationRegion(page).getByRole('heading', { name: `Thank you, ${VALID.name}!` })).toBeVisible();
  });

  test('an empty email shows "Email is required" and the order is not placed', async ({ page }) => {
    await openCheckout(page, [['Colombia Supremo']]);
    await nameField(page).fill(VALID.name);
    await addressField(page).fill(VALID.address);
    await placeOrderButton(page).click();

    await expect(page.getByText('Email is required')).toBeVisible();
    await expect(page.getByText('Name is required')).toHaveCount(0);
    await expect(page.getByText('Address is required')).toHaveCount(0);
    await expect(confirmationRegion(page)).toBeHidden();

    // Fixing the email places the order.
    await emailField(page).fill(VALID.email);
    await placeOrderButton(page).click();
    await expect(confirmationRegion(page)).toBeVisible();
  });

  test('an empty address shows "Address is required" and the order is not placed', async ({
    page,
  }) => {
    await openCheckout(page, [['Colombia Supremo']]);
    await nameField(page).fill(VALID.name);
    await emailField(page).fill(VALID.email);
    await placeOrderButton(page).click();

    await expect(page.getByText('Address is required')).toBeVisible();
    await expect(page.getByText('Name is required')).toHaveCount(0);
    await expect(page.getByText('Email is required')).toHaveCount(0);
    await expect(confirmationRegion(page)).toBeHidden();

    // Fixing the address places the order.
    await addressField(page).fill(VALID.address);
    await placeOrderButton(page).click();
    await expect(confirmationRegion(page)).toBeVisible();
  });

  test('every empty field shows its own error at once and nothing is ordered', async ({ page }) => {
    await openCheckout(page, [['Colombia Supremo'], ['Chamomile', 2]]);
    await placeOrderButton(page).click();

    await expect(page.getByText('Name is required')).toBeVisible();
    await expect(page.getByText('Email is required')).toBeVisible();
    await expect(page.getByText('Address is required')).toBeVisible();
    await expect(page.getByText('Enter a valid email address')).toHaveCount(0);
    await expect(confirmationRegion(page)).toBeHidden();
    await expect(placeOrderButton(page)).toBeVisible();

    // The cart still holds the order's contents.
    await backToCartButton(page).click();
    await expect(cartBadge(page)).toHaveText('Cart (3)');
  });

  test('an email that is not in the form name@domain.tld shows "Enter a valid email address"', async ({
    page,
  }) => {
    await openCheckout(page, [['Colombia Supremo']]);
    await nameField(page).fill(VALID.name);
    await addressField(page).fill(VALID.address);

    for (const badEmail of ['ada.example.com', 'ada@example', 'ada example.com', '@example.com']) {
      await emailField(page).fill(badEmail);
      await placeOrderButton(page).click();

      await expect(page.getByText('Enter a valid email address')).toBeVisible();
      await expect(page.getByText('Email is required')).toHaveCount(0);
      await expect(confirmationRegion(page)).toBeHidden();
    }

    // A valid address in the name@domain.tld form is accepted.
    await emailField(page).fill('ada.lovelace@example.co.uk');
    await placeOrderButton(page).click();
    await expect(confirmationRegion(page)).toBeVisible();
    await expect(page.getByText('Enter a valid email address')).toHaveCount(0);
  });

  test('a valid order shows the confirmation page with the total and an order number', async ({
    page,
  }) => {
    await openCheckout(page, [['Colombia Supremo'], ['Ethiopia Yirgacheffe'], ['Sencha Green Tea']], 'SAVE10');
    // 1 x Colombia $15.00 + 1 x Ethiopia $18.00 + 1 x Sencha $12.00 = $45.00
    // 10% off = -$4.50 -> $40.50 + $5.00 shipping = $45.50
    await expect(checkoutTotal(page)).toHaveText('$45.50');

    await nameField(page).fill(VALID.name);
    await emailField(page).fill(VALID.email);
    await addressField(page).fill(VALID.address);
    await placeOrderButton(page).click();

    const confirmation = confirmationRegion(page);
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { name: `Thank you, ${VALID.name}!` })).toBeVisible();
    await expect(confirmation.getByText('Order total: $45.50')).toBeVisible();
    await expect(confirmation.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();

    // The shop is left behind while the confirmation is shown.
    await expect(checkoutRegion(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Place order' })).toBeHidden();
  });

  test('the confirmation total equals the cart total', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00 + $5.00 shipping
    await expect(total(page)).toHaveText('$35.00');
    await checkoutButton(page).click();
    await nameField(page).fill(VALID.name);
    await emailField(page).fill(VALID.email);
    await addressField(page).fill(VALID.address);
    await placeOrderButton(page).click();

    await expect(confirmationRegion(page).getByText('Order total: $35.00')).toBeVisible();
  });

  test('Continue shopping returns to the shop with an empty cart', async ({ page }) => {
    await openCheckout(page, [['House Espresso Blend', 3]]);
    await nameField(page).fill(VALID.name);
    await emailField(page).fill(VALID.email);
    await addressField(page).fill(VALID.address);
    await placeOrderButton(page).click();
    await expect(confirmationRegion(page)).toBeVisible();

    await continueShoppingButton(page).click();

    await expect(confirmationRegion(page)).toBeHidden();
    await expect(searchBox(page)).toBeVisible();
    await expect(productHeadings(page)).toHaveCount(8);
    await expect(cartBadge(page)).toHaveText('Cart (0)');
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();

    // The emptied cart is really empty: the product can be added again up to its stock.
    await expect(page.getByRole('button', { name: 'Increase quantity of House Espresso Blend' })).toHaveCount(0);
    await addToCart(page, 'House Espresso Blend', 3);
    await expect(lineQuantity(page, 'House Espresso Blend')).toHaveText('3');
  });

  test('the order number has the form BB-12345', async ({ page }) => {
    await openCheckout(page, [['Chamomile']]);
    await nameField(page).fill(VALID.name);
    await emailField(page).fill(VALID.email);
    await addressField(page).fill(VALID.address);
    await placeOrderButton(page).click();

    const orderNumber = confirmationRegion(page).getByText(/^Order number: BB-\d{5}$/);
    await expect(orderNumber).toBeVisible();
    expect(await orderNumber.textContent()).toMatch(/^Order number: BB-\d{5}$/);
  });
});
