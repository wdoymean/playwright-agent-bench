import { expect, Locator, Page } from '@playwright/test';

export type Product = { name: string; category: string; price: string; stock: number };

/** Catalog as described in SPEC.md, in "Featured" order. */
export const PRODUCTS: Product[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', stock: 4 },
];

export const FEATURED_ORDER = PRODUCTS.map((p) => p.name);

export const byName = (name: string): Product => {
  const found = PRODUCTS.find((p) => p.name === name);
  if (!found) throw new Error(`Unknown product ${name}`);
  return found;
};

/* ------------------------------- catalog ------------------------------- */

export function productsList(page: Page): Locator {
  return page.getByRole('list', { name: 'Products' });
}

export function productCard(page: Page, name: string): Locator {
  return productsList(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
}

export function productHeadings(page: Page): Locator {
  return productsList(page).getByRole('heading', { level: 3 });
}

export async function visibleProductNames(page: Page): Promise<string[]> {
  return productHeadings(page).allTextContents();
}

export async function addToCart(page: Page, name: string, times = 1): Promise<void> {
  const button = productCard(page, name).getByRole('button', { name: 'Add to cart' });
  for (let i = 0; i < times; i++) {
    await button.click();
  }
}

/* --------------------------------- cart -------------------------------- */

export function cartPanel(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function cartItems(page: Page): Locator {
  return cartPanel(page).getByRole('list', { name: 'Cart items' });
}

export function cartLine(page: Page, name: string): Locator {
  return cartItems(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: `Remove ${name}`, exact: true }) });
}

export function quantityOf(page: Page, name: string): Locator {
  return cartLine(page, name).locator(`[aria-label="Quantity of ${name}"]`);
}

export function promoInput(page: Page): Locator {
  return page.getByRole('textbox', { name: 'Promo code' });
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoInput(page).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

export function promoMessage(page: Page): Locator {
  return cartPanel(page).getByRole('status');
}

export function cartCount(page: Page): Locator {
  return page.getByRole('banner').getByText(/^Cart \(\d+\)$/);
}

export async function expectCartCount(page: Page, units: number): Promise<void> {
  await expect(cartCount(page)).toHaveText(`Cart (${units})`);
}

export function checkoutButton(page: Page): Locator {
  return cartPanel(page).getByRole('button', { name: 'Checkout' });
}

/* -------------------------------- totals ------------------------------- */

export type RowLabel = 'Subtotal' | 'Discount' | 'Shipping' | 'Total';

export function totalRow(page: Page, label: RowLabel): Locator {
  return cartPanel(page)
    .locator('dt')
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator('xpath=following-sibling::dd[1]');
}

export type ExpectedTotals = {
  subtotal: string;
  /** `null`/omitted means the Discount row must not be shown at all. */
  discount?: string | null;
  shipping: string;
  total: string;
};

export async function expectTotals(page: Page, expected: ExpectedTotals): Promise<void> {
  await expect(totalRow(page, 'Subtotal')).toHaveText(expected.subtotal);

  if (expected.discount === null || expected.discount === undefined) {
    await expect(totalRow(page, 'Discount')).toBeHidden();
  } else {
    await expect(totalRow(page, 'Discount')).toBeVisible();
    await expect(totalRow(page, 'Discount')).toHaveText(expected.discount);
  }

  await expect(totalRow(page, 'Shipping')).toHaveText(expected.shipping);
  await expect(totalRow(page, 'Total')).toHaveText(expected.total);
}

/* ------------------------------- checkout ------------------------------ */

export function shopMain(page: Page): Locator {
  return page.getByRole('main');
}

export function catalogRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Catalog' });
}

export function checkoutPage(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationPage(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation' });
}

export async function openCheckout(page: Page): Promise<void> {
  await checkoutButton(page).click();
  await expect(checkoutPage(page)).toBeVisible();
}

export async function fillCheckoutForm(
  page: Page,
  data: { name?: string; email?: string; address?: string },
): Promise<void> {
  const region = checkoutPage(page);
  if (data.name !== undefined) await region.getByRole('textbox', { name: 'Name' }).fill(data.name);
  if (data.email !== undefined) await region.getByRole('textbox', { name: 'Email' }).fill(data.email);
  if (data.address !== undefined) await region.getByRole('textbox', { name: 'Address' }).fill(data.address);
}

export async function placeOrder(page: Page): Promise<void> {
  await checkoutPage(page).getByRole('button', { name: 'Place order' }).click();
}
