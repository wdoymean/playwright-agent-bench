import { test, expect } from '@playwright/test';
import {
  P,
  addToCart,
  cartLine,
  cartPanel,
  checkoutButton,
  headerCount,
  productCard,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('empty cart shows message, Cart (0) and disabled Checkout', async ({ page }) => {
    await expect(cartPanel(page).getByText('Your cart is empty')).toBeVisible();
    await expect(headerCount(page)).toContainText('Cart (0)');
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('Add to cart adds one unit with name, quantity and line total', async ({ page }) => {
    await addToCart(page, P.colombia);
    const line = cartLine(page, P.colombia);
    await expect(line).toBeVisible();
    await expect(line).toContainText('$15.00');
    await expect(line.getByText('1', { exact: true })).toBeVisible();
    await expect(line.getByRole('button', { name: `Decrease quantity of ${P.colombia}` })).toBeVisible();
    await expect(line.getByRole('button', { name: `Increase quantity of ${P.colombia}` })).toBeVisible();
    await expect(line.getByRole('button', { name: `Remove ${P.colombia}` })).toBeVisible();
    await expect(cartPanel(page).getByText('Your cart is empty')).toBeHidden();
    await expect(checkoutButton(page)).toBeEnabled();
  });

  test('adding the same product again increases its quantity by one', async ({ page }) => {
    await addToCart(page, P.ethiopia);
    await addToCart(page, P.ethiopia);
    const line = cartLine(page, P.ethiopia);
    await expect(line.getByText('2', { exact: true })).toBeVisible();
    await expect(line).toContainText('$36.00');
    await expect(page.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(1);
  });

  test('header count is total units, not number of products', async ({ page }) => {
    await addToCart(page, P.ethiopia);
    await addToCart(page, P.ethiopia);
    await addToCart(page, P.chamomile);
    await expect(headerCount(page)).toContainText('Cart (3)');
    await expect(headerCount(page)).not.toContainText('Cart (2)');
  });

  test('Increase button raises quantity and line total', async ({ page }) => {
    await addToCart(page, P.chamomile);
    await cartLine(page, P.chamomile).getByRole('button', { name: `Increase quantity of ${P.chamomile}` }).click();
    const line = cartLine(page, P.chamomile);
    await expect(line.getByText('2', { exact: true })).toBeVisible();
    await expect(line).toContainText('$16.00');
    await expect(headerCount(page)).toContainText('Cart (2)');
  });

  test('Decrease button lowers quantity of a line above 1', async ({ page }) => {
    await addToCart(page, P.ethiopia);
    await addToCart(page, P.ethiopia);
    await cartLine(page, P.ethiopia).getByRole('button', { name: `Decrease quantity of ${P.ethiopia}` }).click();
    const line = cartLine(page, P.ethiopia);
    await expect(line.getByText('1', { exact: true })).toBeVisible();
    await expect(line).toContainText('$18.00');
    await expect(headerCount(page)).toContainText('Cart (1)');
  });

  test('decreasing a line with quantity 1 removes the line', async ({ page }) => {
    await addToCart(page, P.sencha);
    await cartLine(page, P.sencha).getByRole('button', { name: `Decrease quantity of ${P.sencha}` }).click();
    await expect(cartLine(page, P.sencha)).toHaveCount(0);
    await expect(cartPanel(page).getByText('Your cart is empty')).toBeVisible();
    await expect(headerCount(page)).toContainText('Cart (0)');
  });

  test('Remove deletes only that product line', async ({ page }) => {
    await addToCart(page, P.colombia);
    await addToCart(page, P.colombia);
    await addToCart(page, P.kettle);
    await cartLine(page, P.colombia).getByRole('button', { name: `Remove ${P.colombia}` }).click();
    await expect(cartLine(page, P.colombia)).toHaveCount(0);
    await expect(cartLine(page, P.kettle)).toBeVisible();
    await expect(page.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(1);
    await expect(headerCount(page)).toContainText('Cart (1)');
  });

  test('cart contents survive a page reload', async ({ page }) => {
    await addToCart(page, P.house);
    await addToCart(page, P.house);
    await addToCart(page, P.dripper);
    await page.reload();
    await expect(headerCount(page)).toContainText('Cart (3)');
    await expect(cartLine(page, P.house).getByText('2', { exact: true })).toBeVisible();
    await expect(cartLine(page, P.house)).toContainText('$50.00');
    await expect(cartLine(page, P.dripper)).toContainText('$22.00');
  });

  test.describe('Stock limit', () => {
    test('cannot add more units than stock; Add to cart and increase become disabled', async ({ page }) => {
      // Pour-Over Kettle has 2 in stock.
      await addToCart(page, P.kettle);
      await addToCart(page, P.kettle);
      await expect(cartLine(page, P.kettle).getByText('2', { exact: true })).toBeVisible();
      await expect(productCard(page, P.kettle).getByRole('button', { name: 'Add to cart' })).toBeDisabled();
      await expect(
        cartLine(page, P.kettle).getByRole('button', { name: `Increase quantity of ${P.kettle}` }),
      ).toBeDisabled();
      await expect(headerCount(page)).toContainText('Cart (2)');
    });

    test('decreasing below stock re-enables adding', async ({ page }) => {
      await addToCart(page, P.kettle);
      await addToCart(page, P.kettle);
      await cartLine(page, P.kettle).getByRole('button', { name: `Decrease quantity of ${P.kettle}` }).click();
      await expect(productCard(page, P.kettle).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
      await expect(
        cartLine(page, P.kettle).getByRole('button', { name: `Increase quantity of ${P.kettle}` }),
      ).toBeEnabled();
    });

    test('a product with 3 in stock can be bought 3 times but not a 4th', async ({ page }) => {
      await addToCart(page, P.house);
      await addToCart(page, P.house);
      await addToCart(page, P.house);
      await expect(cartLine(page, P.house).getByText('3', { exact: true })).toBeVisible();
      await expect(productCard(page, P.house).getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    });
  });
});
