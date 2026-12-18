import { test, expect } from '@playwright/test';
import { addToCart, cartItem, cartRegion, expectTotals } from './helpers';

test.describe('Totals, Promo Code, and Shipping', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('calculates totals accurately for the three specification examples', async ({ page }) => {
    // Example 1: 1 x Colombia Supremo, no promo -> Subtotal $15.00, no discount, Shipping $5.00, Total $20.00
    await addToCart(page, 'Colombia Supremo', 1);
    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });

    // Clear and test Example 2: 2 x House Espresso Blend, no promo -> Subtotal $50.00, Shipping Free, Total $50.00
    await cartItem(page, 'Colombia Supremo').getByRole('button', { name: 'Remove Colombia Supremo' }).click();
    await addToCart(page, 'House Espresso Blend', 2);
    await expectTotals(page, {
      subtotal: '$50.00',
      discount: null,
      shipping: 'Free',
      total: '$50.00',
    });

    // Clear and test Example 3: 3 x Ethiopia Yirgacheffe, SAVE10 -> Subtotal $54.00, Discount -$5.40,
    // after-discount subtotal is $48.60 (< $50.00) so Shipping is $5.00, Total $53.60
    await cartItem(page, 'House Espresso Blend')
      .getByRole('button', { name: 'Remove House Espresso Blend' })
      .click();
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await cartRegion(page).getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cartRegion(page).getByRole('button', { name: 'Apply' }).click();
    await expect(cartRegion(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });
  });

  test('sums line totals across multiple distinct products and formats cents accurately', async ({ page }) => {
    // 1 x Colombia Supremo ($15.00) + 1 x Sencha Green Tea ($12.00) + 1 x Chamomile ($8.00) = $35.00
    await addToCart(page, 'Colombia Supremo', 1);
    await addToCart(page, 'Sencha Green Tea', 1);
    await addToCart(page, 'Chamomile', 1);

    await expectTotals(page, {
      subtotal: '$35.00',
      discount: null,
      shipping: '$5.00',
      total: '$40.00',
    });

    // Apply SAVE10 -> -$3.50 discount, $31.50 after discount + $5.00 shipping = $36.50
    await cartRegion(page).getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cartRegion(page).getByRole('button', { name: 'Apply' }).click();
    await expectTotals(page, {
      subtotal: '$35.00',
      discount: '-$3.50',
      shipping: '$5.00',
      total: '$36.50',
    });
  });

  test('accepts SAVE10 case-insensitively at exactly $30.00 subtotal', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00 exact threshold
    const cart = cartRegion(page);

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('save10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });
  });

  test('rejects SAVE10 when subtotal is below $30.00 with required error message and no discount', async ({
    page,
  }) => {
    await addToCart(page, 'House Espresso Blend', 1); // $25.00 < $30.00
    const cart = cartRegion(page);

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectTotals(page, {
      subtotal: '$25.00',
      discount: null,
      shipping: '$5.00',
      total: '$30.00',
    });
  });

  test('shows Invalid promo code for unknown codes and applies no discount', async ({ page }) => {
    await addToCart(page, 'Pour-Over Kettle', 1); // $45.00
    const cart = cartRegion(page);

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE20');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('Invalid promo code');
    await expectTotals(page, {
      subtotal: '$45.00',
      discount: null,
      shipping: '$5.00',
      total: '$50.00',
    });
  });

  test('removes SAVE10 discount when subtotal later drops below $30.00', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 2); // $36.00
    const cart = cartRegion(page);

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expectTotals(page, {
      subtotal: '$36.00',
      discount: '-$3.60',
      shipping: '$5.00',
      total: '$37.40',
    });

    // Decrease quantity from 2 to 1 -> subtotal drops to $18.00 (< $30.00), discount must no longer be given
    await cartItem(page, 'Ethiopia Yirgacheffe')
      .getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })
      .click();

    await expectTotals(page, {
      subtotal: '$18.00',
      discount: null,
      shipping: '$5.00',
      total: '$23.00',
    });
  });

  test('gives Free shipping when subtotal after discount is $50.00 or more', async ({ page }) => {
    // 4 x Colombia Supremo = $60.00; with SAVE10 (-$6.00) -> $54.00 >= $50.00 -> Shipping Free, Total $54.00
    await addToCart(page, 'Colombia Supremo', 4);
    const cart = cartRegion(page);

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SaVe10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expectTotals(page, {
      subtotal: '$60.00',
      discount: '-$6.00',
      shipping: 'Free',
      total: '$54.00',
    });
  });
});
