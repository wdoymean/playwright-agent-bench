import { expect, Locator, Page } from '@playwright/test';

export interface ProductSpec {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: string;
  priceNum: number;
  stock: number;
}

export const CATALOG_PRODUCTS: ProductSpec[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', priceNum: 18.0, stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', priceNum: 15.0, stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', priceNum: 25.0, stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', priceNum: 12.0, stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', priceNum: 9.5, stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', priceNum: 8.0, stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', priceNum: 45.0, stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', priceNum: 22.0, stock: 4 },
];

export function catalogRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Catalog' });
}

export function cartRegion(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function checkoutRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation' });
}

export function productCard(page: Page, name: string): Locator {
  return catalogRegion(page).getByRole('list', { name: 'Products' }).getByRole('listitem', { name });
}

export async function getDisplayedProductNames(page: Page): Promise<string[]> {
  const headings = catalogRegion(page)
    .getByRole('list', { name: 'Products' })
    .getByRole('heading', { level: 3 });
  return headings.allTextContents();
}

export async function addToCart(page: Page, productName: string, times = 1): Promise<void> {
  const button = productCard(page, productName).getByRole('button', { name: 'Add to cart' });
  for (let i = 0; i < times; i++) {
    await button.click();
  }
}

export function cartLine(page: Page, productName: string): Locator {
  return cartRegion(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: productName });
}

export function cartSummaryTerm(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total'): Locator {
  return cartRegion(page).locator(`xpath=.//dt[normalize-space()="${label}"]`);
}

export function cartSummaryValue(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total'): Locator {
  return cartRegion(page).locator(`xpath=.//dt[normalize-space()="${label}"]/following-sibling::dd[1]`);
}

export async function applyPromoCode(page: Page, code: string): Promise<void> {
  const cart = cartRegion(page);
  await cart.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await cart.getByRole('button', { name: 'Apply' }).click();
}

export async function expectHeaderCartCount(page: Page, count: number): Promise<void> {
  await expect(page.getByRole('banner')).toContainText(`Cart (${count})`);
}
