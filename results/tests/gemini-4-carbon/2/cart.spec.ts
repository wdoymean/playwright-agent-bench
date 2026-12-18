import { test, expect } from '@playwright/test';
import {
  addToCart,
  cartItem,
  cartItemQuantity,
  cartRegion,
  CATALOG_PRODUCTS,
  expectTotals,
  productCard,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('starts empty with Cart (0), empty message, and disabled Checkout button', async ({ page }) => {
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    const cart = cartRegion(page);
    await expect(cart.getByText('Your cart is empty', { exact: true })).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('adds items, increments quantity for existing item, and counts total units in header', async ({
    page,
  }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 1);
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeHidden();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeEnabled();

    const ethiopiaLine = cartItem(page, 'Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('Ethiopia Yirgacheffe');
    await expect(cartItemQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expect(ethiopiaLine).toContainText('$18.00');
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })
    ).toBeVisible();
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })
    ).toBeVisible();
    await expect(ethiopiaLine.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })).toBeVisible();

    // Adding same product increments quantity and updates line total
    await addToCart(page, 'Ethiopia Yirgacheffe', 1);
    await expect(page.getByRole('banner')).toContainText('Cart (2)');
    await expect(cartItemQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(ethiopiaLine).toContainText('$36.00');

    // Adding a second distinct product shows total units (2 + 3 = 5), not number of product lines (2)
    await addToCart(page, 'Chamomile', 3);
    await expect(page.getByRole('banner')).toContainText('Cart (5)');
    const chamomileLine = cartItem(page, 'Chamomile');
    await expect(chamomileLine).toContainText('Chamomile');
    await expect(cartItemQuantity(page, 'Chamomile')).toHaveText('3');
    await expect(chamomileLine).toContainText('$24.00');
  });

  test('increases and decreases line quantities, removing line when decreased from 1', async ({ page }) => {
    await addToCart(page, 'Ceramic Dripper', 1);
    const line = cartItem(page, 'Ceramic Dripper');
    const qty = cartItemQuantity(page, 'Ceramic Dripper');
    const increaseBtn = line.getByRole('button', { name: 'Increase quantity of Ceramic Dripper' });
    const decreaseBtn = line.getByRole('button', { name: 'Decrease quantity of Ceramic Dripper' });

    await expect(qty).toHaveText('1');
    await expect(line).toContainText('$22.00');

    await increaseBtn.click();
    await expect(page.getByRole('banner')).toContainText('Cart (2)');
    await expect(qty).toHaveText('2');
    await expect(line).toContainText('$44.00');

    await decreaseBtn.click();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(qty).toHaveText('1');
    await expect(line).toContainText('$22.00');

    // Decreasing at quantity 1 removes the line and returns cart to empty state
    await decreaseBtn.click();
    await expect(line).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cartRegion(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('Remove <product> removes only that product line regardless of quantity', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Sencha Green Tea', 3);
    await expect(page.getByRole('banner')).toContainText('Cart (5)');

    await cartItem(page, 'Sencha Green Tea')
      .getByRole('button', { name: 'Remove Sencha Green Tea' })
      .click();

    await expect(cartItem(page, 'Sencha Green Tea')).toBeHidden();
    await expect(cartItem(page, 'Colombia Supremo')).toBeVisible();
    await expect(cartItemQuantity(page, 'Colombia Supremo')).toHaveText('2');
    await expect(cartItem(page, 'Colombia Supremo')).toContainText('$30.00');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');
  });

  test('enforces stock limits for all products by disabling Add to cart and Increase buttons at max stock', async ({
    page,
  }) => {
    for (const product of CATALOG_PRODUCTS) {
      const addButton = productCard(page, product.name).getByRole('button', { name: 'Add to cart' });
      if (product.stock === 0) {
        await expect(addButton).toBeDisabled();
        continue;
      }

      // Add up to stock - 1 via catalog button, then the final unit via cart Increase button
      if (product.stock > 1) {
        await addToCart(page, product.name, product.stock - 1);
        await expect(addButton).toBeEnabled();
        const line = cartItem(page, product.name);
        const increaseBtn = line.getByRole('button', { name: `Increase quantity of ${product.name}` });
        await expect(increaseBtn).toBeEnabled();
        await increaseBtn.click();
      } else {
        await addToCart(page, product.name, 1);
      }

      const line = cartItem(page, product.name);
      const qty = cartItemQuantity(page, product.name);
      const increaseBtn = line.getByRole('button', { name: `Increase quantity of ${product.name}` });
      const decreaseBtn = line.getByRole('button', { name: `Decrease quantity of ${product.name}` });

      await expect(qty).toHaveText(String(product.stock));
      // Both catalog Add to cart and cart Increase button must now be disabled
      await expect(addButton).toBeDisabled();
      await expect(increaseBtn).toBeDisabled();

      // Decreasing by 1 re-enables both buttons
      await decreaseBtn.click();
      await expect(addButton).toBeEnabled();
      if (product.stock > 1) {
        await expect(increaseBtn).toBeEnabled();
        await line.getByRole('button', { name: `Remove ${product.name}` }).click();
      }
    }
  });

  test('persists cart contents across page reload, while promo code does not survive reload', async ({
    page,
  }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 2); // $36.00
    await addToCart(page, 'Chamomile', 1); // $8.00 -> subtotal $44.00

    const cart = cartRegion(page);
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$44.00',
      discount: '-$4.40',
      shipping: '$5.00',
      total: '$44.60',
    });

    await page.reload();

    // Cart items and quantities survive reload
    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    await expect(cartItemQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(cartItem(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
    await expect(cartItemQuantity(page, 'Chamomile')).toHaveText('1');
    await expect(cartItem(page, 'Chamomile')).toContainText('$8.00');

    // Promo code and discount do NOT survive reload
    await expectTotals(page, {
      subtotal: '$44.00',
      discount: null,
      shipping: '$5.00',
      total: '$49.00',
    });
  });
});
