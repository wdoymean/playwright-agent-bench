import { test, expect } from '@playwright/test';

test.describe('Totals and Promo Codes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('spec example 1: 1 × Colombia Supremo, no promo', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    await catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(page.getByTestId('subtotal')).toHaveText('$15.00');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByText('Discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$20.00');
  });

  test('spec example 2: 2 × House Espresso Blend, no promo (boundary free shipping at $50.00)', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const addEspresso = catalog.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' });
    await addEspresso.click();
    await addEspresso.click();

    await expect(page.getByTestId('subtotal')).toHaveText('$50.00');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByText('Discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$50.00');
  });

  test('spec example 3: 3 × Ethiopia Yirgacheffe, SAVE10', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const addEth = catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await addEth.click();
    await addEth.click();
    await addEth.click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.locator('#promo-message')).toHaveText('SAVE10 applied: 10% off');
    await expect(page.getByTestId('subtotal')).toHaveText('$54.00');
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByText('Discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$5.40');
    // Base for shipping is $54.00 - $5.40 = $48.60 < $50.00, so shipping is $5.00
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$53.60');
  });

  test('shipping is $5.00 below $50.00 and Free at or above $50.00 after discount', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });

    // 1 x Pour-Over Kettle = $45.00
    await catalog.getByRole('listitem', { name: 'Pour-Over Kettle' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByTestId('subtotal')).toHaveText('$45.00');
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$50.00');

    // Add Chamomile ($8.00) => subtotal $53.00
    await catalog.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByTestId('subtotal')).toHaveText('$53.00');
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$53.00');

    // Apply SAVE10 => subtotal $53.00, discount $5.30 => subtotal after discount $47.70 (< $50.00)
    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByTestId('discount')).toHaveText('-$5.30');
    // Shipping becomes $5.00 because post-discount base is $47.70
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$52.70');

    // Add another Chamomile ($8.00) => subtotal $61.00, discount $6.10 => post-discount $54.90 (>= $50.00)
    await catalog.getByRole('listitem', { name: 'Chamomile' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByTestId('subtotal')).toHaveText('$61.00');
    await expect(page.getByTestId('discount')).toHaveText('-$6.10');
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$54.90');
  });

  test('promo code is case-insensitive', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    // Add 2 Colombia Supremo = $30.00
    const addCol = catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await addCol.click();
    await addCol.click();

    // Use lowercase "save10"
    await page.getByRole('textbox', { name: 'Promo code' }).fill('save10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.locator('#promo-message')).toHaveText('SAVE10 applied: 10% off');
    await expect(page.getByTestId('discount')).toHaveText('-$3.00');
    await expect(page.getByTestId('total')).toHaveText('$32.00');
  });

  test('promo code requires subtotal of $30.00 or more', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    // 1 x Colombia Supremo = $15.00 (< $30.00)
    await catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.locator('#promo-message')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByText('Discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$20.00');
  });

  test('invalid promo code shows error message and applies no discount', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    // 2 x Colombia Supremo = $30.00
    const addCol = catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await addCol.click();
    await addCol.click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('DISCOUNT50');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.locator('#promo-message')).toHaveText('Invalid promo code');
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByText('Discount')).toBeHidden();
    await expect(page.getByTestId('total')).toHaveText('$35.00');
  });

  test('discount is removed when subtotal drops below $30.00 and reinstated when back at or above $30.00', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });

    // Add 2 Colombia Supremo = $30.00
    const addCol = catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await addCol.click();
    await addCol.click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$3.00');
    await expect(page.getByTestId('total')).toHaveText('$32.00');

    // Decrease Colombia Supremo to 1 ($15.00)
    await cartSection.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(page.getByTestId('subtotal')).toHaveText('$15.00');
    // Discount row should be hidden, no discount given
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByText('Discount')).toBeHidden();
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$20.00');

    // Increase Colombia Supremo back to 2 ($30.00)
    await cartSection.getByRole('button', { name: 'Increase quantity of Colombia Supremo' }).click();
    await expect(page.getByTestId('subtotal')).toHaveText('$30.00');
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$3.00');
    await expect(page.getByTestId('total')).toHaveText('$32.00');
  });

  test('cart contents survive page reload but promo code does not', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    // Add 2 House Espresso Blend = $50.00
    const addEspresso = catalog.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' });
    await addEspresso.click();
    await addEspresso.click();

    await page.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();

    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText('-$5.00');
    // $50 - $5 = $45 (< $50) => shipping $5.00 => total $50.00
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$50.00');

    // Reload page
    await page.reload();

    // Cart items persisted: subtotal $50.00
    await expect(page.getByTestId('subtotal')).toHaveText('$50.00');

    // Promo code did NOT survive reload
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByText('Discount')).toBeHidden();
    // Shipping is now Free because subtotal is $50.00 and no discount
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$50.00');

    // Promo input is empty and status message is cleared
    await expect(page.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    await expect(page.locator('#promo-message')).toHaveText('');
  });
});
