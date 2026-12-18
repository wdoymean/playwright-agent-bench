import { Page, expect, test } from '@playwright/test';
import {
  addToCart,
  addToCartButton,
  cartLine,
  cartLines,
  cartPanel,
  checkoutButton,
  decreaseButton,
  expectCartCount,
  increaseButton,
  lineQuantity,
  money,
  priceOf,
  product,
  removeButton,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const emptyMessage = (page: Page) => cartPanel(page).getByText('Your cart is empty', { exact: true });

test.describe('Cart', () => {
  test('starts empty: "Your cart is empty" and a disabled Checkout button', async ({ page }) => {
    await expect(emptyMessage(page)).toBeVisible();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(checkoutButton(page)).toBeDisabled();
    await expectCartCount(page, 0);
  });

  test('adding a product creates one line with quantity 1 and the unit price as line total', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');

    await expectCartCount(page, 1);
    const line = cartLine(page, 'Colombia Supremo');
    await expect(line).toBeVisible();
    await expect(line).toContainText('Colombia Supremo');
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');
    await expect(line).toContainText(priceOf('Colombia Supremo'));
    await expect(checkoutButton(page)).toBeEnabled();
    await expect(emptyMessage(page)).toBeHidden();
  });

  test('adding the same product again increases its quantity instead of adding a line', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);

    await expectCartCount(page, 2);
    await expect(cartLines(page)).toHaveCount(1);
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    // line total = price x quantity
    await expect(cartLine(page, 'Colombia Supremo')).toContainText(money(product('Colombia Supremo').cents * 2));
  });

  test('the header counts units, not products', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Chamomile', 1);

    await expect(cartLines(page)).toHaveCount(2);
    await expectCartCount(page, 3);
  });

  test('each cart line offers decrease, increase and remove buttons plus its line total', async ({ page }) => {
    await addToCart(page, 'Chamomile', 3);

    const line = cartLine(page, 'Chamomile');
    await expect(line).toContainText('Chamomile');
    await expect(decreaseButton(page, 'Chamomile')).toBeEnabled();
    await expect(increaseButton(page, 'Chamomile')).toBeEnabled();
    await expect(removeButton(page, 'Chamomile')).toBeEnabled();
    await expect(line).toContainText(money(product('Chamomile').cents * 3));
  });

  test('the increase button adds one unit', async ({ page }) => {
    await addToCart(page, 'Chamomile');

    await increaseButton(page, 'Chamomile').click();

    await expect(lineQuantity(page, 'Chamomile')).toHaveText('2');
    await expectCartCount(page, 2);
    await expect(cartLine(page, 'Chamomile')).toContainText(money(product('Chamomile').cents * 2));
  });

  test('the decrease button removes one unit', async ({ page }) => {
    await addToCart(page, 'Chamomile', 3);

    await decreaseButton(page, 'Chamomile').click();

    await expect(lineQuantity(page, 'Chamomile')).toHaveText('2');
    await expectCartCount(page, 2);
  });

  test('decreasing the quantity of a line with quantity 1 removes the line', async ({ page }) => {
    await addToCart(page, 'Chamomile');

    await decreaseButton(page, 'Chamomile').click();

    await expect(cartLines(page)).toHaveCount(0);
    await expectCartCount(page, 0);
    await expect(emptyMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('"Remove <product>" removes only that product line', async ({ page }) => {
    await addToCart(page, 'Chamomile', 2);
    await addToCart(page, 'Colombia Supremo', 1);

    await removeButton(page, 'Chamomile').click();

    await expect(cartLine(page, 'Chamomile')).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('1');
    await expectCartCount(page, 1);
  });

  test('a product cannot exceed its stock: both buttons are disabled at the limit', async ({ page }) => {
    // Pour-Over Kettle: 2 in stock
    await addToCart(page, 'Pour-Over Kettle', 2);

    await expect(lineQuantity(page, 'Pour-Over Kettle')).toHaveText('2');
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expectCartCount(page, 2);

    // going below the limit enables both again
    await decreaseButton(page, 'Pour-Over Kettle').click();
    await expect(lineQuantity(page, 'Pour-Over Kettle')).toHaveText('1');
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeEnabled();
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeEnabled();

    // and reaching the limit again disables them once more
    await addToCartButton(page, 'Pour-Over Kettle').click();
    await expect(lineQuantity(page, 'Pour-Over Kettle')).toHaveText('2');
    await expect(addToCartButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(increaseButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expectCartCount(page, 2);
  });

  test('the stock limit is per product', async ({ page }) => {
    // House Espresso Blend: 3 in stock
    await addToCart(page, 'House Espresso Blend', 3);
    await expect(addToCartButton(page, 'House Espresso Blend')).toBeDisabled();
    await expect(increaseButton(page, 'House Espresso Blend')).toBeDisabled();

    // another product is unaffected and can still be added
    await addToCart(page, 'Chamomile', 2);
    await expect(increaseButton(page, 'Chamomile')).toBeEnabled();
    await expect(addToCartButton(page, 'Chamomile')).toBeEnabled();
    await expectCartCount(page, 5);
  });

  test('the cart survives a page reload', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Ceramic Dripper', 1);

    await page.reload();

    await expectCartCount(page, 3);
    await expect(cartLines(page)).toHaveCount(2);
    await expect(lineQuantity(page, 'Colombia Supremo')).toHaveText('2');
    await expect(lineQuantity(page, 'Ceramic Dripper')).toHaveText('1');
    await expect(cartLine(page, 'Colombia Supremo')).toContainText(money(product('Colombia Supremo').cents * 2));
  });
});
