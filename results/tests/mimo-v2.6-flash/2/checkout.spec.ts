import { expect, test } from '@playwright/test';
import {
  addUnits,
  applyPromo,
  cart,
  cartLine,
  checkoutButton,
  checkoutView,
  confirmationView,
  expectCartCount,
  openShop,
  searchBox,
} from './helpers';

test.describe('Checkout', () => {
  test('checkout shows the order total including discount and shipping', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');

    await checkoutButton(page).click();

    const checkout = checkoutView(page);
    await expect(checkout).toBeVisible();
    await expect(checkout.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    // Same total as in the cart: $54.00 − $5.40 + $5.00 = $53.60.
    await expect(checkout.getByTestId('checkout-total')).toHaveText('$53.60');
    await expect(checkout).toContainText('Order total: $53.60');
    await expect(checkout.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();
    await expect(checkout.getByRole('button', { name: 'Back to cart' })).toBeVisible();
  });

  test('empty form: each field shows its own error and the order is not placed', async ({
    page,
  }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await checkoutButton(page).click();
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#name-error')).toHaveText('Name is required');
    await expect(page.locator('#email-error')).toHaveText('Email is required');
    await expect(page.locator('#address-error')).toHaveText('Address is required');

    // Not placed: still on the checkout page, cart untouched.
    await expect(confirmationView(page)).toHaveCount(0);
    await expect(checkoutView(page)).toBeVisible();
    await expectCartCount(page, 1);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
  });

  test('invalid email shows the format error while other fields are valid', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await checkoutButton(page).click();

    await page.getByRole('textbox', { name: 'Name' }).fill('Ada Lovelace');
    await page.getByRole('textbox', { name: 'Email' }).fill('not-an-email');
    await page.getByRole('textbox', { name: 'Address' }).fill('12 Rue des Fleurs, Paris');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');
    await expect(page.locator('#name-error')).toHaveText('');
    await expect(page.locator('#address-error')).toHaveText('');

    await expect(confirmationView(page)).toHaveCount(0);
    await expect(checkoutView(page)).toBeVisible();
    await expectCartCount(page, 1);
  });

  test('empty email shows "Email is required"', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await checkoutButton(page).click();

    await page.getByRole('textbox', { name: 'Name' }).fill('Ada Lovelace');
    await page.getByRole('textbox', { name: 'Email' }).fill('');
    await page.getByRole('textbox', { name: 'Address' }).fill('12 Rue des Fleurs, Paris');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#email-error')).toHaveText('Email is required');
    await expect(confirmationView(page)).toHaveCount(0);
  });

  test('valid details place the order and empty the cart', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await checkoutButton(page).click();

    await page.getByRole('textbox', { name: 'Name' }).fill('Ada Lovelace');
    await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com');
    await page.getByRole('textbox', { name: 'Address' }).fill('12 Rue des Fleurs, Paris');
    await page.getByRole('button', { name: 'Place order' }).click();

    const confirmation = confirmationView(page);
    await expect(confirmation).toBeVisible();
    await expect(
      confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!' }),
    ).toBeVisible();
    // Order total matches the cart total (discount and shipping included).
    await expect(confirmation).toContainText('Order total: $53.60');
    await expect(page.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();

    // Checkout page is gone and the cart is empty.
    await expect(checkoutView(page)).toHaveCount(0);
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('listitem')).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();
    await expectCartCount(page, 0);
  });

  test('"Continue shopping" returns to the shop', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 1);
    await checkoutButton(page).click();
    await page.getByRole('textbox', { name: 'Name' }).fill('Ada Lovelace');
    await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com');
    await page.getByRole('textbox', { name: 'Address' }).fill('12 Rue des Fleurs, Paris');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(confirmationView(page)).toBeVisible();

    await page.getByRole('button', { name: 'Continue shopping' }).click();

    await expect(confirmationView(page)).toHaveCount(0);
    await expect(searchBox(page)).toBeVisible();
    await expectCartCount(page, 0);
  });

  test('"Back to cart" returns to the shop with the cart intact', async ({ page }) => {
    await openShop(page);

    await addUnits(page, 'Colombia Supremo', 2);
    await checkoutButton(page).click();
    await expect(checkoutView(page)).toBeVisible();

    await page.getByRole('button', { name: 'Back to cart' }).click();

    await expect(checkoutView(page)).toHaveCount(0);
    await expect(searchBox(page)).toBeVisible();
    await expectCartCount(page, 2);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
  });
});
