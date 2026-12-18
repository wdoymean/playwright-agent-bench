import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromoCode,
  cartLine,
  cartRegion,
  catalogRegion,
  checkoutRegion,
  confirmationRegion,
  expectHeaderCartCount,
} from './helpers';

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens Checkout showing cart total and returns to shop via Back to cart', async ({
    page,
  }) => {
    // 3 x Ethiopia Yirgacheffe ($54.00) + SAVE10 (-$5.40) + $5.00 shipping = $53.60
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromoCode(page, 'SAVE10');

    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = checkoutRegion(page);
    await expect(checkout).toBeVisible();
    await expect(checkout.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(checkout).toContainText('Order total: $53.60');
    await expect(checkout.getByLabel('Name')).toBeVisible();
    await expect(checkout.getByLabel('Email')).toBeVisible();
    await expect(checkout.getByLabel('Address')).toBeVisible();
    await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();

    await checkout.getByRole('button', { name: 'Back to cart' }).click();

    await expect(checkout).toBeHidden();
    await expect(catalogRegion(page)).toBeVisible();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expectHeaderCartCount(page, 3);
  });

  test('validates required fields individually and email format when Place order is pressed', async ({
    page,
  }) => {
    await addToCart(page, 'Pour-Over Kettle', 1); // $45 + $5 shipping = $50.00
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = checkoutRegion(page);
    const nameInput = checkout.getByLabel('Name');
    const emailInput = checkout.getByLabel('Email');
    const addressInput = checkout.getByLabel('Address');
    const placeOrderBtn = checkout.getByRole('button', { name: 'Place order' });

    // All empty -> shows all three required errors and does not place order
    await placeOrderBtn.click();
    await expect(checkout.getByText('Name is required', { exact: true })).toBeVisible();
    await expect(checkout.getByText('Email is required', { exact: true })).toBeVisible();
    await expect(checkout.getByText('Address is required', { exact: true })).toBeVisible();
    await expect(confirmationRegion(page)).toBeHidden();
    await expectHeaderCartCount(page, 1);

    // Only Name empty
    await emailInput.fill('taylor@example.com');
    await addressInput.fill('742 Evergreen Terrace');
    await placeOrderBtn.click();
    await expect(checkout.getByText('Name is required', { exact: true })).toBeVisible();
    await expect(checkout.getByText('Email is required')).toBeHidden();
    await expect(checkout.getByText('Enter a valid email address')).toBeHidden();
    await expect(checkout.getByText('Address is required')).toBeHidden();
    await expect(confirmationRegion(page)).toBeHidden();

    // Only Email empty
    await nameInput.fill('Taylor Reed');
    await emailInput.fill('');
    await placeOrderBtn.click();
    await expect(checkout.getByText('Name is required')).toBeHidden();
    await expect(checkout.getByText('Email is required', { exact: true })).toBeVisible();
    await expect(checkout.getByText('Address is required')).toBeHidden();
    await expect(confirmationRegion(page)).toBeHidden();

    // Invalid email formats (must be name@domain.tld)
    for (const invalidEmail of ['not-an-email', 'taylor@domain', '@domain.com', 'taylor@.com']) {
      await emailInput.fill(invalidEmail);
      await placeOrderBtn.click();

      await expect(checkout.getByText('Name is required')).toBeHidden();
      await expect(checkout.getByText('Address is required')).toBeHidden();
      await expect(checkout.getByText('Email is required')).toBeHidden();
      await expect(
        checkout.getByText('Enter a valid email address', { exact: true }),
      ).toBeVisible();
      await expect(confirmationRegion(page)).toBeHidden();
    }

    // Valid email, but clear Address -> only Address error appears
    await emailInput.fill('taylor@example.com');
    await addressInput.fill('');
    await placeOrderBtn.click();

    await expect(checkout.getByText('Name is required')).toBeHidden();
    await expect(checkout.getByText('Enter a valid email address')).toBeHidden();
    await expect(checkout.getByText('Address is required', { exact: true })).toBeVisible();
    await expect(confirmationRegion(page)).toBeHidden();
  });

  test('places order with valid data, displays confirmation details, empties cart, and returns via Continue shopping', async ({
    page,
  }) => {
    // 3 x Ethiopia Yirgacheffe ($54.00) + SAVE10 (-$5.40) + $5.00 shipping = $53.60
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromoCode(page, 'SAVE10');
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = checkoutRegion(page);
    await checkout.getByLabel('Name').fill('Alex Rivera');
    await checkout.getByLabel('Email').fill('alex.rivera@beanbrew.co');
    await checkout.getByLabel('Address').fill('42 Roastery Lane, Portland');
    await checkout.getByRole('button', { name: 'Place order' }).click();

    const confirmation = confirmationRegion(page);
    await expect(confirmation).toBeVisible();
    await expect(
      confirmation.getByRole('heading', { name: 'Thank you, Alex Rivera!' }),
    ).toBeVisible();
    await expect(confirmation).toContainText('Order total: $53.60');
    await expect(confirmation).toContainText(/\bBB-\d{5}\b/);

    // Cart is emptied immediately after order placement
    await expectHeaderCartCount(page, 0);

    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();

    await expect(confirmation).toBeHidden();
    await expect(catalogRegion(page)).toBeVisible();
    await expectHeaderCartCount(page, 0);
    await expect(cartRegion(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // Reloading confirms emptied cart was persisted
    await page.reload();
    await expectHeaderCartCount(page, 0);
    await expect(cartRegion(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  });
});
