import { test, expect } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartBadge,
  decreaseButton,
  lineQuantity,
  promoInput,
  promoMessage,
  expectTotals,
  subtotal,
  total,
  shipping,
  discount,
} from './helpers';

test.describe('Totals', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('shows subtotal, shipping and total in $X.XX format', async ({ page }) => {
    // 1 x Colombia Supremo ($15.00): no discount, $5.00 shipping, $20.00 total.
    await addToCart(page, 'Colombia Supremo');
    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });
  });

  test('the subtotal is the sum of the line totals', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await addToCart(page, 'Ethiopia Yirgacheffe'); // $18.00
    await expectTotals(page, {
      subtotal: '$48.00',
      discount: null,
      shipping: '$5.00',
      total: '$53.00',
    });

    // Removing a line is reflected in every figure.
    await decreaseButton(page, 'Colombia Supremo').click();
    await expectTotals(page, {
      subtotal: '$33.00',
      discount: null,
      shipping: '$5.00',
      total: '$38.00',
    });
  });

  test('shipping is $5.00 below $50.00 and free from $50.00', async ({ page }) => {
    // 2 x Ceramic Dripper = $44.00 -> shipping is charged.
    await addToCart(page, 'Ceramic Dripper', 2);
    await expectTotals(page, {
      subtotal: '$44.00',
      discount: null,
      shipping: '$5.00',
      total: '$49.00',
    });

    // One more Ceramic Dripper ($66.00) -> free shipping.
    await addToCart(page, 'Ceramic Dripper');
    await expectTotals(page, {
      subtotal: '$66.00',
      discount: null,
      shipping: 'Free',
      total: '$66.00',
    });

    // Dropping back under $50.00 charges shipping again.
    await decreaseButton(page, 'Ceramic Dripper').click();
    await expectTotals(page, {
      subtotal: '$44.00',
      discount: null,
      shipping: '$5.00',
      total: '$49.00',
    });
  });

  test('shipping is free when the subtotal is exactly $50.00', async ({ page }) => {
    // 2 x House Espresso Blend = exactly $50.00.
    await addToCart(page, 'House Espresso Blend', 2);
    await expectTotals(page, {
      subtotal: '$50.00',
      discount: null,
      shipping: 'Free',
      total: '$50.00',
    });

    // $47.00 is not enough: 1 x House Espresso Blend + 1 x Ceramic Dripper.
    await decreaseButton(page, 'House Espresso Blend').click(); // -> $25.00
    await addToCart(page, 'Ceramic Dripper'); // -> $47.00
    await expectTotals(page, {
      subtotal: '$47.00',
      discount: null,
      shipping: '$5.00',
      total: '$52.00',
    });

    // $59.00 is enough again.
    await addToCart(page, 'Sencha Green Tea'); // -> $59.00
    await expectTotals(page, {
      subtotal: '$59.00',
      discount: null,
      shipping: 'Free',
      total: '$59.00',
    });
  });

  test('no discount row is shown without a promo code', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: null,
      shipping: 'Free',
      total: '$54.00',
    });
  });

  test('SAVE10 gives 10% off the subtotal', async ({ page }) => {
    // 3 x Ethiopia Yirgacheffe = $54.00 -> -$5.40, shipping $5.00, total $53.60.
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });
    await expect(promoInput(page)).toHaveValue('SAVE10');
  });

  test('the discount is shown as a negative amount', async ({ page }) => {
    await addToCart(page, 'Pour-Over Kettle'); // $45.00
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toBeVisible();
    await expect(discount(page)).toHaveText('-$4.50');
    await expectTotals(page, {
      subtotal: '$45.00',
      discount: '-$4.50',
      shipping: '$5.00',
      total: '$45.50',
    });
  });

  test('the promo code is case-insensitive', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'save10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });
  });

  test('SAVE10 can be applied when the subtotal is exactly $30.00', async ({ page }) => {
    // 2 x Colombia Supremo = $30.00.
    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });
  });

  test('SAVE10 is refused below $30.00 and gives no discount', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo'); // $15.00
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });

    // Reaching $30.00 afterwards and applying again works.
    await addToCart(page, 'Colombia Supremo'); // $30.00
    await applyPromo(page, 'SAVE10');
    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.00');
  });

  test('any other code is invalid', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'WELCOME5');
    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: null,
      shipping: 'Free',
      total: '$54.00',
    });

    await applyPromo(page, 'SAVE20');
    await expect(promoMessage(page)).toHaveText('Invalid promo code');

    await applyPromo(page, '');
    await expect(promoMessage(page)).toHaveText('Invalid promo code');
  });

  test('an invalid code applied after SAVE10 removes the discount', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$5.40');

    await applyPromo(page, 'NOPE');
    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: null,
      shipping: 'Free',
      total: '$54.00',
    });
  });

  test('the discount is no longer given when the subtotal drops below $30.00', async ({
    page,
  }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$5.40');

    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(subtotal(page)).toHaveText('$36.00');
    await expect(discount(page)).toHaveText('-$3.60');

    await decreaseButton(page, 'Ethiopia Yirgacheffe').click();
    await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('1');
    await expectTotals(page, {
      subtotal: '$18.00',
      discount: null,
      shipping: '$5.00',
      total: '$23.00',
    });
  });

  test('shipping is decided on the subtotal after the discount', async ({ page }) => {
    // $54.00 is above the free-shipping threshold, but $48.60 after the
    // 10% discount is not.
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });

    // One more unit: $72.00 - $7.20 = $64.80 -> free shipping.
    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expectTotals(page, {
      subtotal: '$72.00',
      discount: '-$7.20',
      shipping: 'Free',
      total: '$64.80',
    });
  });

  test('the promo code does not survive a page reload, the cart does', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(total(page)).toHaveText('$53.60');
    await expect(cartBadge(page)).toHaveText('Cart (3)');

    await page.reload();

    // The cart and its quantities are intact, but the discount is gone.
    await expect(cartBadge(page)).toHaveText('Cart (3)');
    await expect(lineQuantity(page, 'Ethiopia Yirgacheffe')).toHaveText('3');
    await expect(promoMessage(page)).toBeEmpty();
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: null,
      shipping: 'Free',
      total: '$54.00',
    });

    // The code can be applied again after the reload.
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(total(page)).toHaveText('$53.60');
  });
});
