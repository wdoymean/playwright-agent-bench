import { test, expect } from '@playwright/test';
import {
  addToCart,
  cartRegion,
  checkoutRegion,
  confirmationRegion,
} from './helpers';

test.describe('Checkout and Order Confirmation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens Checkout with order total and returns to shop when Back to cart is clicked', async ({
    page,
  }) => {
    await expect(checkoutRegion(page)).toBeHidden();

    await addToCart(page, 'Colombia Supremo', 1); // $15 + $5 shipping = $20.00
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = checkoutRegion(page);
    await expect(checkout).toBeVisible();
    await expect(checkout.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(checkout).toContainText('Order total: $20.00');
    await expect(checkout.getByLabel('Name')).toBeVisible();
    await expect(checkout.getByLabel('Email')).toBeVisible();
    await expect(checkout.getByLabel('Address')).toBeVisible();
    await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();

    await checkout.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkout).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
  });

  test('validates empty fields and invalid email format on Place order without placing the order', async ({
    page,
  }) => {
    await addToCart(page, 'Ceramic Dripper', 1);
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = checkoutRegion(page);

    // All empty fields
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout.getByText('Name is required', { exact: true })).toBeVisible();
    await expect(checkout.getByText('Email is required', { exact: true })).toBeVisible();
    await expect(checkout.getByText('Address is required', { exact: true })).toBeVisible();
    await expect(confirmationRegion(page)).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');

    // Valid Name and Address, but invalid email formats (not name@domain.tld)
    await checkout.getByLabel('Name').fill('Grace Hopper');
    await checkout.getByLabel('Address').fill('42 Cobol Way');

    for (const badEmail of ['plainaddress', 'missingtld@domain', '@nodomain.com', 'user@.com']) {
      await checkout.getByLabel('Email').fill(badEmail);
      await checkout.getByRole('button', { name: 'Place order' }).click();
      await expect(checkout.getByText('Name is required')).toBeHidden();
      await expect(checkout.getByText('Address is required')).toBeHidden();
      await expect(checkout.getByText('Enter a valid email address', { exact: true })).toBeVisible();
      await expect(confirmationRegion(page)).toBeHidden();
    }

    // Valid Email and Address, but Name cleared -> only Name error shown
    await checkout.getByLabel('Name').fill('');
    await checkout.getByLabel('Email').fill('grace@navy.mil');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout.getByText('Name is required', { exact: true })).toBeVisible();
    await expect(checkout.getByText('Email is required')).toBeHidden();
    await expect(checkout.getByText('Enter a valid email address')).toBeHidden();
    await expect(checkout.getByText('Address is required')).toBeHidden();
    await expect(confirmationRegion(page)).toBeHidden();
  });

  test('places order with valid details, shows confirmation with discounted total and BB-12345 order number, and empties cart', async ({
    page,
  }) => {
    // 3 x Ethiopia Yirgacheffe ($54.00) + SAVE10 (-$5.40) + $5.00 shipping = $53.60
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    const cart = cartRegion(page);
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await cart.getByRole('button', { name: 'Checkout' }).click();
    const checkout = checkoutRegion(page);
    await expect(checkout).toContainText('Order total: $53.60');

    await checkout.getByLabel('Name').fill('Ada Lovelace');
    await checkout.getByLabel('Email').fill('ada@analytical.org');
    await checkout.getByLabel('Address').fill('10 St James Square, London');
    await checkout.getByRole('button', { name: 'Place order' }).click();

    await expect(checkout).toBeHidden();

    const confirmation = confirmationRegion(page);
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!' })).toBeVisible();
    await expect(confirmation.getByText('Order total: $53.60', { exact: true })).toBeVisible();
    await expect(confirmation.getByText(/BB-\d{5}\b/)).toBeVisible();

    // Cart is now empty
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty', { exact: true })).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // Continue shopping returns to the shop
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');

    // Reloading confirms persisted cart was also cleared
    await page.reload();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty', { exact: true })).toBeVisible();
  });
});
