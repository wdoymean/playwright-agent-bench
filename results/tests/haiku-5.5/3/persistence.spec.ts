import { test, expect } from '@playwright/test';
import { P, addToCart, applyPromo, cartPanel, headerCount, promoInput, summaryLabel, summaryValue } from './helpers';

test('the promo code does not survive a page reload, but the cart does', async ({ page }) => {
  await page.goto('/');
  await addToCart(page, P.ethiopia);
  await addToCart(page, P.ethiopia);
  await addToCart(page, P.ethiopia);
  await applyPromo(page, 'SAVE10');
  await expect(summaryLabel(page, 'Discount')).toBeVisible();

  await page.reload();

  await expect(headerCount(page)).toContainText('Cart (3)');
  await expect(summaryValue(page, 'Subtotal')).toHaveText('$54.00');
  await expect(summaryLabel(page, 'Discount')).toHaveCount(0);
  // No discount, and $54.00 subtotal ships free.
  await expect(summaryValue(page, 'Shipping')).toHaveText('Free');
  await expect(summaryValue(page, 'Total')).toHaveText('$54.00');
  await expect(promoInput(page)).toHaveValue('');
  await expect(cartPanel(page).getByRole('status')).toHaveText('');
});
