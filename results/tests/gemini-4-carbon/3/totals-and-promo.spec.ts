import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromoCode,
  cartLine,
  cartRegion,
  cartSummaryTerm,
  cartSummaryValue,
} from './helpers';

test.describe('Totals and promo code', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('computes totals matching specification examples', async ({ page }) => {
    // Example 1: 1 x Colombia Supremo, no promo -> Subtotal $15.00, no Discount, Shipping $5.00, Total $20.00
    await addToCart(page, 'Colombia Supremo', 1);
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$15.00');
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$20.00');

    await cartLine(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Remove Colombia Supremo' })
      .click();

    // Example 2: 2 x House Espresso Blend, no promo -> Subtotal $50.00, no Discount, Shipping Free, Total $50.00
    await addToCart(page, 'House Espresso Blend', 2);
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$50.00');
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('Free');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$50.00');

    await cartLine(page, 'House Espresso Blend')
      .getByRole('button', { name: 'Remove House Espresso Blend' })
      .click();

    // Example 3: 3 x Ethiopia Yirgacheffe, SAVE10 -> Subtotal $54.00, Discount -$5.40, Shipping $5.00, Total $53.60
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromoCode(page, 'SAVE10');
    await expect(cartRegion(page)).toContainText('SAVE10 applied: 10% off');
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$54.00');
    await expect(cartSummaryTerm(page, 'Discount')).toBeVisible();
    await expect(cartSummaryValue(page, 'Discount')).toBeVisible();
    await expect(cartSummaryValue(page, 'Discount')).toHaveText('-$5.40');
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$53.60');
  });

  test('determines free shipping based on subtotal after discount ($50.00 threshold)', async ({
    page,
  }) => {
    // Without promo: $49.00 ($25 + 2*$12) charges $5.00 shipping
    await addToCart(page, 'House Espresso Blend', 1); // $25.00
    await addToCart(page, 'Sencha Green Tea', 2); // $24.00 -> Subtotal $49.00
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$49.00');
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$54.00');

    // Clear and test $55.00 ($25 + $30): Free before promo, $5.00 after SAVE10 ($49.50 after discount)
    await cartLine(page, 'Sencha Green Tea')
      .getByRole('button', { name: 'Remove Sencha Green Tea' })
      .click();
    await addToCart(page, 'Colombia Supremo', 2); // $30.00 -> Subtotal $55.00
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$55.00');
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('Free');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$55.00');

    await applyPromoCode(page, 'SAVE10');
    await expect(cartSummaryValue(page, 'Discount')).toHaveText('-$5.50');
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$54.50');

    // Replace items to reach $56.00 (2 x Ceramic Dripper $44 + 1 x Sencha Green Tea $12):
    // after 10% discount (-$5.60) is $50.40 (>= $50.00) => Shipping Free
    await cartLine(page, 'House Espresso Blend')
      .getByRole('button', { name: 'Remove House Espresso Blend' })
      .click();
    await cartLine(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Remove Colombia Supremo' })
      .click();
    await addToCart(page, 'Ceramic Dripper', 2);
    await addToCart(page, 'Sencha Green Tea', 1);
    await applyPromoCode(page, 'SAVE10');

    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$56.00');
    await expect(cartSummaryValue(page, 'Discount')).toHaveText('-$5.60');
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('Free');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$50.40');
  });

  test('accepts SAVE10 case-insensitively and enforces $30.00 minimum subtotal', async ({
    page,
  }) => {
    const cart = cartRegion(page);

    // Subtotal $28.00 (1 x Sencha Green Tea $12 + 2 x Chamomile $16 < $30.00): rejected
    await addToCart(page, 'Sencha Green Tea', 1);
    await addToCart(page, 'Chamomile', 2);
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$28.00');

    await applyPromoCode(page, 'save10');
    await expect(cart).toContainText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$33.00');

    // Clear and reach exact $30.00 boundary (2 x Colombia Supremo = $30.00)
    await cartLine(page, 'Sencha Green Tea')
      .getByRole('button', { name: 'Remove Sencha Green Tea' })
      .click();
    await cartLine(page, 'Chamomile')
      .getByRole('button', { name: 'Remove Chamomile' })
      .click();
    await addToCart(page, 'Colombia Supremo', 2);
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$30.00');

    // Lowercase 'save10' works at exact $30.00 subtotal
    await applyPromoCode(page, 'save10');
    await expect(cart).toContainText('SAVE10 applied: 10% off');
    await expect(cartSummaryTerm(page, 'Discount')).toBeVisible();
    await expect(cartSummaryValue(page, 'Discount')).toHaveText('-$3.00');
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$32.00');
  });

  test('rejects invalid promo codes with "Invalid promo code" regardless of subtotal', async ({
    page,
  }) => {
    const cart = cartRegion(page);

    // Below $30.00 subtotal still reports Invalid promo code for unknown codes
    await addToCart(page, 'Colombia Supremo', 1); // $15.00
    await applyPromoCode(page, 'BOGUS');
    await expect(cart).toContainText('Invalid promo code');
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$20.00');

    // At or above $30.00 subtotal also reports Invalid promo code
    await addToCart(page, 'Pour-Over Kettle', 1); // +$45.00 => $60.00
    await applyPromoCode(page, 'SAVE20');

    await expect(cart).toContainText('Invalid promo code');
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$60.00');
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('Free');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$60.00');
  });

  test('removes active SAVE10 discount when subtotal later drops below $30.00', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromoCode(page, 'SAVE10');

    await expect(cartSummaryTerm(page, 'Discount')).toBeVisible();
    await expect(cartSummaryValue(page, 'Discount')).toHaveText('-$3.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$32.00');

    // Increasing quantity updates the 10% discount dynamically
    await cartLine(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Increase quantity of Colombia Supremo' })
      .click();
    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$45.00');
    await expect(cartSummaryValue(page, 'Discount')).toHaveText('-$4.50');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$45.50');

    // Decreasing twice drops subtotal to $15.00 (< $30.00) -> discount is no longer given
    const decBtn = cartLine(page, 'Colombia Supremo').getByRole('button', {
      name: 'Decrease quantity of Colombia Supremo',
    });
    await decBtn.click();
    await decBtn.click();

    await expect(cartSummaryValue(page, 'Subtotal')).toHaveText('$15.00');
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(cartSummaryValue(page, 'Total')).toHaveText('$20.00');
  });
});
