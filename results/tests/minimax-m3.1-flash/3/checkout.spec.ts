import { test, expect } from '@playwright/test';
import {
  gotoShop,
  addToCart,
  applyPromo,
  fillCheckoutForm,
  fieldError,
  cartCount,
  total,
} from './helpers';

test.describe('Checkout', () => {
  test('opens the checkout page with the order total', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(total(page)).toHaveText('$53.60');

    await page.getByRole('button', { name: 'Checkout' }).click();

    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(page.getByTestId('checkout-total')).toHaveText('$53.60');
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Address')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();
  });

  test('back to cart returns to the shop', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByRole('button', { name: 'Back to cart' }).click();

    await expect(page.getByRole('list', { name: 'Products' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeHidden();
    await expect(cartCount(page)).toHaveText('Cart (1)');
  });

  test('requires a name', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByLabel('Name').fill('');
    await page.getByLabel('Email').fill('jane@example.com');
    await page.getByLabel('Address').fill('1 Bean Street');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(fieldError(page, 'name')).toHaveText('Name is required');
    await expect(fieldError(page, 'email')).toHaveText('');
    await expect(fieldError(page, 'address')).toHaveText('');
    await expect(page.getByRole('heading', { name: /Thank you/ })).toBeHidden();
  });

  test('requires an email', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Email').fill('');
    await page.getByLabel('Address').fill('1 Bean Street');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(fieldError(page, 'email')).toHaveText('Email is required');
    await expect(fieldError(page, 'name')).toHaveText('');
    await expect(fieldError(page, 'address')).toHaveText('');
    await expect(page.getByRole('heading', { name: /Thank you/ })).toBeHidden();
  });

  test('rejects an email address that is not valid', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Address').fill('1 Bean Street');

    for (const email of ['not-an-email', 'jane@', 'jane@example', 'jane doe@example.com']) {
      await page.getByLabel('Email').fill(email);
      await page.getByRole('button', { name: 'Place order' }).click();

      await expect(fieldError(page, 'email')).toHaveText('Enter a valid email address');
      await expect(page.getByRole('heading', { name: /Thank you/ })).toBeHidden();
    }
  });

  test('requires an address', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Email').fill('jane@example.com');
    await page.getByLabel('Address').fill('');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(fieldError(page, 'address')).toHaveText('Address is required');
    await expect(fieldError(page, 'name')).toHaveText('');
    await expect(fieldError(page, 'email')).toHaveText('');
    await expect(page.getByRole('heading', { name: /Thank you/ })).toBeHidden();
  });

  test('places the order and shows the confirmation', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckoutForm(page, { name: 'Jane Doe' });
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByRole('heading', { name: 'Thank you, Jane Doe!' })).toBeVisible();
    await expect(page.locator('#order-total')).toHaveText('Order total: $53.60');
    await expect(page.locator('#order-number')).toHaveText(/BB-\d{5}/);
    await expect(page.getByRole('button', { name: 'Continue shopping' })).toBeVisible();
  });

  test('shows an order number in the form BB-12345', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckoutForm(page);
    await page.getByRole('button', { name: 'Place order' }).click();

    const orderNumber = await page.locator('#order-number').textContent();
    expect(orderNumber).toMatch(/^Order number: BB-\d{5}$/);
  });

  test('empties the cart after an order was placed', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Colombia Supremo', 2);
    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckoutForm(page);
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByRole('heading', { name: /Thank you/ })).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (0)');

    await page.getByRole('button', { name: 'Continue shopping' }).click();

    await expect(page.getByRole('list', { name: 'Products' })).toBeVisible();
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('shows the order total including discount and shipping on the confirmation', async ({ page }) => {
    await gotoShop(page);

    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    const cartTotal = await total(page).textContent();

    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckoutForm(page);
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.locator('#order-total')).toHaveText(`Order total: ${cartTotal}`);
  });
});
