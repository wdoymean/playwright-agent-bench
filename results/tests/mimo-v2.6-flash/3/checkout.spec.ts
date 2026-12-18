import { expect, test } from '@playwright/test';
import {
  addUnits,
  addToCartButton,
  applyPromo,
  cartLines,
  catalog,
  checkoutButton,
  checkoutSection,
  confirmationSection,
  discount,
  emptyCartMessage,
  fillCheckoutForm,
  headerCartCount,
  openShop,
  promoMessage,
  total,
} from './helpers';

test.describe('Checkout', () => {
  test('checkout shows the order total and Back to cart returns to the shop', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Colombia Supremo', 2); // $30.00 + $5.00 shipping

    await checkoutButton(page).click();
    await expect(checkoutSection(page)).toBeVisible();
    await expect(checkoutSection(page).getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(checkoutSection(page).getByTestId('checkout-total')).toHaveText('$35.00');

    await checkoutSection(page).getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkoutSection(page)).toBeHidden();
    await expect(catalog(page)).toBeVisible();
    // The cart is untouched by going back.
    await expect(headerCartCount(page, 2)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(1);
  });

  test('checkout order total includes discount and shipping', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10'); // -$5.40 + $5.00 shipping = $53.60
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(total(page)).toHaveText('$53.60');

    await checkoutButton(page).click();
    await expect(checkoutSection(page).getByTestId('checkout-total')).toHaveText('$53.60');
  });

  test('empty fields show every field error and the order is not placed', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Chamomile', 1);
    await checkoutButton(page).click();

    await checkoutSection(page).getByRole('button', { name: 'Place order' }).click();

    const section = checkoutSection(page);
    await expect(section.getByText('Name is required')).toBeVisible();
    await expect(section.getByText('Email is required')).toBeVisible();
    await expect(section.getByText('Address is required')).toBeVisible();

    // No order was placed and the checkout form is still there.
    await expect(confirmationSection(page)).toBeHidden();
    await expect(section).toBeVisible();
    await expect(headerCartCount(page, 1)).toBeVisible();
  });

  test('a missing name shows only the name error', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Chamomile', 1);
    await checkoutButton(page).click();

    await fillCheckoutForm(page, { email: 'jane@example.com', address: '1 Main St' });
    await checkoutSection(page).getByRole('button', { name: 'Place order' }).click();

    const section = checkoutSection(page);
    await expect(section.getByText('Name is required')).toBeVisible();
    await expect(section.getByText('Email is required')).toBeHidden();
    await expect(section.getByText('Address is required')).toBeHidden();
    await expect(confirmationSection(page)).toBeHidden();
  });

  test('an email that is not name@domain.tld shows only the email error', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Chamomile', 1);
    await checkoutButton(page).click();

    await fillCheckoutForm(page, { name: 'Jane Doe', email: 'not-an-email', address: '1 Main St' });
    await checkoutSection(page).getByRole('button', { name: 'Place order' }).click();

    const section = checkoutSection(page);
    await expect(section.getByText('Enter a valid email address')).toBeVisible();
    await expect(section.getByText('Name is required')).toBeHidden();
    await expect(section.getByText('Email is required')).toBeHidden();
    await expect(section.getByText('Address is required')).toBeHidden();
    await expect(confirmationSection(page)).toBeHidden();
  });

  test('a missing address shows only the address error', async ({ page }) => {
    await openShop(page);
    await addUnits(page, 'Chamomile', 1);
    await checkoutButton(page).click();

    await fillCheckoutForm(page, { name: 'Jane Doe', email: 'jane@example.com' });
    await checkoutSection(page).getByRole('button', { name: 'Place order' }).click();

    const section = checkoutSection(page);
    await expect(section.getByText('Address is required')).toBeVisible();
    await expect(section.getByText('Name is required')).toBeHidden();
    await expect(section.getByText('Email is required')).toBeHidden();
    await expect(confirmationSection(page)).toBeHidden();
  });

  test('a valid order is confirmed with its total, empties the cart and returns to the shop', async ({
    page,
  }) => {
    await openShop(page);
    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10'); // total $53.60
    await expect(total(page)).toHaveText('$53.60');
    await expect(discount(page)).toHaveText('-$5.40');

    await checkoutButton(page).click();
    await fillCheckoutForm(page, {
      name: 'Jane Doe',
      email: 'jane@example.com',
      address: '1 Main St',
    });
    await checkoutSection(page).getByRole('button', { name: 'Place order' }).click();

    // Confirmation page.
    const confirmation = confirmationSection(page);
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Jane Doe!' })).toBeVisible();
    await expect(confirmation).toContainText('Order total: $53.60');
    const orderNumber = await confirmation.getByText(/Order number:/).innerText();
    expect(orderNumber.trim()).toMatch(/^Order number: BB-\d{5}$/);
    await expect(checkoutSection(page)).toBeHidden();

    // The cart is now empty.
    await expect(headerCartCount(page, 0)).toBeVisible();
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();

    // Continue shopping returns to the shop.
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).toBeHidden();
    await expect(catalog(page)).toBeVisible();
    await expect(addToCartButton(page, 'Ethiopia Yirgacheffe')).toBeEnabled();
  });
});
