import { test, expect } from '@playwright/test';

test.describe('Totals', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('calculates subtotal as the sum of line totals', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    const senchaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Sencha Green Tea' });

    // 1 x Ethiopia ($18.00)
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByTestId('subtotal')).toHaveText('$18.00');

    // Add 2 x Sencha ($12.00 x 2 = $24.00) => subtotal $42.00
    await senchaCard.getByRole('button', { name: 'Add to cart' }).click();
    await senchaCard.getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByTestId('subtotal')).toHaveText('$42.00');
  });

  test('SPEC example 1: 1 × Colombia Supremo with no promo code', async ({ page }) => {
    const colombiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Colombia Supremo' });
    await colombiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await expect(page.getByTestId('subtotal')).toHaveText('$15.00');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$20.00');
  });

  test('SPEC example 2: 2 × House Espresso Blend with no promo code (free shipping threshold)', async ({ page }) => {
    const espressoCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'House Espresso Blend' });
    await espressoCard.getByRole('button', { name: 'Add to cart' }).click();
    await espressoCard.getByRole('button', { name: 'Add to cart' }).click();

    await expect(page.getByTestId('subtotal')).toHaveText('$50.00');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$50.00');
  });

  test('SPEC example 3: 3 × Ethiopia Yirgacheffe with SAVE10', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(page.getByTestId('subtotal')).toHaveText('$54.00');
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$5.40');
    // Subtotal after discount = $54.00 - $5.40 = $48.60 (< $50.00), so shipping is $5.00
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$53.60');
  });

  test('promo code is case-insensitive', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click(); // $36.00 subtotal

    // lowercase save10
    await page.getByRole('textbox', { name: 'Promo code' }).fill('save10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$3.60');
  });

  test('SAVE10 requires subtotal of $30.00 or more', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click(); // $18.00 subtotal

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$23.00');
  });

  test('invalid promo code shows "Invalid promo code" and gives no discount', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click(); // $36.00 subtotal

    await page.getByRole('textbox', { name: 'Promo code' }).fill('BOGUSCODE');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByRole('status')).toHaveText('Invalid promo code');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByTestId('subtotal')).toHaveText('$36.00');
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$41.00');
  });

  test('if subtotal later drops below $30.00, discount is no longer given', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click(); // $36.00 subtotal

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$3.60');

    // Decrease to 1 unit ($18.00 subtotal < $30.00)
    await page.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' }).click();

    await expect(page.getByTestId('subtotal')).toHaveText('$18.00');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$23.00');

    // Increase back to 2 units ($36.00 subtotal >= $30.00): discount is given again
    await page.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' }).click();
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$3.60');
    await expect(page.getByTestId('total')).toHaveText('$37.40');
  });

  test('free shipping when subtotal after discount is >= $50.00', async ({ page }) => {
    // 4 x Colombia Supremo ($15.00 x 4 = $60.00)
    const colombiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Colombia Supremo' });
    for (let i = 0; i < 4; i++) {
      await colombiaCard.getByRole('button', { name: 'Add to cart' }).click();
    }

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByTestId('subtotal')).toHaveText('$60.00');
    await expect(page.getByTestId('discount')).toHaveText('-$6.00');
    // Subtotal after discount = $60.00 - $6.00 = $54.00 (>= $50.00) -> Free shipping!
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$54.00');
  });

  test('promo code does not survive page reload', async ({ page }) => {
    const ethiopiaCard = page.getByRole('region', { name: 'Catalog' }).getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click();
    await ethiopiaCard.getByRole('button', { name: 'Add to cart' }).click(); // $54.00

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$53.60');

    await page.reload();

    // Cart items preserved: subtotal $54.00
    await expect(page.getByTestId('subtotal')).toHaveText('$54.00');
    // Promo code not preserved
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    await expect(page.getByRole('status')).toHaveText('');
    // With no discount, $54.00 >= $50.00 so shipping is Free!
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$54.00');
  });
});
