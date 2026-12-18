import { expect, test } from '@playwright/test';
import { addToCart, applyPromo, cartLine, cartRegion, expectTotals } from './helpers';

test.describe('Checkout and order confirmation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens checkout with cart total and Back to cart returns without losing items', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 1); // $18 + $5 = $23
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout).toBeVisible();
    await expect(checkout).toContainText('Order total: $23.00');
    await expect(checkout.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();

    await checkout.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkout).toBeHidden();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
  });

  test('validates required fields and email format without placing the order, then succeeds once fixed', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 1);
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    const confirmation = page.getByRole('region', { name: 'Order confirmation' });

    // Submit all empty
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout).toContainText('Name is required');
    await expect(checkout).toContainText('Email is required');
    await expect(checkout).toContainText('Address is required');
    await expect(confirmation).toBeHidden();

    // Invalid email formats
    await checkout.getByRole('textbox', { name: 'Name' }).fill('Alice');
    await checkout.getByRole('textbox', { name: 'Address' }).fill('123 Coffee St');
    for (const badEmail of ['alice', 'alice@', '@example.com', 'alice@example', 'alice@example.']) {
      await checkout.getByRole('textbox', { name: 'Email' }).fill(badEmail);
      await checkout.getByRole('button', { name: 'Place order' }).click();
      await expect(checkout).toContainText('Enter a valid email address');
      await expect(checkout).not.toContainText('Name is required');
      await expect(checkout).not.toContainText('Address is required');
      await expect(confirmation).toBeHidden();
    }

    // Missing name only
    await checkout.getByRole('textbox', { name: 'Name' }).fill('');
    await checkout.getByRole('textbox', { name: 'Email' }).fill('alice@example.com');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout).toContainText('Name is required');
    await expect(checkout).not.toContainText('Email is required');
    await expect(checkout).not.toContainText('Enter a valid email address');
    await expect(checkout).not.toContainText('Address is required');
    await expect(confirmation).toBeHidden();

    // Missing address only
    await checkout.getByRole('textbox', { name: 'Name' }).fill('Alice');
    await checkout.getByRole('textbox', { name: 'Address' }).fill('');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout).toContainText('Address is required');
    await expect(checkout).not.toContainText('Name is required');
    await expect(confirmation).toBeHidden();

    // Fixing address places the order
    await checkout.getByRole('textbox', { name: 'Address' }).fill('123 Coffee St');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { level: 2 })).toHaveText('Thank you, Alice!');
  });

  test('places order with valid data, shows confirmation with discounted total, clears cart, and continues shopping', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10'); // -$5.40 + $5.00 shipping = $53.60

    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();
    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout).toContainText('Order total: $53.60');

    await checkout.getByRole('textbox', { name: 'Name' }).fill('Jane Doe');
    await checkout.getByRole('textbox', { name: 'Email' }).fill('jane.doe@example.com');
    await checkout.getByRole('textbox', { name: 'Address' }).fill('42 Roast Ave, Seattle');
    await checkout.getByRole('button', { name: 'Place order' }).click();

    await expect(checkout).toBeHidden();

    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { level: 2 })).toHaveText('Thank you, Jane Doe!');
    await expect(confirmation).toContainText('Order total: $53.60');
    await expect(confirmation).toContainText(/BB-\d{5}/);

    // Cart is cleared immediately after placing order
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectTotals(page, { subtotal: '$0.00', discount: null, shipping: '$0.00', total: '$0.00' });

    // Continue shopping returns to shop with empty cart
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');

    // Remains empty after reload
    await page.reload();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeVisible();
  });
});
