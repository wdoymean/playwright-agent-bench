import { expect, type Locator, type Page } from '@playwright/test';

/** Product catalogue as described in SPEC.md (featured order). Prices are in cents. */
export interface Product {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: number;
}

export const PRODUCTS: readonly Product[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: 1800 },
  { name: 'Colombia Supremo', category: 'Coffee', price: 1500 },
  { name: 'House Espresso Blend', category: 'Coffee', price: 2500 },
  { name: 'Sencha Green Tea', category: 'Tea', price: 1200 },
  { name: 'Earl Grey', category: 'Tea', price: 950 },
  { name: 'Chamomile', category: 'Tea', price: 800 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: 4500 },
  { name: 'Ceramic Dripper', category: 'Gear', price: 2200 },
];

export const FEATURED_NAMES = PRODUCTS.map((p) => p.name);

/** Product names ordered by price, low to high. */
export const PRICE_ASC_NAMES = [...PRODUCTS]
  .sort((a, b) => a.price - b.price)
  .map((p) => p.name);

export const money = (cents: number) => '$' + (cents / 100).toFixed(2);

/* ------------------------------------------------------------------ */
/* Generic helpers                                                     */
/* ------------------------------------------------------------------ */

export async function openShop(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Bean & Brew', exact: true })).toBeVisible();
  await expect(productsList(page)).toBeVisible();
}

/* ------------------------------------------------------------------ */
/* Catalog locators                                                    */
/* ------------------------------------------------------------------ */

export const productsList = (page: Page) => page.getByRole('list', { name: 'Products', exact: true });
export const productNames = (page: Page) => productsList(page).getByRole('heading', { level: 3 });
export const productCard = (page: Page, name: string) =>
  productsList(page).getByRole('listitem', { name, exact: true });
export const addToCartButton = (page: Page, name: string) =>
  productCard(page, name).getByRole('button', { name: 'Add to cart', exact: true });
export const searchBox = (page: Page) => page.getByRole('searchbox', { name: 'Search', exact: true });
export const categorySelect = (page: Page) => page.getByRole('combobox', { name: 'Category', exact: true });
export const sortSelect = (page: Page) => page.getByRole('combobox', { name: 'Sort by', exact: true });
export const noProductsFound = (page: Page) => page.getByText('No products found', { exact: true });

/* ------------------------------------------------------------------ */
/* Cart locators                                                       */
/* ------------------------------------------------------------------ */

export const cartRegion = (page: Page) => page.getByRole('complementary', { name: 'Cart', exact: true });
export const cartCount = (page: Page) => page.getByTestId('cart-count');
export const cartEmptyMessage = (page: Page) => page.getByText('Your cart is empty', { exact: true });
export const cartItemsList = (page: Page) => page.getByRole('list', { name: 'Cart items', exact: true });
export const cartLines = (page: Page) => cartItemsList(page).getByRole('listitem');
export const cartLine = (page: Page, name: string) =>
  cartItemsList(page).getByRole('listitem', { name, exact: true });
export const lineTotal = (page: Page, name: string) =>
  cartLine(page, name).locator(':scope > span').nth(1);
export const quantityOf = (page: Page, name: string) =>
  cartLine(page, name).getByLabel(`Quantity of ${name}`, { exact: true });
export const decreaseButton = (page: Page, name: string) =>
  cartLine(page, name).getByRole('button', { name: `Decrease quantity of ${name}`, exact: true });
export const increaseButton = (page: Page, name: string) =>
  cartLine(page, name).getByRole('button', { name: `Increase quantity of ${name}`, exact: true });
export const removeButton = (page: Page, name: string) =>
  cartLine(page, name).getByRole('button', { name: `Remove ${name}`, exact: true });

export const checkoutButton = (page: Page) =>
  page.getByRole('button', { name: 'Checkout', exact: true });

/* ------------------------------------------------------------------ */
/* Totals / promo locators                                             */
/* ------------------------------------------------------------------ */

export const promoInput = (page: Page) => page.getByLabel('Promo code', { exact: true });
export const applyButton = (page: Page) => page.getByRole('button', { name: 'Apply', exact: true });
export const promoMessage = (page: Page) => page.getByRole('status');
export const subtotal = (page: Page) => page.getByTestId('subtotal');
export const discount = (page: Page) => page.getByTestId('discount');
export const shipping = (page: Page) => page.getByTestId('shipping');
export const total = (page: Page) => page.getByTestId('total');

/* ------------------------------------------------------------------ */
/* Checkout / confirmation locators                                    */
/* ------------------------------------------------------------------ */

export const checkoutRegion = (page: Page) => page.getByRole('region', { name: 'Checkout', exact: true });
export const confirmationRegion = (page: Page) =>
  page.getByRole('region', { name: 'Order confirmation', exact: true });
export const nameInput = (page: Page) => checkoutRegion(page).getByLabel('Name', { exact: true });
export const emailInput = (page: Page) => checkoutRegion(page).getByLabel('Email', { exact: true });
export const addressInput = (page: Page) => checkoutRegion(page).getByLabel('Address', { exact: true });
export const fieldError = (page: Page, field: 'name' | 'email' | 'address') =>
  page.locator(`#${field}-error`);
export const placeOrderButton = (page: Page) =>
  checkoutRegion(page).getByRole('button', { name: 'Place order', exact: true });
export const backToCartButton = (page: Page) =>
  checkoutRegion(page).getByRole('button', { name: 'Back to cart', exact: true });
export const continueShoppingButton = (page: Page) =>
  confirmationRegion(page).getByRole('button', { name: 'Continue shopping', exact: true });

/* ------------------------------------------------------------------ */
/* Actions                                                             */
/* ------------------------------------------------------------------ */

export async function addProducts(page: Page, name: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) {
    await addToCartButton(page, name).click();
  }
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoInput(page).fill(code);
  await applyButton(page).click();
}

export async function expectCartEmpty(page: Page): Promise<void> {
  await expect(cartCount(page)).toHaveText('Cart (0)');
  await expect(cartEmptyMessage(page)).toBeVisible();
  await expect(cartLines(page)).toHaveCount(0);
  await expect(checkoutButton(page)).toBeDisabled();
}

export async function fillCheckoutForm(
  page: Page,
  data: { name?: string; email?: string; address?: string },
): Promise<void> {
  if (data.name !== undefined) await nameInput(page).fill(data.name);
  if (data.email !== undefined) await emailInput(page).fill(data.email);
  if (data.address !== undefined) await addressInput(page).fill(data.address);
}

/** Expect exactly the given checkout fields to show an error, the others to show none. */
export async function expectFieldErrors(
  page: Page,
  expected: Partial<Record<'name' | 'email' | 'address', string>>,
): Promise<void> {
  for (const field of ['name', 'email', 'address'] as const) {
    await expect(fieldError(page, field)).toHaveText(expected[field] ?? '');
  }
}

export async function expectOrderNotPlaced(page: Page): Promise<void> {
  await expect(checkoutRegion(page)).toBeVisible();
  await expect(confirmationRegion(page)).toBeHidden();
}

export function expectLineTotal(page: Page, name: string): Locator {
  return lineTotal(page, name);
}

export { money as formatMoney };
