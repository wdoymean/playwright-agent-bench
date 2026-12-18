import { test, expect, Page } from '@playwright/test';

async function getCartTotals(page: Page) {
  const cart = page.getByRole('complementary', { name: 'Cart' });
  const terms = await cart.getByRole('term').allInnerTexts();
  const defs = await cart.getByRole('definition').allInnerTexts();
  const totals: Record<string, string> = {};
  for (let i = 0; i < terms.length; i++) {
    totals[terms[i].trim()] = defs[i].trim();
  }
  return totals;
}

test.describe('Totals and Discounts', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('SPEC example 1: 1 × Colombia Supremo, no promo', async ({ page }) => {
    await page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    const totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$15.00');
    expect(totals['Discount']).toBeUndefined();
    expect(totals['Shipping']).toBe('$5.00');
    expect(totals['Total']).toBe('$20.00');
  });

  test('SPEC example 2: 2 × House Espresso Blend, no promo (free shipping at $50)', async ({ page }) => {
    const btn = page.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' });
    await btn.click();
    await btn.click();

    const totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$50.00');
    expect(totals['Discount']).toBeUndefined();
    expect(totals['Shipping']).toBe('Free');
    expect(totals['Total']).toBe('$50.00');
  });

  test('SPEC example 3: 3 × Ethiopia Yirgacheffe, SAVE10 (subtotal after discount $48.60 < $50)', async ({ page }) => {
    const btn = page.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await btn.click();
    await btn.click();
    await btn.click();

    const cart = page.getByRole('complementary', { name: 'Cart' });
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');

    const totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$54.00');
    expect(totals['Discount']).toBe('-$5.40');
    expect(totals['Shipping']).toBe('$5.00');
    expect(totals['Total']).toBe('$53.60');
  });

  test('Promo code case-insensitivity: save10 works same as SAVE10', async ({ page }) => {
    // 2 x Colombia Supremo = $30.00
    const btn = page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await btn.click();
    await btn.click();

    const cart = page.getByRole('complementary', { name: 'Cart' });
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('save10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    const totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$30.00');
    expect(totals['Discount']).toBe('-$3.00');
    expect(totals['Shipping']).toBe('$5.00');
    expect(totals['Total']).toBe('$32.00');
  });

  test('SAVE10 requires subtotal of $30.00 or more', async ({ page }) => {
    // 1 x Colombia Supremo = $15.00 (< $30.00)
    await page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    const cart = page.getByRole('complementary', { name: 'Cart' });
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');

    const totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$15.00');
    expect(totals['Discount']).toBeUndefined();
    expect(totals['Shipping']).toBe('$5.00');
    expect(totals['Total']).toBe('$20.00');
  });

  test('Invalid promo codes show "Invalid promo code" and give no discount', async ({ page }) => {
    // 2 x Colombia Supremo = $30.00
    const btn = page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await btn.click();
    await btn.click();

    const cart = page.getByRole('complementary', { name: 'Cart' });

    // Invalid code
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('DISCOUNT50');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('Invalid promo code');

    let totals = await getCartTotals(page);
    expect(totals['Discount']).toBeUndefined();

    // Empty code
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('Invalid promo code');

    totals = await getCartTotals(page);
    expect(totals['Discount']).toBeUndefined();
  });

  test('Discount is removed if subtotal drops below $30.00', async ({ page }) => {
    // 2 x Colombia Supremo = $30.00
    const addBtn = page.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await addBtn.click();
    await addBtn.click();

    const cart = page.getByRole('complementary', { name: 'Cart' });
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    let totals = await getCartTotals(page);
    expect(totals['Discount']).toBe('-$3.00');

    // Decrease quantity to 1 -> Subtotal becomes $15.00 (< $30.00)
    await cart.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();

    totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$15.00');
    expect(totals['Discount']).toBeUndefined();
    expect(totals['Shipping']).toBe('$5.00');
    expect(totals['Total']).toBe('$20.00');

    // Increase back to 2 -> Subtotal becomes $30.00 -> discount given again
    await cart.getByRole('button', { name: 'Increase quantity of Colombia Supremo' }).click();
    totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$30.00');
    expect(totals['Discount']).toBe('-$3.00');
    expect(totals['Total']).toBe('$32.00');
  });

  test('Free shipping when subtotal after discount is $50.00 or more', async ({ page }) => {
    // Pour-Over Kettle ($45.00) + Ceramic Dripper ($22.00) = $67.00
    await page.getByRole('listitem', { name: 'Pour-Over Kettle' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('listitem', { name: 'Ceramic Dripper' }).getByRole('button', { name: 'Add to cart' }).click();

    const cart = page.getByRole('complementary', { name: 'Cart' });
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    // Subtotal $67.00, 10% discount -$6.70 -> Net $60.30 >= $50.00 -> Shipping Free -> Total $60.30
    const totals = await getCartTotals(page);
    expect(totals['Subtotal']).toBe('$67.00');
    expect(totals['Discount']).toBe('-$6.70');
    expect(totals['Shipping']).toBe('Free');
    expect(totals['Total']).toBe('$60.30');
  });
});
