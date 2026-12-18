import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  decreaseButton,
  discount,
  openShop,
  promoMessage,
  shipping,
  subtotal,
  total,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await openShop(page);
});

test('totals for a single product: subtotal, shipping and total', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');

  await expect(subtotal(page)).toHaveText('$15.00');
  await expect(discount(page)).toBeHidden();
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$20.00');
});

test('totals for several products add up the line totals', async ({ page }) => {
  await addToCart(page, 'Chamomile'); // $8.00
  await addToCart(page, 'Colombia Supremo'); // $15.00
  await addToCart(page, 'Ethiopia Yirgacheffe'); // $18.00

  await expect(subtotal(page)).toHaveText('$41.00');
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$46.00');
});

test('shipping is free from a subtotal of $50.00', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend'); // $25.00
  await addToCart(page, 'House Espresso Blend'); // $50.00

  await expect(subtotal(page)).toHaveText('$50.00');
  await expect(shipping(page)).toHaveText('Free');
  await expect(total(page)).toHaveText('$50.00');
});

test('SAVE10 gives 10% off the subtotal', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe'); // $18.00
  await addToCart(page, 'Ethiopia Yirgacheffe'); // $36.00
  await addToCart(page, 'Ethiopia Yirgacheffe'); // $54.00

  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expect(discount(page)).toBeVisible();
  await expect(discount(page)).toHaveText('-$5.40');
  await expect(subtotal(page)).toHaveText('$54.00');
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$53.60');
});

test('the promo code is case-insensitive', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo'); // $30.00

  await applyPromo(page, 'save10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expect(discount(page)).toHaveText('-$3.00');
  await expect(total(page)).toHaveText('$32.00');
});

test('SAVE10 can be applied from a subtotal of exactly $30.00', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo'); // $30.00

  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expect(discount(page)).toHaveText('-$3.00');
  await expect(total(page)).toHaveText('$32.00');
});

test('SAVE10 is refused below a subtotal of $30.00', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo'); // $15.00

  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
  await expect(discount(page)).toBeHidden();
  await expect(subtotal(page)).toHaveText('$15.00');
  await expect(total(page)).toHaveText('$20.00');
});

test('an unknown promo code is rejected', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');

  await applyPromo(page, 'NOPE');

  await expect(promoMessage(page)).toHaveText('Invalid promo code');
  await expect(discount(page)).toBeHidden();
  await expect(total(page)).toHaveText('$20.00');
});

test('the discount is dropped when the subtotal falls below $30.00 again', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo'); // $30.00
  await applyPromo(page, 'SAVE10');
  await expect(discount(page)).toHaveText('-$3.00');

  await decreaseButton(page, 'Colombia Supremo').click(); // $15.00

  await expect(subtotal(page)).toHaveText('$15.00');
  await expect(discount(page)).toBeHidden();
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$20.00');
});

test('shipping is free when the subtotal after the discount is $50.00 or more', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo'); // $60.00 in total
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Colombia Supremo');

  await applyPromo(page, 'SAVE10');

  await expect(subtotal(page)).toHaveText('$60.00');
  await expect(discount(page)).toHaveText('-$6.00');
  await expect(shipping(page)).toHaveText('Free');
  await expect(total(page)).toHaveText('$54.00');
});

test('shipping is charged when the subtotal after the discount is below $50.00', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend'); // $25.00
  await addToCart(page, 'Ceramic Dripper'); // $22.00
  await addToCart(page, 'Chamomile'); // $8.00 -> $55.00

  await applyPromo(page, 'SAVE10');

  await expect(subtotal(page)).toHaveText('$55.00');
  await expect(discount(page)).toHaveText('-$5.50');
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$54.50');
});

test('money is always shown with two decimals', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo'); // $15.00
  await addToCart(page, 'Chamomile'); // $8.00
  await addToCart(page, 'Chamomile'); // $31.00 in total

  await applyPromo(page, 'SAVE10');

  await expect(subtotal(page)).toHaveText('$31.00');
  await expect(discount(page)).toHaveText('-$3.10');
  await expect(shipping(page)).toHaveText('$5.00');
  await expect(total(page)).toHaveText('$32.90');

  for (const amount of [subtotal(page), discount(page), shipping(page), total(page)]) {
    expect(await amount.innerText()).toMatch(/^-?\$\d+\.\d{2}$/);
  }
});
