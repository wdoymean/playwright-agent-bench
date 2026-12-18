import { test, expect } from '@playwright/test';

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('clicking Checkout opens checkout view with matching order total and form fields', async ({ page }) => {
    // Add Colombia Supremo ($15.00 + $5.00 shipping = $20.00 total)
    await page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    await expect(checkoutRegion).toBeVisible();
    await expect(checkoutRegion.getByRole('heading', { level: 2, name: 'Checkout' })).toBeVisible();
    await expect(checkoutRegion).toContainText('Order total: $20.00');

    await expect(checkoutRegion.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(checkoutRegion.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(checkoutRegion.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(checkoutRegion.getByRole('button', { name: 'Place order' })).toBeVisible();
    await expect(checkoutRegion.getByRole('button', { name: 'Back to cart' })).toBeVisible();
  });

  test('"Back to cart" returns to the shop', async ({ page }) => {
    await page.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    await expect(checkoutRegion).toBeVisible();

    await checkoutRegion.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkoutRegion).not.toBeVisible();

    // Verify catalog and cart are intact
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Cart' })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
  });

  test('validation: happens on "Place order" press; shows individual errors when fields are empty or whitespace', async ({ page }) => {
    await page.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });

    // Prior to clicking "Place order", no errors are shown
    await expect(checkoutRegion.getByText('Name is required')).not.toBeVisible();
    await expect(checkoutRegion.getByText('Email is required')).not.toBeVisible();
    await expect(checkoutRegion.getByText('Address is required')).not.toBeVisible();

    // Click Place order with empty fields
    await checkoutRegion.getByRole('button', { name: 'Place order' }).click();

    // All three error messages displayed
    await expect(checkoutRegion.getByText('Name is required')).toBeVisible();
    await expect(checkoutRegion.getByText('Email is required')).toBeVisible();
    await expect(checkoutRegion.getByText('Address is required')).toBeVisible();

    // Test whitespace-only values also trigger required errors
    await checkoutRegion.getByRole('textbox', { name: 'Name' }).fill('   ');
    await checkoutRegion.getByRole('textbox', { name: 'Email' }).fill('   ');
    await checkoutRegion.getByRole('textbox', { name: 'Address' }).fill('   ');
    await checkoutRegion.getByRole('button', { name: 'Place order' }).click();

    await expect(checkoutRegion.getByText('Name is required')).toBeVisible();
    await expect(checkoutRegion.getByText('Email is required')).toBeVisible();
    await expect(checkoutRegion.getByText('Address is required')).toBeVisible();

    // Order is not placed
    await expect(page.getByRole('region', { name: 'Order confirmation' })).not.toBeVisible();
  });

  test('email format validation: requires name@domain.tld', async ({ page }) => {
    await page.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    const nameInput = checkoutRegion.getByRole('textbox', { name: 'Name' });
    const emailInput = checkoutRegion.getByRole('textbox', { name: 'Email' });
    const addressInput = checkoutRegion.getByRole('textbox', { name: 'Address' });
    const placeOrderBtn = checkoutRegion.getByRole('button', { name: 'Place order' });

    await nameInput.fill('Alice Smith');
    await addressInput.fill('123 Main St');

    const invalidEmails = [
      'plainaddress',
      '@missingusername.com',
      'username@.com',
      'username@domain',
      'username@domain.',
      'user name@domain.com',
    ];

    for (const invalidEmail of invalidEmails) {
      await emailInput.fill(invalidEmail);
      await placeOrderBtn.click();

      await expect(checkoutRegion.getByText('Enter a valid email address')).toBeVisible();
      await expect(checkoutRegion.getByText('Name is required')).not.toBeVisible();
      await expect(checkoutRegion.getByText('Address is required')).not.toBeVisible();
      await expect(page.getByRole('region', { name: 'Order confirmation' })).not.toBeVisible();
    }
  });

  test('field error isolation: only invalid field displays error', async ({ page }) => {
    await page.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    const nameInput = checkoutRegion.getByRole('textbox', { name: 'Name' });
    const emailInput = checkoutRegion.getByRole('textbox', { name: 'Email' });
    const addressInput = checkoutRegion.getByRole('textbox', { name: 'Address' });
    const placeOrderBtn = checkoutRegion.getByRole('button', { name: 'Place order' });

    // 1. Missing Name only
    await nameInput.fill('');
    await emailInput.fill('valid@example.com');
    await addressInput.fill('456 Oak Rd');
    await placeOrderBtn.click();

    await expect(checkoutRegion.getByText('Name is required')).toBeVisible();
    await expect(checkoutRegion.getByText('Email is required')).not.toBeVisible();
    await expect(checkoutRegion.getByText('Enter a valid email address')).not.toBeVisible();
    await expect(checkoutRegion.getByText('Address is required')).not.toBeVisible();

    // 2. Missing Address only
    await nameInput.fill('Alice');
    await addressInput.fill('');
    await placeOrderBtn.click();

    await expect(checkoutRegion.getByText('Name is required')).not.toBeVisible();
    await expect(checkoutRegion.getByText('Address is required')).toBeVisible();
  });

  test('successful order placement shows confirmation details and empties the cart', async ({ page }) => {
    // 3 x Ethiopia Yirgacheffe ($54.00) + SAVE10 (-$5.40) + $5.00 shipping = $53.60
    const addBtn = page.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await addBtn.click();
    await addBtn.click();
    await addBtn.click();

    const cart = page.getByRole('complementary', { name: 'Cart' });
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    await expect(checkoutRegion).toContainText('Order total: $53.60');

    await checkoutRegion.getByRole('textbox', { name: 'Name' }).fill('Charlie Brown');
    await checkoutRegion.getByRole('textbox', { name: 'Email' }).fill('charlie@peanuts.com');
    await checkoutRegion.getByRole('textbox', { name: 'Address' }).fill('1 Pine St, Minneapolis');
    await checkoutRegion.getByRole('button', { name: 'Place order' }).click();

    // Order confirmation
    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation).toBeVisible();

    // Heading: Thank you, <name>!
    await expect(confirmation.getByRole('heading', { level: 2 })).toHaveText('Thank you, Charlie Brown!');

    // Order total matching cart total
    await expect(confirmation).toContainText('Order total: $53.60');

    // Order number in the form BB-12345
    const orderNumberEl = confirmation.getByText(/Order number:\s*BB-\d{5}/);
    await expect(orderNumberEl).toBeVisible();
    const orderNumberText = await orderNumberEl.innerText();
    expect(orderNumberText).toMatch(/^Order number: BB-\d{5}$/);

    // Cart is now empty
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // Continue shopping button returns to shop
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).not.toBeVisible();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
  });
});
