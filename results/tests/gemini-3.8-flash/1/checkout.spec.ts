import { test, expect } from '@playwright/test';

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('clicking Checkout opens the checkout page with matching order total and form', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click(); // $18.00 + $5.00 = $23.00

    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    await expect(checkoutRegion).toBeVisible();
    await expect(checkoutRegion.getByRole('heading', { level: 2, name: 'Checkout' })).toBeVisible();
    await expect(checkoutRegion.locator('[data-testid="checkout-total"]')).toHaveText('$23.00');

    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Address')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to cart' })).toBeVisible();
  });

  test('"Back to cart" button returns to the shop', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByRole('region', { name: 'Checkout' })).toBeVisible();

    await page.getByRole('button', { name: 'Back to cart' }).click();
    await expect(page.getByRole('region', { name: 'Checkout' })).not.toBeVisible();
  });

  test('validation shows errors when fields are empty and order is not placed', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#name-error')).toHaveText('Name is required');
    await expect(page.locator('#email-error')).toHaveText('Email is required');
    await expect(page.locator('#address-error')).toHaveText('Address is required');

    // Checkout remains visible, order confirmation is not shown
    await expect(page.getByRole('region', { name: 'Checkout' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).not.toBeVisible();
  });

  test('validation shows error when email format is invalid', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByLabel('Name').fill('John Doe');
    await page.getByLabel('Address').fill('123 Elm Street');

    // Missing domain extension
    await page.getByLabel('Email').fill('john@domain');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');
    await expect(page.locator('#name-error')).toHaveText('');
    await expect(page.locator('#address-error')).toHaveText('');

    // Missing @
    await page.getByLabel('Email').fill('johndomain.com');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');

    // Missing user name before @
    await page.getByLabel('Email').fill('@domain.com');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');

    // Order is not placed
    await expect(page.getByRole('region', { name: 'Order confirmation' })).not.toBeVisible();
  });

  test('individual validation errors when only Name or Address is missing', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('button', { name: 'Checkout' }).click();

    // Fill valid email and address, leave name empty
    await page.getByLabel('Email').fill('user@example.com');
    await page.getByLabel('Address').fill('456 Pine St');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#name-error')).toHaveText('Name is required');
    await expect(page.locator('#email-error')).toHaveText('');
    await expect(page.locator('#address-error')).toHaveText('');

    // Now fill name, leave address empty
    await page.getByLabel('Name').fill('Alice');
    await page.getByLabel('Address').fill('');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#name-error')).toHaveText('');
    await expect(page.locator('#email-error')).toHaveText('');
    await expect(page.locator('#address-error')).toHaveText('Address is required');
  });

  test('placing order with valid data displays confirmation and empties the cart', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click(); // $18.00 + $5.00 = $23.00

    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByLabel('Name').fill('Samantha');
    await page.getByLabel('Email').fill('samantha@test.org');
    await page.getByLabel('Address').fill('789 Maple Blvd');
    await page.getByRole('button', { name: 'Place order' }).click();

    // Confirmation page displays
    const confirmationRegion = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmationRegion).toBeVisible();
    await expect(confirmationRegion.getByRole('heading', { level: 2 })).toHaveText('Thank you, Samantha!');
    await expect(confirmationRegion.locator('#order-total')).toHaveText('Order total: $23.00');

    const orderNumberText = await confirmationRegion.locator('#order-number').innerText();
    expect(orderNumberText).toMatch(/^Order number: BB-\d+$/);

    // Cart is now empty
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByTestId('subtotal')).toHaveText('$0.00');
    await expect(page.getByTestId('total')).toHaveText('$0.00');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // "Continue shopping" button returns to the shop
    await confirmationRegion.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmationRegion).not.toBeVisible();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
  });

  test('order total on checkout and confirmation includes discount and free shipping', async ({ page }) => {
    // 2 x Pour-Over Kettle ($45.00 x 2 = $90.00)
    const kettleCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Pour-Over Kettle' });
    await kettleCard.getByRole('button', { name: 'Add to cart' }).click();
    await kettleCard.getByRole('button', { name: 'Add to cart' }).click();

    // Apply SAVE10 (discount -$9.00 => $81.00 subtotal after discount >= $50 => Free shipping => Total $81.00)
    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByTestId('total')).toHaveText('$81.00');

    await page.getByRole('button', { name: 'Checkout' }).click();
    const checkoutRegion = page.getByRole('region', { name: 'Checkout' });
    await expect(checkoutRegion.locator('[data-testid="checkout-total"]')).toHaveText('$81.00');

    await page.getByLabel('Name').fill('Alex');
    await page.getByLabel('Email').fill('alex@domain.co');
    await page.getByLabel('Address').fill('100 Broadway');
    await page.getByRole('button', { name: 'Place order' }).click();

    const confirmationRegion = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmationRegion.getByRole('heading', { level: 2 })).toHaveText('Thank you, Alex!');
    await expect(confirmationRegion.locator('#order-total')).toHaveText('Order total: $81.00');
  });
});
