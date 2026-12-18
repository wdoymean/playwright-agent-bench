import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  cartLine,
  expectCartCount,
  expectTotals,
  promoMessage,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('one product: subtotal, no discount, $5.00 shipping, total', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');

  await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
  await expect(promoMessage(page)).toHaveText('');
});

test('shipping costs $5.00 for a subtotal below $50.00', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend');
  await addToCart(page, 'Ceramic Dripper');

  await expectTotals(page, { subtotal: '$47.00', shipping: '$5.00', total: '$52.00' });
});

test('shipping is free from exactly $50.00 subtotal', async ({ page }) => {
  // exactly $50.00
  await addToCart(page, 'House Espresso Blend', 2);
  await expectTotals(page, { subtotal: '$50.00', shipping: 'Free', total: '$50.00' });

  // above $50.00
  await addToCart(page, 'Chamomile', 2);
  await expectTotals(page, { subtotal: '$66.00', shipping: 'Free', total: '$66.00' });
});

test('spec example: 3 x Ethiopia Yirgacheffe with SAVE10', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await expectTotals(page, { subtotal: '$54.00', shipping: 'Free', total: '$54.00' });

  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  // discount is 10% of the subtotal, shown as a negative amount
  await expectTotals(page, {
    subtotal: '$54.00',
    discount: '-$5.40',
    shipping: '$5.00',
    total: '$53.60',
  });
});

test('the promo code is case-insensitive', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);

  await applyPromo(page, 'save10');
  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expectTotals(page, {
    subtotal: '$30.00',
    discount: '-$3.00',
    shipping: '$5.00',
    total: '$32.00',
  });
});

test('the promo code can be applied from exactly $30.00 subtotal', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await expectTotals(page, { subtotal: '$30.00', shipping: '$5.00', total: '$35.00' });

  await applyPromo(page, 'Save10');

  await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
  await expectTotals(page, {
    subtotal: '$30.00',
    discount: '-$3.00',
    shipping: '$5.00',
    total: '$32.00',
  });
});

test('the promo code is rejected below a $30.00 subtotal', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await addToCart(page, 'Chamomile');

  await applyPromo(page, 'SAVE10');

  await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
  await expectTotals(page, { subtotal: '$23.00', shipping: '$5.00', total: '$28.00' });
});

test('an unknown promo code is reported as invalid and gives no discount', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);

  await applyPromo(page, 'BOGUS');

  await expect(promoMessage(page)).toHaveText('Invalid promo code');
  await expectTotals(page, { subtotal: '$30.00', shipping: '$5.00', total: '$35.00' });
});

test('the discount is withdrawn when the subtotal drops below $30.00 again', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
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

  await expectCartCount(page, 1);
  await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
});

test('free shipping is measured on the subtotal after the discount', async ({ page }) => {
  // $58.00 subtotal, free shipping without a promo
  await addToCart(page, 'House Espresso Blend', 2);
  await addToCart(page, 'Chamomile');
  await expectTotals(page, { subtotal: '$58.00', shipping: 'Free', total: '$58.00' });

  await applyPromo(page, 'SAVE10');

  // $58.00 - $5.80 = $52.20, still above the free-shipping threshold
  await expectTotals(page, {
    subtotal: '$58.00',
    discount: '-$5.80',
    shipping: 'Free',
    total: '$52.20',
  });

  // $33.00 - $3.30 = $29.70: shipping is charged again
  await cartLine(page, 'House Espresso Blend')
    .getByRole('button', { name: 'Decrease quantity of House Espresso Blend' })
    .click();
  await expectTotals(page, {
    subtotal: '$33.00',
    discount: '-$3.30',
    shipping: '$5.00',
    total: '$34.70',
  });
});

test('the promo code does not survive a page reload', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');
  await expectTotals(page, {
    subtotal: '$30.00',
    discount: '-$3.00',
    shipping: '$5.00',
    total: '$32.00',
  });

  await page.reload();

  // the cart survives ...
  await expectCartCount(page, 2);
  // ... but the promo code does not
  await expectTotals(page, { subtotal: '$30.00', shipping: '$5.00', total: '$35.00' });
  await expect(promoMessage(page)).toHaveText('');
});
