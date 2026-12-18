import { expect, test } from '@playwright/test';
import { addToCart, applyPromo, cartLine, cartRegion, expectTotals } from './helpers';

test.describe('Totals, shipping, and promo codes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('matches SPEC example 1: 1 x Colombia Supremo, no promo', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 1);
    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });
  });

  test('matches SPEC example 2: 2 x House Espresso Blend, free shipping at $50.00', async ({ page }) => {
    await addToCart(page, 'House Espresso Blend', 2);
    await expectTotals(page, {
      subtotal: '$50.00',
      discount: null,
      shipping: 'Free',
      total: '$50.00',
    });
  });

  test('matches SPEC example 3: 3 x Ethiopia Yirgacheffe with SAVE10 pays shipping when discounted subtotal is under $50', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expect(cartRegion(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });
  });

  test('free shipping threshold depends on subtotal after discount ($49.50 pays $5.00 vs $50.40 is Free)', async ({ page }) => {
    // $55.00 - 10% = $49.50 (< $50.00 -> $5.00 shipping)
    await addToCart(page, 'House Espresso Blend', 1); // $25
    await addToCart(page, 'Colombia Supremo', 2); // $30
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, {
      subtotal: '$55.00',
      discount: '-$5.50',
      shipping: '$5.00',
      total: '$54.50',
    });

    // Replace with $56.00 - 10% = $50.40 (>= $50.00 -> Free shipping)
    await cartLine(page, 'House Espresso Blend').getByRole('button', { name: 'Remove House Espresso Blend' }).click();
    await cartLine(page, 'Colombia Supremo').getByRole('button', { name: 'Remove Colombia Supremo' }).click();
    await addToCart(page, 'Ceramic Dripper', 2); // $44
    await addToCart(page, 'Sencha Green Tea', 1); // $12 -> $56
    await expectTotals(page, {
      subtotal: '$56.00',
      discount: '-$5.60',
      shipping: 'Free',
      total: '$50.40',
    });
  });

  test('promo code SAVE10 is case-insensitive and requires subtotal >= $30.00', async ({ page }) => {
    const status = cartRegion(page).getByRole('status');

    // Below $30.00 ($25.00)
    await addToCart(page, 'House Espresso Blend', 1);
    await applyPromo(page, 'SAVE10');
    await expect(status).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectTotals(page, {
      subtotal: '$25.00',
      discount: null,
      shipping: '$5.00',
      total: '$30.00',
    });

    // Exactly $30.00 with lowercase save10
    await cartLine(page, 'House Espresso Blend').getByRole('button', { name: 'Remove House Espresso Blend' }).click();
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'save10');
    await expect(status).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });
  });

  test('invalid promo code shows error message and gives no discount', async ({ page }) => {
    await addToCart(page, 'Pour-Over Kettle', 1); // $45.00
    await applyPromo(page, 'WELCOME20');
    await expect(cartRegion(page).getByRole('status')).toHaveText('Invalid promo code');
    await expectTotals(page, {
      subtotal: '$45.00',
      discount: null,
      shipping: '$5.00',
      total: '$50.00',
    });
  });

  test('removes discount if subtotal drops below $30.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });

    await cartLine(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Decrease quantity of Colombia Supremo' })
      .click();

    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });
  });
});
