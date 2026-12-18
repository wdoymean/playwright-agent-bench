import { test, expect } from '@playwright/test';
import {
  addUnits,
  applyPromo,
  cartLine,
  decreaseLine,
  expectCartCount,
  expectCartLine,
  expectTotals,
  promoStatus,
  readTotals,
} from './helpers';

test.describe('Totals', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('money is formatted as $12.34', async ({ page }) => {
    await addUnits(page, 'Colombia Supremo', 1);
    const totals = await readTotals(page);
    for (const label of ['Subtotal', 'Shipping', 'Total']) {
      expect(totals[label]).toMatch(/^\$\d+\.\d{2}$/);
    }
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('$15.00');
  });

  test('1 x Colombia Supremo: subtotal $15.00, shipping $5.00, total $20.00', async ({ page }) => {
    await addUnits(page, 'Colombia Supremo', 1);
    await expectCartLine(page, 'Colombia Supremo', 1, '$15.00');
    await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
  });

  test('2 x House Espresso Blend: subtotal $50.00, free shipping, total $50.00', async ({
    page,
  }) => {
    await addUnits(page, 'House Espresso Blend', 2);
    await expectCartLine(page, 'House Espresso Blend', 2, '$50.00');
    // Subtotal after discount is >= $50.00 -> shipping is free.
    await expectTotals(page, { subtotal: '$50.00', shipping: 'Free', total: '$50.00' });
  });

  test('shipping is $5.00 when the subtotal is below the free threshold', async ({ page }) => {
    // $25.00 + $18.00 = $43.00 < $50.00.
    await addUnits(page, 'House Espresso Blend', 1);
    await addUnits(page, 'Ethiopia Yirgacheffe', 1);
    await expectTotals(page, { subtotal: '$43.00', shipping: '$5.00', total: '$48.00' });
  });

  test('SAVE10 gives 10% off: 3 x Ethiopia Yirgacheffe example from the spec', async ({ page }) => {
    await addUnits(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');

    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expectCartLine(page, 'Ethiopia Yirgacheffe', 3, '$54.00');
    // $54.00 - $5.40 = $48.60 < $50.00, so shipping is still charged.
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });

    // The discount is rendered as a negative amount.
    const totals = await readTotals(page);
    expect(totals.Discount).toMatch(/^-\$\d+\.\d{2}$/);
  });

  test('promo codes are case-insensitive', async ({ page }) => {
    await addUnits(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'save10');

    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });
  });

  test('SAVE10 requires a subtotal of $30.00 or more', async ({ page }) => {
    await addUnits(page, 'Colombia Supremo', 1); // $15.00 < $30.00
    await applyPromo(page, 'SAVE10');

    await expect(promoStatus(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
  });

  test('SAVE10 works at exactly a $30.00 subtotal', async ({ page }) => {
    await addUnits(page, 'Colombia Supremo', 2); // exactly $30.00
    await applyPromo(page, 'SAVE10');

    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expectTotals(page, {
      subtotal: '$30.00',
      discount: '-$3.00',
      shipping: '$5.00',
      total: '$32.00',
    });
  });

  test('any other promo code is invalid and gives no discount', async ({ page }) => {
    await addUnits(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'FREEBIE');

    await expect(promoStatus(page)).toHaveText('Invalid promo code');
    await expectTotals(page, { subtotal: '$30.00', shipping: '$5.00', total: '$35.00' });
  });

  test('the discount disappears when the subtotal drops below $30.00', async ({ page }) => {
    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expectTotals(page, {
      subtotal: '$54.00',
      discount: '-$5.40',
      shipping: '$5.00',
      total: '$53.60',
    });

    // Drop to a single unit: $18.00 < $30.00 -> no discount any more.
    await decreaseLine(page, 'Ethiopia Yirgacheffe', 2);
    await expectCartCount(page, 1);
    await expectCartLine(page, 'Ethiopia Yirgacheffe', 1, '$18.00');
    await expectTotals(page, { subtotal: '$18.00', shipping: '$5.00', total: '$23.00' });
  });

  test('the discount follows the subtotal while it stays at or above $30.00', async ({ page }) => {
    await addUnits(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromo(page, 'SAVE10');

    // 2 x $18.00 = $36.00 >= $30.00 -> still 10% off, of the current subtotal.
    await decreaseLine(page, 'Ethiopia Yirgacheffe', 1);
    await expectCartCount(page, 2);
    await expectTotals(page, {
      subtotal: '$36.00',
      discount: '-$3.60',
      shipping: '$5.00',
      total: '$37.40',
    });
  });

  test('totals are the sum over several different lines', async ({ page }) => {
    await addUnits(page, 'Chamomile', 2); // $16.00
    await addUnits(page, 'Ceramic Dripper', 1); // $22.00 -> subtotal $38.00
    await expectCartCount(page, 3);
    await expectCartLine(page, 'Chamomile', 2, '$16.00');
    await expectCartLine(page, 'Ceramic Dripper', 1, '$22.00');
    await expectTotals(page, { subtotal: '$38.00', shipping: '$5.00', total: '$43.00' });
  });
});
