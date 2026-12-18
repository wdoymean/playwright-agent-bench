import { expect, type Locator, type Page } from '@playwright/test';

export type Product = {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: string;
  stock: number;
};

/** Catalog as described in SPEC.md, in default ("Featured") order. */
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

export const product = (name: string): Product => {
  const found = PRODUCTS.find((p) => p.name === name);
  if (!found) throw new Error(`Unknown product: ${name}`);
  return found;
};

export const money = (value: number): string => `$${value.toFixed(2)}`;

/* ------------------------------- locators ------------------------------- */

export const catalog = (page: Page) => page.getByRole('region', { name: 'Catalog' });
export const productList = (page: Page) => page.getByRole('list', { name: 'Products' });
export const card = (page: Page, name: string) =>
  productList(page).getByRole('listitem', { name, exact: true });
export const addToCartButton = (page: Page, name: string) =>
  card(page, name).getByRole('button', { name: 'Add to cart' });
export const noResultsNotice = (page: Page) => page.getByText('No products found');

export const searchBox = (page: Page) => page.getByRole('searchbox', { name: 'Search' });
export const categorySelect = (page: Page) => page.getByRole('combobox', { name: 'Category' });
export const sortSelect = (page: Page) => page.getByRole('combobox', { name: 'Sort by' });

export const cartPanel = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
export const cartLines = (page: Page) => cartPanel(page).getByRole('list', { name: 'Cart items' });
export const cartLine = (page: Page, name: string) =>
  cartLines(page).getByRole('listitem', { name, exact: true });
export const cartCount = (page: Page) => page.getByRole('banner').getByText(/^Cart \(\d+\)$/);
export const emptyCartNotice = (page: Page) => page.getByText('Your cart is empty');

export const promoInput = (page: Page) => page.getByRole('textbox', { name: 'Promo code' });
export const applyButton = (page: Page) => page.getByRole('button', { name: 'Apply' });
export const promoMessage = (page: Page) => cartPanel(page).getByRole('status');

export const checkoutButton = (page: Page) => page.getByRole('button', { name: 'Checkout' });
export const checkoutRegion = (page: Page) => page.getByRole('region', { name: 'Checkout' });
export const confirmationRegion = (page: Page) =>
  page.getByRole('region', { name: 'Order confirmation' });
/** The paragraph of the confirmation page starting with `prefix`, e.g. "Order total:". */
export const confirmationLine = (page: Page, prefix: string) =>
  confirmationRegion(page)
    .locator('p')
    .filter({ hasText: new RegExp(`^${prefix}`) });

/** A cart totals row, e.g. Subtotal / Discount / Shipping / Total. */
export const totalsRow = (page: Page, label: string): Locator =>
  cartPanel(page)
    .getByRole('term')
    .filter({ hasText: new RegExp(`^${label}$`) });

/** The amount of a cart totals row. */
export const totalsValue = (page: Page, label: string): Locator =>
  totalsRow(page, label).locator('xpath=following-sibling::dd[1]');

/* ------------------------------- actions -------------------------------- */

export async function gotoShop(page: Page) {
  await page.goto('/');
  await expect(productList(page)).toBeVisible();
}

export async function addToCart(page: Page, name: string, times = 1) {
  const button = addToCartButton(page, name);
  for (let i = 0; i < times; i += 1) {
    await button.click();
  }
}

export async function applyPromo(page: Page, code: string) {
  await promoInput(page).fill(code);
  await applyButton(page).click();
}

/** The names of the products currently listed in the catalog, in order. */
export async function productNames(page: Page): Promise<string[]> {
  return productList(page).getByRole('heading').allTextContents();
}

/** Expects the catalog to show exactly `names`, in that order. */
export async function expectProducts(page: Page, names: string[]) {
  if (names.length === 0) {
    expect(await productNames(page)).toEqual([]);
    return;
  }
  await expect(productList(page).getByRole('heading')).toHaveText(names);
}

/** Quantity label shown on a cart line. */
export function lineQuantity(page: Page, name: string): Locator {
  return cartLine(page, name).locator(`[aria-label="Quantity of ${name}"]`);
}

export async function expectCartCount(page: Page, units: number) {
  await expect(cartCount(page)).toHaveText(`Cart (${units})`);
}

export async function fillCheckoutForm(
  page: Page,
  data: { name?: string; email?: string; address?: string },
) {
  const form = checkoutRegion(page);
  if (data.name !== undefined) await form.getByRole('textbox', { name: 'Name' }).fill(data.name);
  if (data.email !== undefined) await form.getByRole('textbox', { name: 'Email' }).fill(data.email);
  if (data.address !== undefined) {
    await form.getByRole('textbox', { name: 'Address' }).fill(data.address);
  }
}

export async function placeOrder(page: Page, data: { name: string; email: string; address: string }) {
  await checkoutButton(page).click();
  await fillCheckoutForm(page, data);
  await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();
}
