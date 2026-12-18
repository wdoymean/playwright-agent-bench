import { expect, test } from '@playwright/test';
import {
  addToCart,
  cartCount,
  cartItems,
  cartLine,
  cartPanel,
  checkoutButton,
  expectCartCount,
  expectTotals,
  productCard,
  quantityOf,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('empty cart shows a message and a disabled Checkout button', async ({ page }) => {
  await expectCartCount(page, 0);
  await expect(cartPanel(page).getByText('Your cart is empty')).toBeVisible();
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(0);
  await expect(checkoutButton(page)).toBeDisabled();
});

test('Add to cart adds one unit; adding the same product again increases its quantity', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo');

  await expectCartCount(page, 1);
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(1);
  await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
  await expect(cartLine(page, 'Colombia Supremo')).toContainText('Colombia Supremo');
  await expect(cartLine(page, 'Colombia Supremo')).toContainText('$15.00');

  await addToCart(page, 'Colombia Supremo');

  await expectCartCount(page, 2);
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(1);
  await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
  // line total is price x quantity
  await expect(cartLine(page, 'Colombia Supremo')).toContainText('$30.00');
  await expect(cartPanel(page).getByText('Your cart is empty')).toBeHidden();
  await expect(checkoutButton(page)).toBeEnabled();
});

test('the header count is the total number of units, not the number of products', async ({
  page,
}) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await addToCart(page, 'Ethiopia Yirgacheffe');
  await addToCart(page, 'Ceramic Dripper', 2);

  await expectCartCount(page, 5);
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(3);
  await expect(cartCount(page)).toHaveText('Cart (5)');
});

test('each cart line shows the product name, quantity, line total and three buttons', async ({
  page,
}) => {
  await addToCart(page, 'Chamomile', 3);

  const line = cartLine(page, 'Chamomile');
  await expect(line).toHaveCount(1);
  await expect(line).toContainText('Chamomile');
  await expect(quantityOf(page, 'Chamomile')).toHaveText('3');
  await expect(line).toContainText('$24.00');
  await expect(line.getByRole('button', { name: 'Decrease quantity of Chamomile' })).toBeVisible();
  await expect(line.getByRole('button', { name: 'Increase quantity of Chamomile' })).toBeVisible();
  await expect(line.getByRole('button', { name: 'Remove Chamomile' })).toBeVisible();
});

test('decreasing the quantity of a single-unit line removes that line', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Ethiopia Yirgacheffe');
  await addToCart(page, 'Colombia Supremo');

  await expectCartCount(page, 3);
  await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');

  await cartLine(page, 'Ethiopia Yirgacheffe')
    .getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })
    .click();

  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(1);
  await expectCartCount(page, 2);

  // decreasing a line with quantity 2 only lowers it to 1
  await cartLine(page, 'Colombia Supremo')
    .getByRole('button', { name: 'Decrease quantity of Colombia Supremo' })
    .click();
  await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('1');
  await expectCartCount(page, 1);

  // now it is the last unit, so decreasing removes the line
  await cartLine(page, 'Colombia Supremo')
    .getByRole('button', { name: 'Decrease quantity of Colombia Supremo' })
    .click();
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(0);
  await expectCartCount(page, 0);
  await expect(cartPanel(page).getByText('Your cart is empty')).toBeVisible();
  await expect(checkoutButton(page)).toBeDisabled();
});

test('Remove removes only that product line', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await addToCart(page, 'Sencha Green Tea');
  await addToCart(page, 'Chamomile');

  await expect(cartItems(page).getByRole('listitem')).toHaveCount(3);

  await cartLine(page, 'Sencha Green Tea')
    .getByRole('button', { name: 'Remove Sencha Green Tea' })
    .click();

  await expect(cartLine(page, 'Sencha Green Tea')).toHaveCount(0);
  await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
  await expect(quantityOf(page, 'Chamomile')).toHaveText('1');
  await expectCartCount(page, 3);
  await expect(checkoutButton(page)).toBeEnabled();
});

test('a line can never exceed the available stock', async ({ page }) => {
  // Pour-Over Kettle has 2 units in stock
  await addToCart(page, 'Pour-Over Kettle', 2);

  await expectCartCount(page, 2);
  await expect(quantityOf(page, 'Pour-Over Kettle')).toHaveText('2');
  await expect(
    productCard(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' }),
  ).toBeDisabled();
  const increase = cartLine(page, 'Pour-Over Kettle').getByRole('button', {
    name: 'Increase quantity of Pour-Over Kettle',
  });
  await expect(increase).toBeDisabled();

  // after giving one unit back, both buttons work again
  await cartLine(page, 'Pour-Over Kettle')
    .getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' })
    .click();

  await expectCartCount(page, 1);
  await expect(
    productCard(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' }),
  ).toBeEnabled();
  await expect(increase).toBeEnabled();

  await increase.click();
  await expect(quantityOf(page, 'Pour-Over Kettle')).toHaveText('2');
  await expectCartCount(page, 2);
  await expect(increase).toBeDisabled();
});

test('the cart survives a page reload', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await addToCart(page, 'Chamomile');
  await expectCartCount(page, 3);

  await page.reload();

  await expectCartCount(page, 3);
  await expect(quantityOf(page, 'Colombia Supremo')).toHaveText('2');
  await expect(quantityOf(page, 'Chamomile')).toHaveText('1');
  await expectTotals(page, { subtotal: '$38.00', shipping: '$5.00', total: '$43.00' });
  await expect(checkoutButton(page)).toBeEnabled();
});
