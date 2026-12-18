import { expect, Locator, Page } from '@playwright/test';

export type Category = 'Coffee' | 'Tea' | 'Gear';

export interface Product {
  name: string;
  category: Category;
  /** unit price in cents */
  cents: number;
  stock: number;
}

/** The catalog exactly as described in SPEC.md. */
export const PRODUCTS: Product[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', cents: 1800, stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', cents: 1500, stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', cents: 2500, stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', cents: 1200, stock: 8 },
  { name: 'Earl Grey', category: 'Tea', cents: 950, stock: 0 },
  { name: 'Chamomile', category: 'Tea', cents: 800, stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', cents: 4500, stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', cents: 2200, stock: 4 },
];

/** Default ("Featured") ordering of the catalog. */
export const FEATURED_ORDER: string[] = PRODUCTS.map((p) => p.name);

export function product(name: string): Product {
  const found = PRODUCTS.find((p) => p.name === name);
  if (!found) throw new Error(`Unknown product: ${name}`);
  return found;
}

/** Unit price of a product as displayed. */
export function priceOf(name: string): string {
  return money(product(name).cents);
}

/** Formats an amount in cents the way the app does: `$12.34`. */
export function money(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function namesIn(category: Category): string[] {
  return PRODUCTS.filter((p) => p.category === category).map((p) => p.name);
}

export function sortedByPrice(direction: 'asc' | 'desc'): string[] {
  const sorted = [...PRODUCTS].sort((a, b) => (direction === 'asc' ? a.cents - b.cents : b.cents - a.cents));
  return sorted.map((p) => p.name);
}

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export function productList(page: Page): Locator {
  return page.getByRole('list', { name: 'Products' });
}

/** Product names currently listed in the catalog, in display order. */
export function productNames(page: Page): Locator {
  return productList(page).getByRole('heading', { level: 3 });
}

/** The card of a single product in the catalog. */
export function productCard(page: Page, name: string): Locator {
  return productList(page).getByRole('listitem', { name, exact: true });
}

export function addToCartButton(page: Page, name: string): Locator {
  return productCard(page, name).getByRole('button', { name: 'Add to cart' });
}

export async function addToCart(page: Page, name: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await addToCartButton(page, name).click();
  }
}

export function searchField(page: Page): Locator {
  return page.getByRole('searchbox', { name: 'Search' });
}

export function categorySelect(page: Page): Locator {
  return page.getByRole('combobox', { name: 'Category' });
}

export function sortSelect(page: Page): Locator {
  return page.getByRole('combobox', { name: 'Sort by' });
}

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

export function cartPanel(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function cartLines(page: Page): Locator {
  return cartPanel(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem');
}

export function cartLine(page: Page, name: string): Locator {
  return cartPanel(page).getByRole('listitem', { name, exact: true });
}

/** The quantity shown on a cart line. */
export function lineQuantity(page: Page, name: string): Locator {
  return cartLine(page, name).getByLabel(`Quantity of ${name}`, { exact: true });
}

export function increaseButton(page: Page, name: string): Locator {
  return cartPanel(page).getByRole('button', { name: `Increase quantity of ${name}` });
}

export function decreaseButton(page: Page, name: string): Locator {
  return cartPanel(page).getByRole('button', { name: `Decrease quantity of ${name}` });
}

export function removeButton(page: Page, name: string): Locator {
  return cartPanel(page).getByRole('button', { name: `Remove ${name}` });
}

export function checkoutButton(page: Page): Locator {
  return cartPanel(page).getByRole('button', { name: 'Checkout' });
}

export function promoField(page: Page): Locator {
  return cartPanel(page).getByRole('textbox', { name: 'Promo code' });
}

export function promoMessage(page: Page): Locator {
  return cartPanel(page).getByRole('status');
}

export function applyPromoButton(page: Page): Locator {
  return cartPanel(page).getByRole('button', { name: 'Apply' });
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoField(page).fill(code);
  await applyPromoButton(page).click();
}

/** Asserts the `Cart (N)` indicator in the header shows N units. */
export async function expectCartCount(page: Page, units: number): Promise<void> {
  await expect(page.getByRole('banner')).toContainText(`Cart (${units})`);
}

export type AmountLabel = 'Subtotal' | 'Discount' | 'Shipping' | 'Total';

/** The money value of a totals row in the cart. */
export function amount(page: Page, label: AmountLabel): Locator {
  return cartPanel(page).locator(`dt:text-is("${label}") + dd`);
}

export interface ExpectedTotals {
  subtotal?: string;
  /** `null` means "no discount row is shown". */
  discount?: string | null;
  shipping?: string;
  total?: string;
}

export async function expectTotals(page: Page, expected: ExpectedTotals): Promise<void> {
  if (expected.subtotal !== undefined) {
    await expect(amount(page, 'Subtotal')).toHaveText(expected.subtotal);
  }
  if (expected.discount === null) {
    await expect(amount(page, 'Discount')).toBeHidden();
  } else if (expected.discount !== undefined) {
    await expect(amount(page, 'Discount')).toHaveText(expected.discount);
  }
  if (expected.shipping !== undefined) {
    await expect(amount(page, 'Shipping')).toHaveText(expected.shipping);
  }
  if (expected.total !== undefined) {
    await expect(amount(page, 'Total')).toHaveText(expected.total);
  }
}

/* ------------------------------------------------------------------ */
/* Checkout / confirmation                                             */
/* ------------------------------------------------------------------ */

export function checkoutPage(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationPage(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation' });
}

export function nameField(page: Page): Locator {
  return checkoutPage(page).getByRole('textbox', { name: 'Name' });
}

export function emailField(page: Page): Locator {
  return checkoutPage(page).getByRole('textbox', { name: 'Email' });
}

export function addressField(page: Page): Locator {
  return checkoutPage(page).getByRole('textbox', { name: 'Address' });
}

export function placeOrderButton(page: Page): Locator {
  return checkoutPage(page).getByRole('button', { name: 'Place order' });
}

export async function fillCheckoutForm(
  page: Page,
  data: { name?: string; email?: string; address?: string },
): Promise<void> {
  if (data.name !== undefined) await nameField(page).fill(data.name);
  if (data.email !== undefined) await emailField(page).fill(data.email);
  if (data.address !== undefined) await addressField(page).fill(data.address);
}

export async function expectValidationError(page: Page, message: string, visible = true): Promise<void> {
  const error = checkoutPage(page).getByText(message, { exact: true });
  if (visible) {
    await expect(error).toBeVisible();
  } else {
    await expect(error).toBeHidden();
  }
}
