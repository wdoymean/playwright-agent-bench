import { test, expect, type Page } from '@playwright/test';

function getProductCard(page: Page, name: string) {
  return page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name });
}

function getCartRegion(page: Page) {
  return page.getByRole('complementary', { name: 'Cart' });
}

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens checkout with order total and returns to cart via Back to cart', async ({
    page,
  }) => {
    await getProductCard(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    const cart = getCartRegion(page);
    await cart.getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout).toBeVisible();
    await expect(checkout.getByRole('heading', { level: 2, name: 'Checkout' })).toBeVisible();
    await expect(checkout).toContainText('Order total: $20.00');

    await checkout.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkout).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
  });

  test('validates empty fields and invalid email formats without placing order', async ({
    page,
  }) => {
    await getProductCard(page, 'Ethiopia Yirgacheffe')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    await getCartRegion(page).getByRole('button', { name: 'Checkout' }).click();
    const checkout = page.getByRole('region', { name: 'Checkout' });

    // Submit all empty
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout.getByText('Name is required')).toBeVisible();
    await expect(checkout.getByText('Email is required')).toBeVisible();
    await expect(checkout.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);

    // Invalid email formats
    await checkout.getByLabel('Name').fill('Jane Doe');
    await checkout.getByLabel('Address').fill('42 Roast Ave');

    for (const invalidEmail of ['notanemail', 'jane@', 'jane@domain', 'jane@domain.', '@domain.com']) {
      await checkout.getByLabel('Email').fill(invalidEmail);
      await checkout.getByRole('button', { name: 'Place order' }).click();
      await expect(checkout.getByText('Enter a valid email address')).toBeVisible();
      await expect(checkout.getByText('Name is required')).toHaveCount(0);
      await expect(checkout.getByText('Address is required')).toHaveCount(0);
      await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);
    }

    // Missing only name
    await checkout.getByLabel('Email').fill('jane@example.com');
    await checkout.getByLabel('Name').fill('');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout.getByText('Name is required')).toBeVisible();
    await expect(checkout.getByText('Enter a valid email address')).toHaveCount(0);

    // Missing only address
    await checkout.getByLabel('Name').fill('Jane Doe');
    await checkout.getByLabel('Address').fill('');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);
  });

  test('places order with valid data, shows confirmation with total including discount and shipping, empties cart, and Continue shopping returns to shop', async ({
    page,
  }) => {
    const addEthiopia = getProductCard(page, 'Ethiopia Yirgacheffe').getByRole('button', {
      name: 'Add to cart',
    });
    await addEthiopia.click();
    await addEthiopia.click();
    await addEthiopia.click();

    const cart = getCartRegion(page);
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');

    await cart.getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout).toContainText('Order total: $53.60');

    await checkout.getByLabel('Name').fill('Alice');
    await checkout.getByLabel('Email').fill('alice@example.com');
    await checkout.getByLabel('Address').fill('123 Coffee St');
    await checkout.getByRole('button', { name: 'Place order' }).click();

    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation).toBeVisible();
    await expect(
      confirmation.getByRole('heading', { level: 2, name: 'Thank you, Alice!' })
    ).toBeVisible();
    await expect(confirmation).toContainText('Order total: $53.60');
    await expect(confirmation.getByText(/BB-\d{5}/)).toBeVisible();

    // Cart is empty after placing order
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // Continue shopping returns to shop
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
  });
});
