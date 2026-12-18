import { test, expect } from '@playwright/test';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('empty cart displays "Your cart is empty", disabled Checkout button, and Cart (0)', async ({ page }) => {
    const banner = page.getByRole('banner');
    await expect(banner).toContainText('Cart (0)');

    const cart = page.getByRole('complementary', { name: 'Cart' });
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(0);
  });

  test('adding a product updates header count, adds cart item with quantity and line total', async ({ page }) => {
    const banner = page.getByRole('banner');
    const cart = page.getByRole('complementary', { name: 'Cart' });

    // Add 1 Ethiopia Yirgacheffe ($18.00)
    await page.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(banner).toContainText('Cart (1)');
    await expect(cart.getByText('Your cart is empty')).not.toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeEnabled();

    const item = cart.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await expect(item).toBeVisible();
    await expect(item).toContainText('Ethiopia Yirgacheffe');
    await expect(item).toContainText('1');
    await expect(item).toContainText('$18.00');

    // Add another Ethiopia Yirgacheffe
    await page.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(banner).toContainText('Cart (2)');
    await expect(item).toContainText('2');
    await expect(item).toContainText('$36.00');

    // Add Colombia Supremo ($15.00)
    await page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(banner).toContainText('Cart (3)');

    const colombiaItem = cart.getByRole('listitem', { name: 'Colombia Supremo' });
    await expect(colombiaItem).toBeVisible();
    await expect(colombiaItem).toContainText('1');
    await expect(colombiaItem).toContainText('$15.00');
  });

  test('cart line items have decrease, increase, and remove buttons', async ({ page }) => {
    const cart = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    await page.getByRole('listitem', { name: 'Ceramic Dripper' }).getByRole('button', { name: 'Add to cart' }).click();
    const item = cart.getByRole('listitem', { name: 'Ceramic Dripper' });

    const decBtn = item.getByRole('button', { name: 'Decrease quantity of Ceramic Dripper' });
    const incBtn = item.getByRole('button', { name: 'Increase quantity of Ceramic Dripper' });
    const remBtn = item.getByRole('button', { name: 'Remove Ceramic Dripper' });

    await expect(decBtn).toBeVisible();
    await expect(incBtn).toBeVisible();
    await expect(remBtn).toBeVisible();

    // Increase using cart button
    await incBtn.click();
    await expect(item).toContainText('2');
    await expect(item).toContainText('$44.00');
    await expect(banner).toContainText('Cart (2)');

    // Decrease using cart button
    await decBtn.click();
    await expect(item).toContainText('1');
    await expect(item).toContainText('$22.00');
    await expect(banner).toContainText('Cart (1)');
  });

  test('decreasing quantity of a line with quantity 1 removes the line from cart', async ({ page }) => {
    const cart = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    await page.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();
    const item = cart.getByRole('listitem', { name: 'Chamomile' });
    await expect(item).toBeVisible();

    await item.getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();
    await expect(cart.getByRole('listitem', { name: 'Chamomile' })).toHaveCount(0);
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(banner).toContainText('Cart (0)');
  });

  test('remove button removes that product line only, regardless of quantity', async ({ page }) => {
    const cart = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    // Add 2 Pour-Over Kettle and 1 Colombia Supremo
    await page.getByRole('listitem', { name: 'Pour-Over Kettle' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('listitem', { name: 'Pour-Over Kettle' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(banner).toContainText('Cart (3)');

    // Remove Pour-Over Kettle
    await cart.getByRole('button', { name: 'Remove Pour-Over Kettle' }).click();

    await expect(cart.getByRole('listitem', { name: 'Pour-Over Kettle' })).toHaveCount(0);
    await expect(cart.getByRole('listitem', { name: 'Colombia Supremo' })).toBeVisible();
    await expect(banner).toContainText('Cart (1)');
  });

  test('stock limit enforcement: cannot exceed available stock', async ({ page }) => {
    // Pour-Over Kettle has 2 in stock
    const kettleCatalogItem = page.getByRole('listitem', { name: 'Pour-Over Kettle' });
    const kettleAddToCart = kettleCatalogItem.getByRole('button', { name: 'Add to cart' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    // Add 1
    await kettleAddToCart.click();
    await expect(kettleAddToCart).toBeEnabled();

    // Add 2nd (max stock)
    await kettleAddToCart.click();

    // Both Add to cart button on catalog and Increase button in cart must be disabled
    await expect(kettleAddToCart).toBeDisabled();
    const kettleCartItem = cart.getByRole('listitem', { name: 'Pour-Over Kettle' });
    const kettleIncBtn = kettleCartItem.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' });
    await expect(kettleIncBtn).toBeDisabled();

    // Decrease quantity by 1
    await kettleCartItem.getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' }).click();

    // Both should be re-enabled
    await expect(kettleAddToCart).toBeEnabled();
    await expect(kettleIncBtn).toBeEnabled();

    // Increase back to 2 via cart button
    await kettleIncBtn.click();
    await expect(kettleAddToCart).toBeDisabled();
    await expect(kettleIncBtn).toBeDisabled();
  });

  test('stock limit enforcement for product with stock 3 (House Espresso Blend)', async ({ page }) => {
    const espressoCatalogItem = page.getByRole('listitem', { name: 'House Espresso Blend' });
    const addToCart = espressoCatalogItem.getByRole('button', { name: 'Add to cart' });
    const cart = page.getByRole('complementary', { name: 'Cart' });

    for (let i = 0; i < 3; i++) {
      await addToCart.click();
    }

    await expect(addToCart).toBeDisabled();
    const cartItem = cart.getByRole('listitem', { name: 'House Espresso Blend' });
    await expect(cartItem.getByRole('button', { name: 'Increase quantity of House Espresso Blend' })).toBeDisabled();

    // Remove it completely
    await cartItem.getByRole('button', { name: 'Remove House Espresso Blend' }).click();
    // Catalog Add to cart button should now be re-enabled
    await expect(addToCart).toBeEnabled();
  });

  test('cart contents survive page reload, promo code does not', async ({ page }) => {
    const cart = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    // Add 2 Colombia Supremo ($15.00 * 2 = $30.00)
    await page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    // Apply SAVE10
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    // Verify discount is applied before reload
    await expect(cart.getByText('Discount')).toBeVisible();
    await expect(cart.getByText('-$3.00')).toBeVisible();

    // Reload page
    await page.reload();

    // Cart contents survived
    await expect(banner).toContainText('Cart (2)');
    const item = cart.getByRole('listitem', { name: 'Colombia Supremo' });
    await expect(item).toBeVisible();
    await expect(item).toContainText('2');
    await expect(item).toContainText('$30.00');

    // Promo code does not survive reload
    await expect(cart.getByText('Discount')).not.toBeVisible();
    await expect(cart.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    // Subtotal $30.00, Shipping $5.00, Total $35.00
    await expect(cart.getByRole('definition').filter({ hasText: '$30.00' })).toBeVisible();
    await expect(cart.getByRole('definition').filter({ hasText: '$35.00' })).toBeVisible();
  });
});
