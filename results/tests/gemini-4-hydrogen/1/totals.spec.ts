import { test, expect, type Page } from '@playwright/test';

function getProductCard(page: Page, name: string) {
  return page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name });
}

function getCartRegion(page: Page) {
  return page.getByRole('complementary', { name: 'Cart' });
}

async function getSummaryValue(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total') {
  const cart = getCartRegion(page);
  return cart
    .locator('dt', { hasText: new RegExp(`^${label}$`) })
    .locator('xpath=following-sibling::dd[1]')
    .textContent();
}

async function expectNoDiscountRow(page: Page) {
  const cart = getCartRegion(page);
  await expect(cart.getByRole('term').filter({ hasText: /^Discount$/ })).toHaveCount(0);
}

test.describe('Totals, promo codes, and shipping', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('spec example 1: 1 x Colombia Supremo, no promo -> Subtotal $15.00, no Discount, Shipping $5.00, Total $20.00', async ({
    page,
  }) => {
    await getProductCard(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    await expectNoDiscountRow(page);
    expect(await getSummaryValue(page, 'Subtotal')).toBe('$15.00');
    expect(await getSummaryValue(page, 'Shipping')).toBe('$5.00');
    expect(await getSummaryValue(page, 'Total')).toBe('$20.00');
  });

  test('spec example 2: 2 x House Espresso Blend, no promo -> Subtotal $50.00, no Discount, Shipping Free, Total $50.00', async ({
    page,
  }) => {
    const addButton = getProductCard(page, 'House Espresso Blend').getByRole('button', {
      name: 'Add to cart',
    });
    await addButton.click();
    await addButton.click();

    await expectNoDiscountRow(page);
    expect(await getSummaryValue(page, 'Subtotal')).toBe('$50.00');
    expect(await getSummaryValue(page, 'Shipping')).toBe('Free');
    expect(await getSummaryValue(page, 'Total')).toBe('$50.00');
  });

  test('spec example 3: 3 x Ethiopia Yirgacheffe + SAVE10 -> Subtotal $54.00, Discount -$5.40, Shipping $5.00, Total $53.60', async ({
    page,
  }) => {
    const cart = getCartRegion(page);
    const addButton = getProductCard(page, 'Ethiopia Yirgacheffe').getByRole('button', {
      name: 'Add to cart',
    });
    await addButton.click();
    await addButton.click();
    await addButton.click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    expect(await getSummaryValue(page, 'Subtotal')).toBe('$54.00');
    expect(await getSummaryValue(page, 'Discount')).toBe('-$5.40');
    expect(await getSummaryValue(page, 'Shipping')).toBe('$5.00');
    expect(await getSummaryValue(page, 'Total')).toBe('$53.60');
  });

  test('promo code is case-insensitive and invalid codes show error without discount', async ({
    page,
  }) => {
    const cart = getCartRegion(page);
    const addButton = getProductCard(page, 'Colombia Supremo').getByRole('button', {
      name: 'Add to cart',
    });
    // Exact $30.00 subtotal boundary
    await addButton.click();
    await addButton.click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('BADCODE');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('Invalid promo code');
    await expectNoDiscountRow(page);
    expect(await getSummaryValue(page, 'Total')).toBe('$35.00');

    // Lowercase save10 works at $30.00
    await cart.getByRole('textbox', { name: 'Promo code' }).fill('save10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    expect(await getSummaryValue(page, 'Subtotal')).toBe('$30.00');
    expect(await getSummaryValue(page, 'Discount')).toBe('-$3.00');
    expect(await getSummaryValue(page, 'Shipping')).toBe('$5.00');
    expect(await getSummaryValue(page, 'Total')).toBe('$32.00');
  });

  test('SAVE10 requires subtotal >= $30.00 and discount is removed if subtotal drops below $30.00', async ({
    page,
  }) => {
    const cart = getCartRegion(page);

    // 1 x House Espresso Blend ($25.00) < $30.00
    await getProductCard(page, 'House Espresso Blend')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText(
      'SAVE10 requires a subtotal of $30.00 or more'
    );
    await expectNoDiscountRow(page);
    expect(await getSummaryValue(page, 'Total')).toBe('$30.00');

    // Add Chamomile ($8.00) -> $33.00 >= $30.00 -> apply SAVE10
    await getProductCard(page, 'Chamomile')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    expect(await getSummaryValue(page, 'Subtotal')).toBe('$33.00');
    expect(await getSummaryValue(page, 'Discount')).toBe('-$3.30');
    expect(await getSummaryValue(page, 'Shipping')).toBe('$5.00');
    expect(await getSummaryValue(page, 'Total')).toBe('$34.70');

    // Remove Chamomile -> subtotal drops to $25.00 -> discount is no longer given
    await cart
      .getByRole('list', { name: 'Cart items' })
      .getByRole('listitem', { name: 'Chamomile' })
      .getByRole('button', { name: 'Remove Chamomile' })
      .click();
    await expectNoDiscountRow(page);
    expect(await getSummaryValue(page, 'Subtotal')).toBe('$25.00');
    expect(await getSummaryValue(page, 'Shipping')).toBe('$5.00');
    expect(await getSummaryValue(page, 'Total')).toBe('$30.00');
  });

  test('free shipping depends on subtotal AFTER discount being $50.00 or more', async ({ page }) => {
    const cart = getCartRegion(page);

    // 2 x Colombia Supremo ($30) + 1 x House Espresso Blend ($25) = $55.00
    // With SAVE10: -$5.50 -> after discount = $49.50 (< $50.00) -> Shipping $5.00
    const colombiaAdd = getProductCard(page, 'Colombia Supremo').getByRole('button', {
      name: 'Add to cart',
    });
    await colombiaAdd.click();
    await colombiaAdd.click();
    await getProductCard(page, 'House Espresso Blend')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();

    expect(await getSummaryValue(page, 'Subtotal')).toBe('$55.00');
    expect(await getSummaryValue(page, 'Discount')).toBe('-$5.50');
    expect(await getSummaryValue(page, 'Shipping')).toBe('$5.00');
    expect(await getSummaryValue(page, 'Total')).toBe('$54.50');

    // Add 1 x Chamomile ($8.00) -> Subtotal $63.00, Discount -$6.30 -> after discount = $56.70 (>= $50.00) -> Free
    await getProductCard(page, 'Chamomile')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    expect(await getSummaryValue(page, 'Subtotal')).toBe('$63.00');
    expect(await getSummaryValue(page, 'Discount')).toBe('-$6.30');
    expect(await getSummaryValue(page, 'Shipping')).toBe('Free');
    expect(await getSummaryValue(page, 'Total')).toBe('$56.70');
  });
});
