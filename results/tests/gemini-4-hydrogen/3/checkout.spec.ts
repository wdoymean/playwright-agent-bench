import { test, expect } from '@playwright/test';

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens checkout with order total and Back to cart returns to shop preserving cart', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    await products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout).toBeVisible();
    await expect(checkout.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(checkout.getByText('Order total: $23.00')).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();

    await checkout.getByRole('button', { name: 'Back to cart' }).click();

    await expect(checkout).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' })).toBeVisible();
  });

  test('shows per-field validation errors and does not place order when fields are invalid', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    await products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    const nameInput = checkout.getByRole('textbox', { name: 'Name' });
    const emailInput = checkout.getByRole('textbox', { name: 'Email' });
    const addressInput = checkout.getByRole('textbox', { name: 'Address' });
    const placeOrder = checkout.getByRole('button', { name: 'Place order' });

    // All empty
    await placeOrder.click();
    await expect(checkout.getByText('Name is required')).toBeVisible();
    await expect(checkout.getByText('Email is required')).toBeVisible();
    await expect(checkout.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');

    // Invalid email formats with valid name and address
    await nameInput.fill('Alice');
    await addressInput.fill('123 Coffee Lane');
    for (const badEmail of ['not-an-email', 'alice@', 'alice@domain', '@example.com']) {
      await emailInput.fill(badEmail);
      await placeOrder.click();
      await expect(checkout.getByText('Enter a valid email address')).toBeVisible();
      await expect(checkout.getByText('Name is required')).toBeHidden();
      await expect(checkout.getByText('Address is required')).toBeHidden();
      await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    }

    // Valid email, empty name only
    await emailInput.fill('alice@example.com');
    await nameInput.fill('');
    await placeOrder.click();
    await expect(checkout.getByText('Name is required')).toBeVisible();
    await expect(checkout.getByText('Enter a valid email address')).toBeHidden();
    await expect(checkout.getByText('Email is required')).toBeHidden();
    await expect(checkout.getByText('Address is required')).toBeHidden();

    // Valid name, empty address only
    await nameInput.fill('Alice');
    await addressInput.fill('');
    await placeOrder.click();
    await expect(checkout.getByText('Address is required')).toBeVisible();
    await expect(checkout.getByText('Name is required')).toBeHidden();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
  });

  test('places order with valid data, shows confirmation with total including discount & shipping, and empties cart', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    // 3 x Ethiopia Yirgacheffe ($54) + SAVE10 (-$5.40) + $5.00 shipping = $53.60
    const ethAdd = products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await ethAdd.click();
    await ethAdd.click();
    await ethAdd.click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await cart.getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout.getByText('Order total: $53.60')).toBeVisible();

    await checkout.getByRole('textbox', { name: 'Name' }).fill('Jane Doe');
    await checkout.getByRole('textbox', { name: 'Email' }).fill('jane@example.com');
    await checkout.getByRole('textbox', { name: 'Address' }).fill('42 Brew St');
    await checkout.getByRole('button', { name: 'Place order' }).click();

    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Jane Doe!' })).toBeVisible();
    await expect(confirmation.getByText('Order total: $53.60')).toBeVisible();
    await expect(confirmation.getByText(/BB-\d{5}/)).toBeVisible();

    // Cart is empty after placing order
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // Continue shopping returns to shop
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).toBeHidden();
    await expect(checkout).toBeHidden();

    // Cart stays empty after reload
    await page.reload();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
  });
});
