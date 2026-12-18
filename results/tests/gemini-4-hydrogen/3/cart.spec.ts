import { test, expect } from '@playwright/test';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('starts empty with Cart (0), empty message, and disabled Checkout button', async ({ page }) => {
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    const cart = page.getByRole('complementary', { name: 'Cart' });
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(0);
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('adding items updates quantities, line totals, and total unit count in header', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });
    const cartItems = cart.getByRole('list', { name: 'Cart items' });
    const banner = page.getByRole('banner');

    await products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(banner).toContainText('Cart (1)');
    await expect(cart.getByText('Your cart is empty')).toBeHidden();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeEnabled();

    const ethiopiaLine = cartItems.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await expect(ethiopiaLine).toContainText('Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('$18.00');
    await expect(ethiopiaLine).toContainText('1');
    await expect(ethiopiaLine.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(ethiopiaLine.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(ethiopiaLine.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })).toBeVisible();

    await products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(banner).toContainText('Cart (2)');
    await expect(ethiopiaLine).toContainText('$36.00');
    await expect(ethiopiaLine).toContainText('2');

    await products.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(banner).toContainText('Cart (3)');
    await expect(cartItems.getByRole('listitem')).toHaveCount(2);
    const colombiaLine = cartItems.getByRole('listitem', { name: 'Colombia Supremo' });
    await expect(colombiaLine).toContainText('$15.00');
    await expect(colombiaLine).toContainText('1');
  });

  test('enforces stock limits and disables Add to cart and increase buttons when stock is reached', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cartItems = page.getByRole('list', { name: 'Cart items' });

    // Pour-Over Kettle has stock 2
    const kettleCard = products.getByRole('listitem', { name: 'Pour-Over Kettle' });
    const kettleAdd = kettleCard.getByRole('button', { name: 'Add to cart' });

    await kettleAdd.click();
    const kettleLine = cartItems.getByRole('listitem', { name: 'Pour-Over Kettle' });
    const kettleInc = kettleLine.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' });
    const kettleDec = kettleLine.getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' });

    await expect(kettleAdd).toBeEnabled();
    await expect(kettleInc).toBeEnabled();

    await kettleInc.click();
    await expect(kettleLine).toContainText('2');
    await expect(kettleLine).toContainText('$90.00');
    await expect(kettleAdd).toBeDisabled();
    await expect(kettleInc).toBeDisabled();

    await kettleDec.click();
    await expect(kettleLine).toContainText('1');
    await expect(kettleAdd).toBeEnabled();
    await expect(kettleInc).toBeEnabled();
  });

  test('decrease removes line at quantity 1 and Remove removes only that product line', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });
    const cartItems = cart.getByRole('list', { name: 'Cart items' });
    const banner = page.getByRole('banner');

    await products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();
    await products.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();
    await products.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(banner).toContainText('Cart (3)');

    // Remove Ethiopia Yirgacheffe (qty 2) leaves Chamomile intact
    await cartItems.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }).click();
    await expect(cartItems.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' })).toHaveCount(0);
    await expect(cartItems.getByRole('listitem', { name: 'Chamomile' })).toHaveCount(1);
    await expect(banner).toContainText('Cart (1)');

    // Decreasing Chamomile from 1 removes it and leaves cart empty
    await cartItems.getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();
    await expect(cartItems.getByRole('listitem')).toHaveCount(0);
    await expect(banner).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('cart contents survive a page reload while promo code does not', async ({ page }) => {
    const products = page.getByRole('list', { name: 'Products' });
    const cart = page.getByRole('complementary', { name: 'Cart' });
    const cartItems = cart.getByRole('list', { name: 'Cart items' });

    // Add 2x Pour-Over Kettle (reaches stock limit 2) and 1x Chamomile
    const kettleAdd = products.getByRole('listitem', { name: 'Pour-Over Kettle' }).getByRole('button', { name: 'Add to cart' });
    await kettleAdd.click();
    await kettleAdd.click();
    await products.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(cart.getByRole('term').filter({ hasText: 'Discount' })).toBeVisible();

    await page.reload();

    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    await expect(cartItems.getByRole('listitem', { name: 'Pour-Over Kettle' })).toContainText('2');
    await expect(cartItems.getByRole('listitem', { name: 'Pour-Over Kettle' })).toContainText('$90.00');
    await expect(cartItems.getByRole('listitem', { name: 'Chamomile' })).toContainText('1');
    await expect(cartItems.getByRole('listitem', { name: 'Chamomile' })).toContainText('$8.00');

    // Stock limit state still enforced after reload
    await expect(kettleAdd).toBeDisabled();
    await expect(cartItems.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();

    // Promo code is cleared after reload
    await expect(cart.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    await expect(cart.getByRole('status')).toHaveText('');
    await expect(cart.getByRole('term').filter({ hasText: 'Discount' })).toHaveCount(0);
    await expect(cart.locator('dt', { hasText: /^Total$/ }).locator('+ dd')).toHaveText('$98.00');
  });
});
