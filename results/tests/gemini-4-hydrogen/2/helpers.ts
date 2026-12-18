import { expect, Locator, Page } from '@playwright/test';

export function catalogRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Catalog' });
}

export function productCard(page: Page, name: string): Locator {
  return page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name });
}

export function cartRegion(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function cartLine(page: Page, name: string): Locator {
  return cartRegion(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name });
}

export async function addToCart(page: Page, name: string, count = 1): Promise<void> {
  const btn = productCard(page, name).getByRole('button', { name: 'Add to cart' });
  for (let i = 0; i < count; i++) {
    await btn.click();
  }
}

export function summaryValue(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total'): Locator {
  return cartRegion(page)
    .locator('dt', { hasText: new RegExp(`^${label}$`) })
    .locator('xpath=following-sibling::dd[1]');
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  const cart = cartRegion(page);
  await cart.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await cart.getByRole('button', { name: 'Apply' }).click();
}

export async function expectTotals(
  page: Page,
  expected: { subtotal: string; discount?: string | null; shipping: string; total: string },
): Promise<void> {
  await expect(summaryValue(page, 'Subtotal')).toHaveText(expected.subtotal);
  const discountTerm = cartRegion(page).locator('dt', { hasText: /^Discount$/ });
  const discountDef = summaryValue(page, 'Discount');
  if (expected.discount) {
    await expect(discountTerm).toBeVisible();
    await expect(discountDef).toBeVisible();
    await expect(discountDef).toHaveText(expected.discount);
  } else {
    await expect(discountTerm).toBeHidden();
    await expect(discountDef).toBeHidden();
  }
  await expect(summaryValue(page, 'Shipping')).toHaveText(expected.shipping);
  await expect(summaryValue(page, 'Total')).toHaveText(expected.total);
}
