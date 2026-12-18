import { expect, test } from '@playwright/test';
import { addToCart, applyPromo, cartLine, cartRegion, expectTotals, productCard } from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('starts empty with disabled Checkout button and zeroed totals', async ({ page }) => {
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    const cart = cartRegion(page);
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(0);
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expectTotals(page, { subtotal: '$0.00', discount: null, shipping: '$0.00', total: '$0.00' });
  });

  test('adds products, increments quantity, updates header unit count and line totals', async ({ page }) => {
    const cart = cartRegion(page);

    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(cart.getByText('Your cart is empty')).toBeHidden();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeEnabled();

    const ethiopiaLine = cartLine(page, 'Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('$18.00');
    await expect(ethiopiaLine).toContainText('1');
    await expect(ethiopiaLine.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(ethiopiaLine.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(ethiopiaLine.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })).toBeVisible();

    // Adding the same product again increases quantity rather than creating a second line
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(1);
    await expect(ethiopiaLine).toContainText('$36.00');
    await expect(ethiopiaLine).toContainText('2');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');

    // Adding a second product updates total unit count in header
    await addToCart(page, 'Chamomile');
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    await expect(cartLine(page, 'Chamomile')).toContainText('$8.00');
  });

  test('supports increasing, decreasing to removal, and removing individual lines', async ({ page }) => {
    await addToCart(page, 'Sencha Green Tea');
    await addToCart(page, 'Chamomile', 2);

    const senchaLine = cartLine(page, 'Sencha Green Tea');
    const chamomileLine = cartLine(page, 'Chamomile');

    await senchaLine.getByRole('button', { name: 'Increase quantity of Sencha Green Tea' }).click();
    await expect(senchaLine).toContainText('$24.00');
    await expect(page.getByRole('banner')).toContainText('Cart (4)');

    await senchaLine.getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(senchaLine).toContainText('$12.00');
    await expect(page.getByRole('banner')).toContainText('Cart (3)');

    // Decreasing quantity from 1 removes that line
    await senchaLine.getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(senchaLine).toHaveCount(0);
    await expect(chamomileLine).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (2)');

    // Removing a line with qty > 1 removes only that product
    await addToCart(page, 'Colombia Supremo');
    await chamomileLine.getByRole('button', { name: 'Remove Chamomile' }).click();
    await expect(chamomileLine).toHaveCount(0);
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');

    // Removing last item restores empty cart state
    await cartLine(page, 'Colombia Supremo').getByRole('button', { name: 'Remove Colombia Supremo' }).click();
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
  });

  test('enforces exact stock limits for every in-stock product on both Add to cart and Increase buttons', async ({ page }) => {
    const stockLimits: Array<{ name: string; stock: number }> = [
      { name: 'Ethiopia Yirgacheffe', stock: 5 },
      { name: 'Colombia Supremo', stock: 10 },
      { name: 'House Espresso Blend', stock: 3 },
      { name: 'Sencha Green Tea', stock: 8 },
      { name: 'Chamomile', stock: 6 },
      { name: 'Pour-Over Kettle', stock: 2 },
      { name: 'Ceramic Dripper', stock: 4 },
    ];

    for (const { name, stock } of stockLimits) {
      const addBtn = productCard(page, name).getByRole('button', { name: 'Add to cart' });
      for (let i = 0; i < stock - 1; i++) {
        await expect(addBtn).toBeEnabled();
        await addBtn.click();
      }
      const line = cartLine(page, name);
      const incBtn = line.getByRole('button', { name: `Increase quantity of ${name}` });
      await expect(incBtn).toBeEnabled();

      // Reach stock limit via Add to cart
      await addBtn.click();
      await expect(addBtn).toBeDisabled();
      await expect(incBtn).toBeDisabled();

      // Decreasing by 1 re-enables both buttons
      await line.getByRole('button', { name: `Decrease quantity of ${name}` }).click();
      await expect(addBtn).toBeEnabled();
      await expect(incBtn).toBeEnabled();

      // Reach stock limit via Increase button
      await incBtn.click();
      await expect(addBtn).toBeDisabled();
      await expect(incBtn).toBeDisabled();

      // Remove line to clean up and re-enable Add to cart
      await line.getByRole('button', { name: `Remove ${name}` }).click();
      await expect(addBtn).toBeEnabled();
    }
  });

  test('persists cart contents across page reload, but not promo code', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 2); // $36.00
    await addToCart(page, 'Pour-Over Kettle', 2); // $90.00 (max stock 2)
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, {
      subtotal: '$126.00',
      discount: '-$12.60',
      shipping: 'Free',
      total: '$113.40',
    });

    await page.reload();

    await expect(page.getByRole('banner')).toContainText('Cart (4)');
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
    await expect(cartLine(page, 'Pour-Over Kettle')).toContainText('$90.00');

    // Stock limit still enforced after reload
    await expect(productCard(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(cartLine(page, 'Pour-Over Kettle').getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();

    // Promo code does not survive reload
    await expect(cartRegion(page).getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    await expect(cartRegion(page).getByRole('status')).toHaveText('');
    await expectTotals(page, {
      subtotal: '$126.00',
      discount: null,
      shipping: 'Free',
      total: '$126.00',
    });
  });
});
