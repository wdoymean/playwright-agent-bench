import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cart,
  cartLine,
  expectCartCount,
  expectLineQuantity,
  expectTotals,
  productList,
} from './shop';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('checkout shows the order total and form, and Back to cart preserves the order', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');
  await cart(page).getByRole('button', { name: 'Checkout', exact: true }).click();

  const checkout = page.getByRole('region', { name: 'Checkout', exact: true });
  await expect(checkout.getByRole('heading', { name: 'Checkout', exact: true })).toBeVisible();
  await expect(checkout.getByText('Order total: $20.00', { exact: true })).toBeVisible();
  for (const field of ['Name', 'Email', 'Address']) {
    await expect(checkout.getByRole('textbox', { name: field, exact: true })).toBeVisible();
    await expect(checkout.getByRole('textbox', { name: field, exact: true })).toHaveValue('');
  }
  await expect(checkout.getByRole('button', { name: 'Place order', exact: true })).toBeVisible();

  await checkout.getByRole('button', { name: 'Back to cart', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Checkout', exact: true })).toHaveCount(0);
  await expect(productList(page)).toBeVisible();
  await expectCartCount(page, 1);
  await expectLineQuantity(page, 'Colombia Supremo', 1);
  await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
});

test('place order validates required fields and the email format without placing the order', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');
  await cart(page).getByRole('button', { name: 'Checkout', exact: true }).click();
  const checkout = page.getByRole('region', { name: 'Checkout', exact: true });
  const placeOrder = checkout.getByRole('button', { name: 'Place order', exact: true });

  await expect(checkout.getByText('Name is required', { exact: true })).toHaveCount(0);
  await expect(checkout.getByText('Email is required', { exact: true })).toHaveCount(0);
  await expect(checkout.getByText('Address is required', { exact: true })).toHaveCount(0);

  await placeOrder.click();
  await expect(checkout.getByText('Name is required', { exact: true })).toBeVisible();
  await expect(checkout.getByText('Email is required', { exact: true })).toBeVisible();
  await expect(checkout.getByText('Address is required', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Order confirmation', exact: true })).toHaveCount(0);
  await expectCartCount(page, 1);

  await checkout.getByRole('textbox', { name: 'Name', exact: true }).fill('Ada Lovelace');
  await checkout.getByRole('textbox', { name: 'Address', exact: true }).fill('1 Brew Street');
  await checkout.getByRole('textbox', { name: 'Email', exact: true }).fill('ada@example');
  await expect(checkout.getByText('Enter a valid email address', { exact: true })).toHaveCount(0);
  await placeOrder.click();

  await expect(checkout.getByText('Enter a valid email address', { exact: true })).toBeVisible();
  await expect(checkout.getByText('Name is required', { exact: true })).toHaveCount(0);
  await expect(checkout.getByText('Email is required', { exact: true })).toHaveCount(0);
  await expect(checkout.getByText('Address is required', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Order confirmation', exact: true })).toHaveCount(0);
  await expect(checkout).toBeVisible();
  await expectCartCount(page, 1);
});

test('a valid order confirms the name and final total, issues an order number, and empties the cart', async ({
  page,
}) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');
  await expectTotals(page, {
    subtotal: '$54.00',
    discount: '-$5.40',
    shipping: '$5.00',
    total: '$53.60',
  });

  await cart(page).getByRole('button', { name: 'Checkout', exact: true }).click();
  const checkout = page.getByRole('region', { name: 'Checkout', exact: true });
  await expect(checkout.getByText('Order total: $53.60', { exact: true })).toBeVisible();
  await checkout.getByRole('textbox', { name: 'Name', exact: true }).fill('Ada Lovelace');
  await checkout.getByRole('textbox', { name: 'Email', exact: true }).fill('ada@example.com');
  await checkout.getByRole('textbox', { name: 'Address', exact: true }).fill('1 Brew Street');
  await checkout.getByRole('button', { name: 'Place order', exact: true }).click();

  const confirmation = page.getByRole('region', { name: 'Order confirmation', exact: true });
  await expect(
    confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!', exact: true }),
  ).toBeVisible();
  await expect(confirmation.getByText('Order total: $53.60', { exact: true })).toBeVisible();
  await expect(confirmation.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Checkout', exact: true })).toHaveCount(0);
  await expectCartCount(page, 0);
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(cart(page).getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();

  await confirmation.getByRole('button', { name: 'Continue shopping', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Order confirmation', exact: true })).toHaveCount(0);
  await expect(productList(page)).toBeVisible();
  await expectCartCount(page, 0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();

  await page.reload();
  await expectCartCount(page, 0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(cart(page).getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();
});
