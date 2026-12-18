import { expect, Locator, Page } from '@playwright/test';

export interface ProductSpec {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: string;
  priceNum: number;
  stock: number;
}

export const CATALOG_PRODUCTS: ProductSpec[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', priceNum: 18, stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', priceNum: 15, stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', priceNum: 25, stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', priceNum: 12, stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', priceNum: 9.5, stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', priceNum: 8, stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', priceNum: 45, stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', priceNum: 22, stock: 4 },
];

export function productList(page: Page): Locator {
  return page.getByRole('list', { name: 'Products' });
}

export function productCard(page: Page, name: string): Locator {
  return productList(page).getByRole('listitem', { name });
}

export async function getDisplayedProductNames(page: Page): Promise<string[]> {
  const headings = productList(page).getByRole('heading', { level: 3 });
  return headings.allTextContents();
}

export async function addToCart(page: Page, productName: string, count = 1): Promise<void> {
  const btn = productCard(page, productName).getByRole('button', { name: 'Add to cart' });
  for (let i = 0; i < count; i++) {
    await btn.click();
  }
}

export function cartRegion(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function cartLine(page: Page, productName: string): Locator {
  return cartRegion(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: productName });
}

export function cartLineQuantity(page: Page, productName: string): Locator {
  return cartLine(page, productName).getByLabel(`Quantity of ${productName}`, { exact: true });
}

export function cartSummaryTerm(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total'): Locator {
  return cartRegion(page).locator('dt', { hasText: new RegExp(`^${label}$`) });
}

export function cartSummaryValue(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total'): Locator {
  return cartSummaryTerm(page, label).locator('+ dd');
}

export async function applyPromoCode(page: Page, code: string): Promise<void> {
  const cart = cartRegion(page);
  await cart.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await cart.getByRole('button', { name: 'Apply' }).click();
}

export async function expectTotals(
  page: Page,
  expected: {
    subtotal: string;
    discount?: string | null;
    shipping: string;
    total: string;
  },
): Promise<void> {
  await expect(cartSummaryValue(page, 'Subtotal')).toHaveText(expected.subtotal);
  if (expected.discount) {
    await expect(cartSummaryTerm(page, 'Discount')).toBeVisible();
    await expect(cartSummaryValue(page, 'Discount')).toBeVisible();
    await expect(cartSummaryValue(page, 'Discount')).toHaveText(expected.discount);
  } else {
    await expect(cartSummaryTerm(page, 'Discount')).toBeHidden();
    await expect(cartSummaryValue(page, 'Discount')).toBeHidden();
  }
  await expect(cartSummaryValue(page, 'Shipping')).toHaveText(expected.shipping);
  await expect(cartSummaryValue(page, 'Total')).toHaveText(expected.total);
}
