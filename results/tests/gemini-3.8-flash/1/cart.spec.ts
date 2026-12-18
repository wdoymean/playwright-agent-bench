import { test, expect } from '@playwright/test';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('initial empty cart state', async ({ page }) => {
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(page.getByTestId('subtotal')).toHaveText('$0.00');
    await expect(page.getByTestId('shipping')).toHaveText('$0.00');
    await expect(page.getByTestId('total')).toHaveText('$0.00');
  });

  test('adding a product creates a cart line with quantity, line total, and action buttons', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(page.getByText('Your cart is empty')).not.toBeVisible();

    const cartLine = page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await expect(cartLine).toBeVisible();
    await expect(cartLine).toContainText('Ethiopia Yirgacheffe');
    await expect(cartLine).toContainText('$18.00');
    await expect(cartLine.locator('[aria-label="Quantity of Ethiopia Yirgacheffe"]')).toHaveText('1');

    await expect(page.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });

  test('adding same product again increases its quantity', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await expect(page.getByRole('banner')).toContainText('Cart (2)');
    const cartLine = page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await expect(cartLine.locator('[aria-label="Quantity of Ethiopia Yirgacheffe"]')).toHaveText('2');
    await expect(cartLine).toContainText('$36.00');
  });

  test('header shows total number of units across all products, not number of products', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    const senchaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Sencha Green Tea' });

    // 2 x Ethiopia ($18.00) = 2 units
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    // 3 x Sencha ($12.00) = 3 units
    await senchaCard.getByRole('button', { name: 'Add to cart' }).click();
    await senchaCard.getByRole('button', { name: 'Add to cart' }).click();
    await senchaCard.getByRole('button', { name: 'Add to cart' }).click();

    // 2 unique products, but 5 total units
    await expect(page.getByRole('banner')).toContainText('Cart (5)');
  });

  test('increase and decrease buttons adjust line quantity and line total', async ({ page }) => {
    const colombiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Colombia Supremo' });
    await colombiaCard.getByRole('button', { name: 'Add to cart' }).click();

    const cartLine = page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Colombia Supremo' });
    const increaseBtn = page.getByRole('button', { name: 'Increase quantity of Colombia Supremo' });
    const decreaseBtn = page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' });

    // Increase using cart button
    await increaseBtn.click();
    await expect(cartLine.locator('[aria-label="Quantity of Colombia Supremo"]')).toHaveText('2');
    await expect(cartLine).toContainText('$30.00');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');

    // Decrease using cart button
    await decreaseBtn.click();
    await expect(cartLine.locator('[aria-label="Quantity of Colombia Supremo"]')).toHaveText('1');
    await expect(cartLine).toContainText('$15.00');
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
  });

  test('decreasing quantity of a line with quantity 1 removes the line from cart', async ({ page }) => {
    const colombiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Colombia Supremo' });
    await colombiaCard.getByRole('button', { name: 'Add to cart' }).click();

    const decreaseBtn = page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' });
    await decreaseBtn.click();

    await expect(page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Colombia Supremo' })).toHaveCount(0);
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('remove button removes only that product line', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    const colombiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Colombia Supremo' });

    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await colombiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await colombiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await expect(page.getByRole('banner')).toContainText('Cart (3)');

    // Remove Ethiopia only
    await page.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }).click();

    await expect(page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' })).toHaveCount(0);
    const colombiaLine = page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Colombia Supremo' });
    await expect(colombiaLine).toBeVisible();
    await expect(colombiaLine.locator('[aria-label="Quantity of Colombia Supremo"]')).toHaveText('2');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');
  });

  test('stock limit: cannot add more units than in stock; buttons disabled at limit and re-enabled on decrease', async ({ page }) => {
    // Pour-Over Kettle has in stock = 2
    const kettleCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Pour-Over Kettle' });
    const kettleAddBtn = kettleCard.getByRole('button', { name: 'Add to cart' });

    // 1 unit added
    await kettleAddBtn.click();
    await expect(kettleAddBtn).toBeEnabled();
    const increaseBtn = page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' });
    await expect(increaseBtn).toBeEnabled();

    // 2 units added (limit reached)
    await kettleAddBtn.click();
    await expect(kettleAddBtn).toBeDisabled();
    await expect(increaseBtn).toBeDisabled();

    // Decrease by 1
    const decreaseBtn = page.getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' });
    await decreaseBtn.click();
    await expect(kettleAddBtn).toBeEnabled();
    await expect(increaseBtn).toBeEnabled();

    // Increase back to 2 via cart button
    await increaseBtn.click();
    await expect(kettleAddBtn).toBeDisabled();
    await expect(increaseBtn).toBeDisabled();

    // Remove completely: catalog Add to cart should be enabled again
    await page.getByRole('button', { name: 'Remove Pour-Over Kettle' }).click();
    await expect(kettleAddBtn).toBeEnabled();
  });

  test('cart contents survive a page reload', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    const kettleCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Pour-Over Kettle' });

    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await kettleCard.getByRole('button', { name: 'Add to cart' }).click();

    await expect(page.getByRole('banner')).toContainText('Cart (3)');

    await page.reload();

    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    const ethiopiaLine = page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    const kettleLine = page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: 'Pour-Over Kettle' });

    await expect(ethiopiaLine).toBeVisible();
    await expect(ethiopiaLine.locator('[aria-label="Quantity of Ethiopia Yirgacheffe"]')).toHaveText('2');
    await expect(ethiopiaLine).toContainText('$36.00');

    await expect(kettleLine).toBeVisible();
    await expect(kettleLine.locator('[aria-label="Quantity of Pour-Over Kettle"]')).toHaveText('1');
    await expect(kettleLine).toContainText('$45.00');

    await expect(page.getByTestId('subtotal')).toHaveText('$81.00');
  });
});
