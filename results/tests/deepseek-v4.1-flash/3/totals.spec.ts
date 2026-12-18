import { expect, test } from '@playwright/test';
import {
  addToCart,
  applyPromo,
  applyPromoButton,
  amount,
  cartLine,
  cartLines,
  decreaseButton,
  expectCartCount,
  expectTotals,
  money,
  promoField,
  promoMessage,
  product,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const unit = (name: string) => product(name).cents;

test.describe('Totals', () => {
  test('example: 1 x Colombia Supremo costs $20.00 with $5.00 shipping', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo');

    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });
  });

  test('example: 2 x House Espresso Blend ($50.00) ships for free', async ({ page }) => {
    await addToCart(page, 'House Espresso Blend', 2);

    await expectTotals(page, {
      subtotal: '$50.00',
      discount: null,
      shipping: 'Free',
      total: '$50.00',
    });
  });

  test('example: 3 x Ethiopia Yirgacheffe with SAVE10 totals $53.60', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      // $54.00 - $5.40 = $48.60 is below the $50.00 free shipping threshold
      shipping: '$5.00',
      total: '$53.60',
    });
  });

  test('the subtotal sums the line totals of all products', async ({ page }) => {
    await addToCart(page, 'Pour-Over Kettle', 1);
    await addToCart(page, 'Chamomile', 2);

    const subtotal = unit('Pour-Over Kettle') + unit('Chamomile') * 2; // 4500 + 1600 = 6100
    await expect(cartLines(page)).toHaveCount(2);
    await expect(cartLine(page, 'Chamomile')).toContainText(money(unit('Chamomile') * 2));
    await expectTotals(page, {
      subtotal: money(subtotal), // $61.00
      discount: null,
      shipping: 'Free',
      total: money(subtotal),
    });
  });

  test('money is shown with a dollar sign and two decimals', async ({ page }) => {
    await addToCart(page, 'Chamomile'); // $8.00
    await addToCart(page, 'Colombia Supremo'); // $15.00

    await expect(cartLine(page, 'Chamomile')).toContainText('$8.00');
    await expectTotals(page, {
      subtotal: '$23.00',
      shipping: '$5.00',
      total: '$28.00',
    });
  });

  test('SAVE10 is accepted in lower case', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 2); // $36.00

    await applyPromo(page, 'save10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$36.00',
      discount: '-$3.60',
      shipping: '$5.00',
      total: '$37.40',
    });
  });

  test('SAVE10 is rejected below a $30.00 subtotal', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo'); // $15.00

    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });
  });

  test('SAVE10 is accepted at exactly $30.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00

    await applyPromo(page, 'SAVE10');

    await expect(promoMessage(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });
  });

  test('an unknown promo code shows "Invalid promo code" and gives no discount', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00

    await applyPromo(page, 'FREESHIP');

    await expect(promoMessage(page)).toHaveText('Invalid promo code');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: null,
      shipping: 'Free',
      total: '$54.00',
    });
  });

  test('the discount is dropped again when the subtotal falls below $30.00', async ({ page }) => {
    await addToCart(page, 'Colombia Supremo', 2); // $30.00
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });

    await decreaseButton(page, 'Colombia Supremo').click(); // --> $15.00

    await expectTotals(page, {
      subtotal: '$15.00',
      discount: null,
      shipping: '$5.00',
      total: '$20.00',
    });
  });

  test('shipping is not free when only the pre-discount subtotal reaches $50.00', async ({ page }) => {
    // $50.00 before the discount, but only $45.00 after it
    await addToCart(page, 'House Espresso Blend', 2);
    await applyPromo(page, 'SAVE10');

    await expectTotals(page, {
      subtotal: '$50.00',
      discount: '-$5.00',
      shipping: '$5.00',
      total: '$50.00',
    });
  });

  test('shipping is free when the discounted subtotal still reaches $50.00', async ({ page }) => {
    // $75.00 - 10% = $67.50
    await addToCart(page, 'House Espresso Blend', 3);
    await applyPromo(page, 'SAVE10');

    await expectTotals(page, {
      subtotal: '$75.00',
      discount: '-$7.50',
      shipping: 'Free',
      total: '$67.50',
    });
  });

  test('the promo code does not survive a page reload, the cart does', async ({ page }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, { discount: '-$5.40', total: '$53.60' });

    await page.reload();

    await expectCartCount(page, 3);
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(promoField(page)).toHaveValue('');
    await expect(promoMessage(page)).toHaveText('');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: null,
      shipping: 'Free',
      total: '$54.00',
    });
  });

  test('an empty cart still shows $0.00 totals', async ({ page }) => {
    await expectTotals(page, { subtotal: '$0.00', discount: null, total: '$0.00' });

    await applyPromoButton(page).click();

    await expect(amount(page, 'Total')).toHaveText('$0.00');
    await expect(page.getByRole('complementary', { name: 'Cart' })).toContainText('Your cart is empty');
  });
});
