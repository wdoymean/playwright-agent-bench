import { test, expect } from '@playwright/test';
import { addToCart, applyPromoCode, cartLine, cartRegion, expectTotals } from './helpers';

test.describe('Totals and Promo Codes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('matches specification example 1: 1 x Colombia Supremo without promo', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 1);

    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });
  });

  test('matches specification example 2: 2 x House Espresso Blend gets Free shipping at $50.00, while $49.00 charges $5.00', async ({
    page,
  }) => {
    // $49.00 ($25 + 2 x $12) is under $50.00 -> $5.00 shipping
    await addToCart(page, 'House Espresso Blend', 1);
    await addToCart(page, 'Sencha Green Tea', 2);
    await expectTotals(page, {
      subtotal: '$49.00',
      discount: null,
      shipping: '$5.00',
      total: '$54.00',
    });

    // Clear Sencha and add second House Espresso Blend -> exact $50.00 -> Free shipping
    await cartLine(page, 'Sencha Green Tea')
      .getByRole('button', { name: 'Remove Sencha Green Tea' })
      .click();
    await addToCart(page, 'House Espresso Blend', 1);

    await expectTotals(page, {
      subtotal: '$50.00',
      discount: null,
      shipping: 'Free',
      total: '$50.00',
    });
  });

  test('matches specification example 3: 3 x Ethiopia Yirgacheffe with SAVE10 charges $5.00 shipping because post-discount subtotal is under $50.00', async ({
    page,
  }) => {
    // 3 x $18.00 = $54.00 subtotal; 10% discount = -$5.40; after discount = $48.60 (< $50.00) -> $5.00 shipping
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromoCode(page, 'SAVE10');

    await expect(cartRegion(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });
  });

  test('grants Free shipping when subtotal after SAVE10 discount is $50.00 or more', async ({
    page,
  }) => {
    // Pour-Over Kettle ($45) + Colombia Supremo ($15) = $60.00; after 10% off (-$6.00) = $54.00 >= $50.00 -> Free
    await addToCart(page, 'Pour-Over Kettle', 1);
    await addToCart(page, 'Colombia Supremo', 1);
    await applyPromoCode(page, 'SAVE10');

    await expectTotals(page, {
      subtotal: '$60.00',
      discount: '-$6.00',
      shipping: 'Free',
      total: '$54.00',
    });
  });

  test('accepts SAVE10 case-insensitively at exact $30.00 threshold and recalculates 10% when cart changes', async ({
    page,
  }) => {
    // 2 x Colombia Supremo = $30.00 exact boundary
    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromoCode(page, 'save10');

    await expect(cartRegion(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });

    // Adding another item updates discount dynamically to 10% of new subtotal ($45.00 -> -$4.50)
    await addToCart(page, 'Colombia Supremo', 1);
    await expectTotals(page, {
      subtotal: '$45.00',
      discount: '-$4.50',
      shipping: '$5.00',
      total: '$45.50',
    });
  });

  test('rejects SAVE10 when subtotal is below $30.00', async ({ page }) => {
    // $28.00 (1 x Sencha $12 + 2 x Chamomile $16) is below $30.00
    await addToCart(page, 'Sencha Green Tea', 1);
    await addToCart(page, 'Chamomile', 2);
    await applyPromoCode(page, 'SAVE10');

    await expect(cartRegion(page).getByRole('status')).toHaveText(
      'SAVE10 requires a subtotal of $30.00 or more',
    );
    await expectTotals(page, {
      subtotal: '$28.00',
      discount: null,
      shipping: '$5.00',
      total: '$33.00',
    });
  });

  test('shows "Invalid promo code" for unknown promo codes', async ({ page }) => {
    await addToCart(page, 'Pour-Over Kettle', 1);
    await applyPromoCode(page, 'WELCOME20');

    await expect(cartRegion(page).getByRole('status')).toHaveText('Invalid promo code');
    await expectTotals(page, {
      subtotal: '$45.00',
      discount: null,
      shipping: '$5.00',
      total: '$50.00',
    });
  });

  test('removes SAVE10 discount automatically if cart subtotal later drops below $30.00', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromoCode(page, 'SAVE10');

    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });

    // Decrease quantity from 2 -> 1 so subtotal becomes $15.00 (< $30.00)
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
