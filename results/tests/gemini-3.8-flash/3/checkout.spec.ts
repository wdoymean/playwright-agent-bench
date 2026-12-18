import { test, expect } from '@playwright/test';

test.describe('Checkout and Order Confirmation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('navigates to checkout with correct total and returns via "Back to cart"', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    // Add 1 Ethiopia Yirgacheffe ($18.00) + $5.00 shipping = $23.00
    await catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    await expect(checkoutRegion).toBeVisible();
    await expect(page.getByTestId('checkout-total')).toHaveText('$23.00');

    // Form inputs and buttons exist
    await expect(page.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to cart' })).toBeVisible();

    // Click "Back to cart" returns to shop
    await page.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkoutRegion).toBeHidden();
    await expect(catalog).toBeVisible();

    // Cart items are still intact
    await expect(page.getByRole('banner').getByText('Cart (1)')).toBeVisible();
  });

  test('checkout displays total including discounts and shipping', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    // 3 x Ethiopia Yirgacheffe = $54.00
    const addEth = catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await addEth.click();
    await addEth.click();
    await addEth.click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    // Cart total is $53.60 ($54 - $5.40 + $5)
    await expect(page.getByTestId('total')).toHaveText('$53.60');

    await page.getByRole('button', { name: 'Checkout' }).click();

    // Checkout total must match total ($53.60), NOT subtotal ($54.00)
    await expect(page.getByTestId('checkout-total')).toHaveText('$53.60');
  });

  test('validation: all fields empty shows specific required errors', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    await catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    await expect(checkoutRegion).toBeVisible();

    await expect(page.locator('#name-error')).toHaveText('Name is required');
    await expect(page.locator('#email-error')).toHaveText('Email is required');
    await expect(page.locator('#address-error')).toHaveText('Address is required');

    // Confirmation page not shown
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
  });

  test('validation: email format validation', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    await catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByRole('textbox', { name: 'Name' }).fill('Bob');
    await page.getByRole('textbox', { name: 'Address' }).fill('123 Street');

    // Invalid email formats missing name@domain.tld structure
    const invalidEmails = ['plainaddress', 'bob@', 'bob@domain', '@domain.com', 'bob@.com'];

    for (const invalidEmail of invalidEmails) {
      await page.getByRole('textbox', { name: 'Email' }).fill(invalidEmail);
      await page.getByRole('button', { name: 'Place order' }).click();

      await expect(page.locator('#name-error')).toHaveText('');
      await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');
      await expect(page.locator('#address-error')).toHaveText('');
      await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    }
  });

  test('validation: field-specific errors when only some fields are filled', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    await catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    // Fill only name
    await page.getByRole('textbox', { name: 'Name' }).fill('Charlie');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#name-error')).toHaveText('');
    await expect(page.locator('#email-error')).toHaveText('Email is required');
    await expect(page.locator('#address-error')).toHaveText('Address is required');

    // Clear name, fill only email and address
    await page.getByRole('textbox', { name: 'Name' }).fill('');
    await page.getByRole('textbox', { name: 'Email' }).fill('charlie@example.com');
    await page.getByRole('textbox', { name: 'Address' }).fill('789 Boulevard');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#name-error')).toHaveText('Name is required');
    await expect(page.locator('#email-error')).toHaveText('');
    await expect(page.locator('#address-error')).toHaveText('');
  });

  test('successful order shows confirmation with heading, total, order number, and clears cart', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    // Add 2 House Espresso Blend ($50.00) => shipping Free => Total $50.00
    const addEspresso = catalog.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' });
    await addEspresso.click();
    await addEspresso.click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByRole('textbox', { name: 'Name' }).fill('Dana Scully');
    await page.getByRole('textbox', { name: 'Email' }).fill('dana.scully@fbi.gov');
    await page.getByRole('textbox', { name: 'Address' }).fill('935 Pennsylvania Avenue NW');
    await page.getByRole('button', { name: 'Place order' }).click();

    // Confirmation view
    const confirmRegion = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmRegion).toBeVisible();

    // Heading "Thank you, <name>!"
    await expect(confirmRegion.getByRole('heading', { level: 2 })).toHaveText('Thank you, Dana Scully!');

    // Order total matches cart total
    await expect(confirmRegion.getByText('Order total: $50.00')).toBeVisible();

    // Order number in the form BB-12345
    const orderNumberText = await page.locator('#order-number').textContent();
    expect(orderNumberText).toMatch(/^Order number:\s*BB-\d+$/);

    // After order placed, cart is empty
    await expect(banner.getByText('Cart (0)')).toBeVisible();
    await expect(cartSection.getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // Continue shopping returns to shop
    await page.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmRegion).toBeHidden();
    await expect(catalog).toBeVisible();

    // Cart remains empty
    await expect(banner.getByText('Cart (0)')).toBeVisible();
    await expect(cartSection.getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('order confirmation displays total with promo discount and shipping included', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });

    // 3 x Ethiopia Yirgacheffe ($54.00)
    const addEth = catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await addEth.click();
    await addEth.click();
    await addEth.click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    // Total: $53.60
    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByRole('textbox', { name: 'Name' }).fill('Fox Mulder');
    await page.getByRole('textbox', { name: 'Email' }).fill('fox.mulder@fbi.gov');
    await page.getByRole('textbox', { name: 'Address' }).fill('Basement Office');
    await page.getByRole('button', { name: 'Place order' }).click();

    const confirmRegion = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmRegion).toBeVisible();
    await expect(confirmRegion.getByRole('heading', { level: 2 })).toHaveText('Thank you, Fox Mulder!');

    // Must be $53.60 (not subtotal $54.00!)
    await expect(confirmRegion.getByText('Order total: $53.60')).toBeVisible();
  });
});
