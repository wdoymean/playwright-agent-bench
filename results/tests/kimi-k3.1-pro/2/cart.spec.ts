import { expect, test } from '@playwright/test';
import {
  PRODUCTS,
  addToCart,
  applyPromo,
  cart,
  cartLine,
  expectCartCount,
  expectLineQuantity,
  expectTotals,
  money,
  productCard,
} from './shop';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('starts empty and disables checkout for an empty cart', async ({ page }) => {
  await expectCartCount(page, 0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(
    cart(page).getByRole('list', { name: 'Cart items', exact: true }).getByRole('listitem'),
  ).toHaveCount(0);
  await expect(cart(page).getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();
});

test('adds units, increments and decrements quantity, and updates unit count and line totals', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');
  await expectCartCount(page, 1);
  await expectLineQuantity(page, 'Colombia Supremo', 1);
  await expect(cartLine(page, 'Colombia Supremo').getByText('$15.00', { exact: true })).toBeVisible();
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeHidden();
  await expect(cart(page).getByRole('button', { name: 'Checkout', exact: true })).toBeEnabled();

  await addToCart(page, 'Colombia Supremo');
  await expectCartCount(page, 2);
  await expectLineQuantity(page, 'Colombia Supremo', 2);
  await expect(cartLine(page, 'Colombia Supremo').getByText('$30.00', { exact: true })).toBeVisible();

  await cartLine(page, 'Colombia Supremo')
    .getByRole('button', { name: 'Increase quantity of Colombia Supremo', exact: true })
    .click();
  await expectCartCount(page, 3);
  await expectLineQuantity(page, 'Colombia Supremo', 3);
  await expect(cartLine(page, 'Colombia Supremo').getByText('$45.00', { exact: true })).toBeVisible();

  await cartLine(page, 'Colombia Supremo')
    .getByRole('button', { name: 'Decrease quantity of Colombia Supremo', exact: true })
    .click();
  await expectCartCount(page, 2);
  await expectLineQuantity(page, 'Colombia Supremo', 2);
  await expect(cartLine(page, 'Colombia Supremo').getByText('$30.00', { exact: true })).toBeVisible();

  // Three units across two products is not two cart units.
  await addToCart(page, 'Chamomile');
  await expectCartCount(page, 3);
  await expectLineQuantity(page, 'Chamomile', 1);
});

test('remove affects only its line and decreasing a quantity of one removes that line', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await addToCart(page, 'Chamomile');

  await cartLine(page, 'Colombia Supremo')
    .getByRole('button', { name: 'Remove Colombia Supremo', exact: true })
    .click();

  await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
  await expect(cartLine(page, 'Chamomile')).toBeVisible();
  await expectLineQuantity(page, 'Chamomile', 1);
  await expectCartCount(page, 1);
  await expectTotals(page, { subtotal: '$8.00', shipping: '$5.00', total: '$13.00' });

  await cartLine(page, 'Chamomile')
    .getByRole('button', { name: 'Decrease quantity of Chamomile', exact: true })
    .click();

  await expect(cartLine(page, 'Chamomile')).toHaveCount(0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expectCartCount(page, 0);
  await expect(cart(page).getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();
});

test('increasing from the cart can reach the stock cap and decreasing re-enables adding', async ({
  page,
}) => {
  await addToCart(page, 'House Espresso Blend');
  const line = cartLine(page, 'House Espresso Blend');
  const increase = line.getByRole('button', {
    name: 'Increase quantity of House Espresso Blend',
    exact: true,
  });
  const addButton = productCard(page, 'House Espresso Blend').getByRole('button', {
    name: 'Add to cart',
    exact: true,
  });

  await increase.click();
  await increase.click();
  await expectLineQuantity(page, 'House Espresso Blend', 3);
  await expect(increase).toBeDisabled();
  await expect(addButton).toBeDisabled();

  await line
    .getByRole('button', { name: 'Decrease quantity of House Espresso Blend', exact: true })
    .click();
  await expectLineQuantity(page, 'House Espresso Blend', 2);
  await expect(increase).toBeEnabled();
  await expect(addButton).toBeEnabled();
});

for (const product of PRODUCTS.filter(({ stock }) => stock > 0)) {
  test(`enforces the stock limit for ${product.name}`, async ({ page }) => {
    await addToCart(page, product.name, product.stock);

    const line = cartLine(page, product.name);
    await expectLineQuantity(page, product.name, product.stock);
    await expectCartCount(page, product.stock);
    await expect(line.getByText(money(product.price * product.stock), { exact: true })).toBeVisible();
    await expect(
      productCard(page, product.name).getByRole('button', { name: 'Add to cart', exact: true }),
    ).toBeDisabled();
    await expect(
      line.getByRole('button', { name: `Increase quantity of ${product.name}`, exact: true }),
    ).toBeDisabled();
  });
}

test('keeps the out-of-stock product unavailable', async ({ page }) => {
  const card = productCard(page, 'Earl Grey');
  await expect(card.getByText('Out of stock', { exact: true })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Add to cart', exact: true })).toBeDisabled();
  await expect(cartLine(page, 'Earl Grey')).toHaveCount(0);
  await expectCartCount(page, 0);
});

test('cart contents survive reload while the promo code and its discount do not', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 2);
  await addToCart(page, 'Colombia Supremo');
  await applyPromo(page, 'SAVE10');
  await expectTotals(page, {
    subtotal: '$51.00',
    discount: '-$5.10',
    shipping: '$5.00',
    total: '$50.90',
  });

  await page.reload();

  await expectCartCount(page, 3);
  await expectLineQuantity(page, 'Ethiopia Yirgacheffe', 2);
  await expectLineQuantity(page, 'Colombia Supremo', 1);
  await expect(cartLine(page, 'Ethiopia Yirgacheffe').getByText('$36.00', { exact: true })).toBeVisible();
  await expect(cartLine(page, 'Colombia Supremo').getByText('$15.00', { exact: true })).toBeVisible();
  await expect(cart(page).getByRole('textbox', { name: 'Promo code', exact: true })).toHaveValue('');
  await expect(cart(page).getByRole('status')).toHaveText('');
  await expectTotals(page, { subtotal: '$51.00', shipping: 'Free', total: '$51.00' });
});
