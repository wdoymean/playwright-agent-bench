import { expect, Locator, Page } from '@playwright/test';

export interface ProductSpec {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: string;
  priceCents: number;
  stock: number;
}

export const CATALOG_PRODUCTS: ProductSpec[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', priceCents: 1800, stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', priceCents: 1500, stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', priceCents: 2500, stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', priceCents: 1200, stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', priceCents: 950, stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', priceCents: 800, stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', priceCents: 4500, stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', priceCents: 2200, stock: 4 },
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
  return catalogRegion(page).getByRole('listitem', { name, exact: true });
}

export function cartItem(page: Page, name: string): Locator {
  return cartRegion(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name, exact: true });
}

export function cartItemQuantity(page: Page, name: string): Locator {
  return cartItem(page, name).getByLabel(`Quantity of ${name}`, { exact: true });
}

export async function addToCart(page: Page, name: string, times = 1): Promise<void> {
  const button = productCard(page, name).getByRole('button', { name: 'Add to cart' });
  for (let i = 0; i < times; i++) {
    await button.click();
  }
}

export async function getVisibleProductNames(page: Page): Promise<string[]> {
  const headings = catalogRegion(page).getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 });
  return headings.allTextContents();
}

export function summaryValue(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total'): Locator {
  return cartRegion(page).locator(`dt:text-is("${label}") + dd`);
}

export function summaryTerm(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total'): Locator {
  return cartRegion(page).locator(`dt:text-is("${label}")`);
}

export async function expectTotals(
  page: Page,
  expected: { subtotal: string; discount?: string | null; shipping: string; total: string }
): Promise<void> {
  await expect(summaryValue(page, 'Subtotal')).toHaveText(expected.subtotal);
  if (expected.discount) {
    await expect(summaryTerm(page, 'Discount')).toBeVisible();
    await expect(summaryValue(page, 'Discount')).toBeVisible();
    await expect(summaryValue(page, 'Discount')).toHaveText(expected.discount);
  } else {
    await expect(summaryTerm(page, 'Discount')).toBeHidden();
    await expect(summaryValue(page, 'Discount')).toBeHidden();
  }
  await expect(summaryValue(page, 'Shipping')).toHaveText(expected.shipping);
  await expect(summaryValue(page, 'Total')).toHaveText(expected.total);
}
