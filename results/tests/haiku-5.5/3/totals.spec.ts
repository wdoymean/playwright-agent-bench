import { test, expect } from '@playwright/test';
import {
  P,
  addToCart,
  applyPromo,
  cartLine,
  summaryLabel,
  summaryValue,
} from './helpers';

test.describe('Totals, promo code and shipping', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test.describe('Shipping', () => {
    test('below $50 subtotal costs $5.00 shipping', async ({ page }) => {
      await addToCart(page, P.colombia); // 15
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$15.00');
      await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
      await expect(summaryValue(page, 'Total')).toHaveText('$20.00');
    });

    test('just below $50 (3 × $15 = $45) still pays shipping', async ({ page }) => {
      for (let i = 0; i < 3; i++) await addToCart(page, P.colombia);
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$45.00');
      await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
      await expect(summaryValue(page, 'Total')).toHaveText('$50.00');
    });

    test('$50.00 subtotal ships free', async ({ page }) => {
      await addToCart(page, P.house);
      await addToCart(page, P.house);
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$50.00');
      await expect(summaryValue(page, 'Shipping')).toHaveText('Free');
      await expect(summaryValue(page, 'Total')).toHaveText('$50.00');
    });

    test('above $50 ships free', async ({ page }) => {
      await addToCart(page, P.kettle); // 45
      await addToCart(page, P.chamomile); // 8 => 53
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$53.00');
      await expect(summaryValue(page, 'Shipping')).toHaveText('Free');
      await expect(summaryValue(page, 'Total')).toHaveText('$53.00');
    });
  });

  test.describe('Subtotal', () => {
    test('is the sum of the line totals', async ({ page }) => {
      await addToCart(page, P.colombia); // 15
      await addToCart(page, P.sencha); // 12
      await addToCart(page, P.sencha); // 24 line
      await expect(cartLine(page, P.sencha)).toContainText('$24.00');
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$39.00');
      await expect(summaryValue(page, 'Total')).toHaveText('$44.00'); // 39 + 5 shipping
    });

    test('Discount row is not shown without a promo code', async ({ page }) => {
      await addToCart(page, P.colombia);
      await expect(summaryLabel(page, 'Discount')).toHaveCount(0);
    });
  });

  test.describe('SAVE10 promo code', () => {
    test('is applied to subtotals of $30.00 or more with a success message', async ({ page }) => {
      await addToCart(page, P.colombia);
      await addToCart(page, P.colombia); // 30.00
      await applyPromo(page, 'SAVE10');
      await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$30.00');
      await expect(summaryValue(page, 'Discount')).toHaveText('-$3.00');
      await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
      await expect(summaryValue(page, 'Total')).toHaveText('$32.00');
    });

    test('is case-insensitive', async ({ page }) => {
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia); // 54
      await applyPromo(page, 'save10');
      await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
      await expect(summaryValue(page, 'Discount')).toHaveText('-$5.40');
    });

    test('example from spec: 3 × Ethiopia with SAVE10', async ({ page }) => {
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await applyPromo(page, 'SAVE10');
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$54.00');
      await expect(summaryValue(page, 'Discount')).toHaveText('-$5.40');
      await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
      await expect(summaryValue(page, 'Total')).toHaveText('$53.60');
    });

    test('is refused below $30.00 with a message and no discount', async ({ page }) => {
      await addToCart(page, P.colombia); // 15
      await addToCart(page, P.chamomile); // 8 => 23
      await applyPromo(page, 'SAVE10');
      await expect(page.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
      await expect(summaryLabel(page, 'Discount')).toHaveCount(0);
      await expect(summaryValue(page, 'Total')).toHaveText('$28.00');
    });

    test('discount is removed when the subtotal drops below $30.00', async ({ page }) => {
      await addToCart(page, P.colombia);
      await addToCart(page, P.colombia); // 30
      await applyPromo(page, 'SAVE10');
      await expect(summaryValue(page, 'Discount')).toHaveText('-$3.00');

      await cartLine(page, P.colombia).getByRole('button', { name: `Decrease quantity of ${P.colombia}` }).click();
      await expect(summaryLabel(page, 'Discount')).toHaveCount(0);
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$15.00');
      await expect(summaryValue(page, 'Total')).toHaveText('$20.00');
    });

    test('free shipping uses the subtotal after the discount', async ({ page }) => {
      // 2 × Ethiopia (36) + Ceramic Dripper (22) = 58; after 10% off = 52.20 => free shipping
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.dripper);
      await applyPromo(page, 'SAVE10');
      await expect(summaryValue(page, 'Subtotal')).toHaveText('$58.00');
      await expect(summaryValue(page, 'Discount')).toHaveText('-$5.80');
      await expect(summaryValue(page, 'Shipping')).toHaveText('Free');
      await expect(summaryValue(page, 'Total')).toHaveText('$52.20');
    });

    test('shipping is charged when the subtotal after the discount is below $50', async ({ page }) => {
      // 3 × Ethiopia = 54; after discount 48.60 < 50 => $5 shipping, although subtotal >= 50
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await applyPromo(page, 'SAVE10');
      await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
      await expect(summaryValue(page, 'Total')).toHaveText('$53.60');
    });
  });

  test.describe('Invalid promo code', () => {
    test('any other code shows "Invalid promo code" and gives no discount', async ({ page }) => {
      await addToCart(page, P.kettle); // 45, enough for SAVE10 threshold
      await applyPromo(page, 'FREESTUFF');
      await expect(page.getByRole('status')).toHaveText('Invalid promo code');
      await expect(summaryLabel(page, 'Discount')).toHaveCount(0);
      await expect(summaryValue(page, 'Total')).toHaveText('$50.00'); // 45 + 5 shipping
    });

    test('a near-miss code such as SAVE1O is invalid', async ({ page }) => {
      await addToCart(page, P.kettle);
      await applyPromo(page, 'SAVE1O');
      await expect(page.getByRole('status')).toHaveText('Invalid promo code');
      await expect(summaryLabel(page, 'Discount')).toHaveCount(0);
    });
  });
});
