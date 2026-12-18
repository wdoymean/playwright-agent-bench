import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartCount,
  cartLine,
  decreaseButton,
  expectTotals,
  lineTotal,
  promoInput,
  promoMessage,
  quantityOf,
  removeButton,
} from './helpers';

test.describe('Totals and shipping', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('SPEC example: 1 x Colombia Supremo, no promo -> $15.00 + $5.00 = $20.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');
    await expectTotals(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });
  });

  test('SPEC example: 2 x House Espresso Blend, no promo -> $50.00, Free shipping, $50.00', async ({ page }) => {
    await addToCart(page, 'House Espresso Blend', 2);
    await expectTotals(page, { subtotal: '$50.00', discount: null, shipping: 'Free', total: '$50.00' });
  });

  test('shipping is $5.00 below $50.00 and Free from $50.00 (threshold included)', async ({ page }) => {
    // $27.00 -> $5.00
    await addToCart(page, 'Colombia Supremo'); // $15.00
    await addToCart(page, 'Sencha Green Tea'); // $12.00
    await expectTotals(page, { subtotal: '$27.00', discount: null, shipping: '$5.00', total: '$32.00' });

    // $49.00 -> still $5.00
    await addToCart(page, 'Ceramic Dripper'); // $22.00
    await expectTotals(page, { subtotal: '$49.00', discount: null, shipping: '$5.00', total: '$54.00' });

    // $57.00 -> Free
    await addToCart(page, 'Chamomile'); // $8.00
    await expectTotals(page, { subtotal: '$57.00', discount: null, shipping: 'Free', total: '$57.00' });

    // Back to $49.00 -> $5.00 again
    await decreaseButton(page, 'Chamomile').click();
    await expectTotals(page, { subtotal: '$49.00', discount: null, shipping: '$5.00', total: '$54.00' });
  });

  test('free shipping starts exactly at $50.00', async ({ page }) => {
    await addToCart(page, 'House Espresso Blend', 2); // $50.00
    await expectTotals(page, { subtotal: '$50.00', discount: null, shipping: 'Free', total: '$50.00' });

    // One unit less: $25.00 -> $5.00 shipping, included in the total.
    await decreaseButton(page, 'House Espresso Blend').click();
    await expectTotals(page, { subtotal: '$25.00', discount: null, shipping: '$5.00', total: '$30.00' });
  });

  test('free shipping is decided on the subtotal after the discount', async ({ page }) => {
    // $58.00 - 10% = $52.20 -> Free
    await addToCart(page, 'House Espresso Blend', 2); // $50.00
    await addToCart(page, 'Chamomile'); // $8.00
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, { subtotal: '$58.00', discount: '-$5.80', shipping: 'Free', total: '$52.20' });

    // $54.00 - 10% = $48.60 -> $5.00 (SPEC example)
    await removeButton(page, 'House Espresso Blend').click();
    await removeButton(page, 'Chamomile').click();
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await expectTotals(page, { subtotal: '$54.00', discount: '-$5.40', shipping: '$5.00', total: '$53.60' });
  });

  test('the Discount row only appears when a discount is given', async ({ page }) => {
    const discountLabel = page.getByText('Discount', { exact: true });
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(discountLabel).toBeHidden();

    await applyPromo(page, 'SAVE10');
    await expect(discountLabel).toBeVisible();
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$5.40');
  });
});

test.describe('Promo code', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('SPEC example: SAVE10 on 3 x Ethiopia Yirgacheffe -> -$5.40, $5.00 shipping, $53.60', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, { subtotal: '$54.00', discount: '-$5.40', shipping: '$5.00', total: '$53.60' });

    // The discount does not change the subtotal, the line totals or the unit count.
    await expect(lineTotal(page, 'Ethiopia Yirgacheffe')).toHaveText('$54.00');
    await expect(cartCount(page)).toHaveText('Cart (3)');
  });

  test('SAVE10 requires a subtotal of $30.00 or more', async ({ page }) => {
    // $15.00 -> refused, no discount
    await addToCart(page, 'Colombia Supremo');
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectTotals(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });

    // $27.00 -> still refused
    await addToCart(page, 'Sencha Green Tea');
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectTotals(page, { subtotal: '$27.00', discount: null, shipping: '$5.00', total: '$32.00' });

    // $35.00 -> applied
    await addToCart(page, 'Chamomile');
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, { subtotal: '$35.00', discount: '-$3.50', shipping: '$5.00', total: '$36.50' });
  });

  test('SAVE10 is accepted at exactly $30.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });
  });

  test('promo codes are case-insensitive', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'save10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });

    await applyPromo(page, 'Save10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });
  });

  test('any other code shows "Invalid promo code" and gives no discount', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00, eligible for a discount
    for (const code of ['WELCOME5', 'SAVE20', 'SAVE10X', 'XSAVE10', '']) {
      await applyPromo(page, code);
      await expect(promoMessage(page)).toHaveText('Invalid promo code');
      await expectTotals(page, { subtotal: '$30.00', discount: null, shipping: '$5.00', total: '$35.00' });
    }
  });

  test('the discount is no longer given when the subtotal later drops below $30.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });

    await decreaseButton(page, 'Colombia Supremo').click(); // $15.00
    await expect(page.getByTestId('discount')).toBeHidden();
    await expectTotals(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });
  });

  test('the discount is shown as a negative amount and subtracted from the total', async ({ page }) => {
    await addToCart(page, 'Sencha Green Tea', 3); // $36.00
    await applyPromo(page, 'SAVE10');
    await expect(page.getByTestId('discount')).toHaveText('-$3.60');
    await expectTotals(page, { subtotal: '$36.00', discount: '-$3.60', shipping: '$5.00', total: '$37.40' });
  });

  test('the promo code does not survive a page reload (the cart does)', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, { subtotal: '$54.00', discount: '-$5.40', shipping: '$5.00', total: '$53.60' });

    await page.reload();

    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(quantityOf(page, 'Ethiopia Yirgacheffe')).toHaveText('3');
    await expect(lineTotal(page, 'Ethiopia Yirgacheffe')).toHaveText('$54.00');
    await expect(promoInput(page)).toHaveValue('');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expectTotals(page, { subtotal: '$54.00', discount: null, shipping: 'Free', total: '$54.00' });

    // The code can be applied again after the reload.
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, { subtotal: '$54.00', discount: '-$5.40', shipping: '$5.00', total: '$53.60' });
  });
});
