import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromoCode,
  cartLine,
  cartRegion,
  cartSummaryTerm,
  cartSummaryValue,
  CATALOG_PRODUCTS,
  expectHeaderCartCount,
  productCard,
} from './helpers';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('shows empty state and disabled Checkout button when cart is empty', async ({ page }) => {
    const cart = cartRegion(page);

    await expectHeaderCartCount(page, 0);
    await expect(cart.getByText('Your cart is empty', { exact: true })).toBeVisible();
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(0);
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('adds items, increments existing line quantity, updates line total and total unit count in header', async ({
    page,
  }) => {
    const cart = cartRegion(page);

    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expectHeaderCartCount(page, 1);
    await expect(cart.getByText('Your cart is empty')).toBeHidden();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeEnabled();

    const ethiopiaLine = cartLine(page, 'Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('$18.00');
    await expect(ethiopiaLine.getByText('1', { exact: true })).toBeVisible();

    // Adding same product increments quantity and line total without adding duplicate lines
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expectHeaderCartCount(page, 2);
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(1);
    await expect(ethiopiaLine).toContainText('$36.00');
    await expect(ethiopiaLine.getByText('2', { exact: true })).toBeVisible();

    // Adding a second product makes header Cart (3) (total units, not distinct product count)
    await addToCart(page, 'Chamomile');
    await expectHeaderCartCount(page, 3);
    await expect(cart.getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(2);

    const chamomileLine = cartLine(page, 'Chamomile');
    await expect(chamomileLine).toContainText('Chamomile');
    await expect(chamomileLine).toContainText('$8.00');
    await expect(chamomileLine.getByText('1', { exact: true })).toBeVisible();
  });

  test('supports increasing, decreasing (removing at 0), and removing a specific product line', async ({
    page,
  }) => {
    const cart = cartRegion(page);

    await addToCart(page, 'Colombia Supremo');
    await addToCart(page, 'Ceramic Dripper', 2);
    await expectHeaderCartCount(page, 3);

    const colombiaLine = cartLine(page, 'Colombia Supremo');
    const dripperLine = cartLine(page, 'Ceramic Dripper');

    const incColombia = colombiaLine.getByRole('button', {
      name: 'Increase quantity of Colombia Supremo',
    });
    const decColombia = colombiaLine.getByRole('button', {
      name: 'Decrease quantity of Colombia Supremo',
    });
    const removeColombia = colombiaLine.getByRole('button', {
      name: 'Remove Colombia Supremo',
    });

    await expect(incColombia).toBeVisible();
    await expect(decColombia).toBeVisible();
    await expect(removeColombia).toBeVisible();

    // Increase quantity from 1 -> 2
    await incColombia.click();
    await expect(colombiaLine.getByText('2', { exact: true })).toBeVisible();
    await expect(colombiaLine).toContainText('$30.00');
    await expectHeaderCartCount(page, 4);

    // Decrease quantity from 2 -> 1
    await decColombia.click();
    await expect(colombiaLine.getByText('1', { exact: true })).toBeVisible();
    await expect(colombiaLine).toContainText('$15.00');
    await expectHeaderCartCount(page, 3);

    // Decrease quantity from 1 removes that line
    await decColombia.click();
    await expect(colombiaLine).toBeHidden();
    await expect(dripperLine).toBeVisible();
    await expectHeaderCartCount(page, 2);

    // Re-add Colombia Supremo and remove Ceramic Dripper (which has quantity 2); only Ceramic Dripper is removed
    await addToCart(page, 'Colombia Supremo');
    await expectHeaderCartCount(page, 3);

    await dripperLine.getByRole('button', { name: 'Remove Ceramic Dripper' }).click();
    await expect(dripperLine).toBeHidden();
    await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
    await expectHeaderCartCount(page, 1);

    // Remove remaining product returns cart to empty state
    await cartLine(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Remove Colombia Supremo' })
      .click();
    await expectHeaderCartCount(page, 0);
    await expect(cart.getByText('Your cart is empty', { exact: true })).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('enforces stock limit on both catalog Add to cart and cart Increase buttons', async ({
    page,
  }) => {
    // Pour-Over Kettle has stock 2
    const catalogAdd = productCard(page, 'Pour-Over Kettle').getByRole('button', {
      name: 'Add to cart',
    });

    await catalogAdd.click();
    const line = cartLine(page, 'Pour-Over Kettle');
    const incBtn = line.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' });
    const decBtn = line.getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' });

    await expect(catalogAdd).toBeEnabled();
    await expect(incBtn).toBeEnabled();

    // Reach stock limit via catalog Add to cart
    await catalogAdd.click();
    await expect(line.getByText('2', { exact: true })).toBeVisible();
    await expect(catalogAdd).toBeDisabled();
    await expect(incBtn).toBeDisabled();

    // Decreasing below stock limit re-enables both buttons
    await decBtn.click();
    await expect(line.getByText('1', { exact: true })).toBeVisible();
    await expect(catalogAdd).toBeEnabled();
    await expect(incBtn).toBeEnabled();

    // Reach stock limit via cart Increase button
    await incBtn.click();
    await expect(line.getByText('2', { exact: true })).toBeVisible();
    await expect(catalogAdd).toBeDisabled();
    await expect(incBtn).toBeDisabled();
  });

  test('matches exact configured stock limits for every in-stock product', async ({ page }) => {
    for (const product of CATALOG_PRODUCTS.filter((p) => p.stock > 0)) {
      const addBtn = productCard(page, product.name).getByRole('button', { name: 'Add to cart' });

      for (let count = 1; count < product.stock; count++) {
        await addBtn.click();
        await expect(addBtn).toBeEnabled();
      }

      // Adding the final unit in stock disables both buttons
      await addBtn.click();
      const line = cartLine(page, product.name);
      const incBtn = line.getByRole('button', { name: `Increase quantity of ${product.name}` });

      await expect(line.getByText(String(product.stock), { exact: true })).toBeVisible();
      await expect(addBtn).toBeDisabled();
      await expect(incBtn).toBeDisabled();

      // Clean up line before checking next product
      await line.getByRole('button', { name: `Remove ${product.name}` }).click();
    }
  });

  test('persists cart contents across page reload while clearing applied promo code', async ({
    page,
  }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 2); // $36.00
    await addToCart(page, 'Sencha Green Tea', 1); // $12.00 -> Subtotal $48.00
    await applyPromoCode(page, 'SAVE10');

    await expect(cartSummaryTerm(page, 'Discount')).toBeVisible();
    await expect(cartSummaryValue(page, 'Discount')).toHaveText('-$4.80');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$48.20');

    await page.reload();

    // Cart items and quantities survive reload
    await expectHeaderCartCount(page, 3);
    await expect(cartLine(page, 'Ethiopia Yirgacheffe').getByText('2', { exact: true })).toBeVisible();
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
    await expect(cartLine(page, 'Sencha Green Tea').getByText('1', { exact: true })).toBeVisible();
    await expect(cartLine(page, 'Sencha Green Tea')).toContainText('$12.00');
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$48.00');

    // Promo code does not survive reload
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$53.00');
    await expect(cartRegion(page)).not.toContainText('SAVE10 applied: 10% off');
  });
});
