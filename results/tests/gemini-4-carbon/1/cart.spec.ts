import { test, expect } from '@playwright/test';
import {
  CATALOG_PRODUCTS,
  addToCart,
  applyPromoCode,
  cartLine,
  cartLineQuantity,
  cartRegion,
  expectTotals,
  productCard,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('starts empty with Cart (0), empty state message, and disabled Checkout button', async ({
    page,
  }) => {
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    const cart = cartRegion(page);
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(
      0,
    );
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('adds items, increments quantity when added again, shows line details and total unit count in header', async ({
    page,
  }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 1);
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeHidden();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeEnabled();

    const ethiopiaLine = cartLine(page, 'Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('$18.00');
    await expect(cartLineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' }),
    ).toBeVisible();
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' }),
    ).toBeVisible();
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }),
    ).toBeVisible();

    // Adding the same product again increments its quantity and line total
    await addToCart(page, 'Ethiopia Yirgacheffe', 1);
    await expect(cartLineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(ethiopiaLine).toContainText('$36.00');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');

    // Adding a second product updates header to total units (2 + 3 = 5), not number of product lines (2)
    await addToCart(page, 'Chamomile', 3);
    const chamomileLine = cartLine(page, 'Chamomile');
    await expect(cartLineQuantity(page, 'Chamomile')).toHaveText('3');
    await expect(chamomileLine).toContainText('$24.00');
    await expect(page.getByRole('banner')).toContainText('Cart (5)');
  });

  test('increases and decreases quantity, and removes the line when decreasing from quantity 1', async ({
    page,
  }) => {
    await addToCart(page, 'Sencha Green Tea', 1);
    const line = cartLine(page, 'Sencha Green Tea');

    await line.getByRole('button', { name: 'Increase quantity of Sencha Green Tea' }).click();
    await expect(cartLineQuantity(page, 'Sencha Green Tea')).toHaveText('2');
    await expect(line).toContainText('$24.00');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');

    // Decrease from 2 -> 1 keeps line with quantity 1
    await line.getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(cartLineQuantity(page, 'Sencha Green Tea')).toHaveText('1');
    await expect(line).toContainText('$12.00');
    await expect(page.getByRole('banner')).toContainText('Cart (1)');

    // Decrease from 1 removes the line from the cart
    await line.getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(line).toHaveCount(0);
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('Remove button removes only that product line regardless of quantity', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 3);
    await addToCart(page, 'Ceramic Dripper', 2);
    await expect(page.getByRole('banner')).toContainText('Cart (5)');

    await cartLine(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Remove Colombia Supremo' })
      .click();

    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLine(page, 'Ceramic Dripper')).toBeVisible();
    await expect(cartLineQuantity(page, 'Ceramic Dripper')).toHaveText('2');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');
  });

  test('enforces exact stock limits for every in-stock product and re-enables buttons when decreased', async ({
    page,
  }) => {
    for (const product of CATALOG_PRODUCTS.filter((p) => p.stock > 0)) {
      const addBtn = productCard(page, product.name).getByRole('button', { name: 'Add to cart' });
      await addToCart(page, product.name, product.stock - 1);
      await expect(addBtn).toBeEnabled();

      // Adding the final in-stock unit disables both Add to cart and cart Increase button
      await addBtn.click();
      const incBtn = cartLine(page, product.name).getByRole('button', {
        name: `Increase quantity of ${product.name}`,
      });
      await expect(cartLineQuantity(page, product.name)).toHaveText(String(product.stock));
      await expect(addBtn).toBeDisabled();
      await expect(incBtn).toBeDisabled();

      // Decreasing by 1 re-enables both buttons, and cart Increase button reaches max stock again
      await cartLine(page, product.name)
        .getByRole('button', { name: `Decrease quantity of ${product.name}` })
        .click();
      await expect(addBtn).toBeEnabled();
      await expect(incBtn).toBeEnabled();

      await incBtn.click();
      await expect(addBtn).toBeDisabled();
      await expect(incBtn).toBeDisabled();
    }
  });

  test('persists cart contents and stock-limit disabled states across page reload while resetting promo code', async ({
    page,
  }) => {
    await addToCart(page, 'Pour-Over Kettle', 2); // $90.00 (max stock = 2)
    await addToCart(page, 'Chamomile', 1); // $8.00 -> Subtotal $98.00
    await applyPromoCode(page, 'SAVE10');

    await expect(cartRegion(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$98.00',
      discount: '-$9.80',
      shipping: 'Free',
      total: '$88.20',
    });

    await page.reload();

    // Cart items, quantities, and max-stock disabled buttons survive reload
    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    await expect(cartLineQuantity(page, 'Pour-Over Kettle')).toHaveText('2');
    await expect(cartLineQuantity(page, 'Chamomile')).toHaveText('1');
    await expect(
      productCard(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' }),
    ).toBeDisabled();
    await expect(
      cartLine(page, 'Pour-Over Kettle').getByRole('button', {
        name: 'Increase quantity of Pour-Over Kettle',
      }),
    ).toBeDisabled();

    // Promo code does NOT survive reload
    await expectTotals(page, {
      subtotal: '$98.00',
      discount: null,
      shipping: 'Free',
      total: '$98.00',
    });
  });
});
