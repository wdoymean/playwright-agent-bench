import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartBadge,
  cartProductNames,
  openShop,
  productCard,
  total,
} from './helpers';

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await openShop(page);
  });

  test('checkout shows the order total and the order form', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(page.getByTestId('checkout-total')).toHaveText('$20.00');
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Address')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Place order' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to cart' })).toBeVisible();
  });

  test('the checkout total includes discount and shipping', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await applyPromo(page, 'SAVE10');
    await expect(total(page)).toHaveText('$53.60');

    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByTestId('checkout-total')).toHaveText('$53.60');
  });

  test('back to cart returns to the shop with the cart intact', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByRole('region', { name: 'Checkout' })).toBeVisible();

    await page.getByRole('button', { name: 'Back to cart' }).click();

    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Checkout' })).toBeHidden();
    expect(await cartProductNames(page)).toEqual(['Colombia Supremo']);
    await expect(cartBadge(page)).toHaveText('Cart (1)');
  });

  test('empty fields are reported and the order is not placed', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByText('Name is required')).toBeVisible();
    await expect(page.getByText('Email is required')).toBeVisible();
    await expect(page.getByText('Address is required')).toBeVisible();

    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    await expect(page.getByRole('region', { name: 'Checkout' })).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (1)');
  });

  test('an invalid email address is reported', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Email').fill('jane@example');
    await page.getByLabel('Address').fill('1 Coffee Street');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByText('Enter a valid email address')).toBeVisible();
    await expect(page.getByText('Email is required')).toBeHidden();
    await expect(page.getByText('Name is required')).toBeHidden();
    await expect(page.getByText('Address is required')).toBeHidden();

    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    await expect(cartBadge(page)).toHaveText('Cart (1)');
  });

  test('a valid order is placed and confirmed', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Email').fill('jane@example.com');
    await page.getByLabel('Address').fill('1 Coffee Street');
    await page.getByRole('button', { name: 'Place order' }).click();

    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Jane Doe!' })).toBeVisible();
    await expect(confirmation.getByText('Order total: $20.00')).toBeVisible();
    await expect(confirmation.getByText(/BB-\d{5}/)).toBeVisible();
  });

  test('the confirmation shows the total including discount and shipping', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await applyPromo(page, 'SAVE10');
    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByLabel('Name').fill('Ada Lovelace');
    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByLabel('Address').fill('2 Tea Road');
    await page.getByRole('button', { name: 'Place order' }).click();

    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!' })).toBeVisible();
    await expect(confirmation.getByText('Order total: $53.60')).toBeVisible();
    await expect(confirmation.getByText(/BB-\d{5}/)).toBeVisible();
  });

  test('the cart is empty after the order is placed', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();

    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Email').fill('jane@example.com');
    await page.getByLabel('Address').fill('1 Coffee Street');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeVisible();
    await expect(cartBadge(page)).toHaveText('Cart (0)');

    await page.getByRole('button', { name: 'Continue shopping' }).click();

    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    expect(await cartProductNames(page)).toEqual([]);
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('continue shopping returns to the shop', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Email').fill('jane@example.com');
    await page.getByLabel('Address').fill('1 Coffee Street');
    await page.getByRole('button', { name: 'Place order' }).click();

    await page.getByRole('button', { name: 'Continue shopping' }).click();

    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    await expect(productCard(page, 'Colombia Supremo')).toBeVisible();
  });
});
