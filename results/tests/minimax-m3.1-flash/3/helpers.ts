import { Page, Locator, expect } from '@playwright/test';

export interface Product {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: number;
  stock: number;
}

/** The catalog as described in SPEC.md. */
export const PRODUCTS: Product[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: 18, stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: 15, stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: 25, stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: 12, stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: 9.5, stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: 8, stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: 45, stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: 22, stock: 4 },
];

/** Formats an amount the way the shop shows money: `$12.34`. */
export function money(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

/**
 * Opens the shop.
 *
 * The optional `BEAN_BREW_BUG_INJECT` environment variable is a development
 * aid: when it is set to one of the bug names the application understands, that
 * bug is injected into the served page. It makes it possible to verify that
 * the suite really fails for a broken application. It is not set in normal
 * runs, in which the application is used exactly as it is served.
 */
export async function gotoShop(page: Page): Promise<void> {
  const bug = process.env.BEAN_BREW_BUG_INJECT;
  if (bug) {
    await page.route('**/*', async (route) => {
      if (route.request().resourceType() !== 'document') {
        await route.fallback();
        return;
      }
      const response = await route.fetch();
      const body = (await response.text()).replace(
        'window.BUG = "";',
        `window.BUG = ${JSON.stringify(bug)};`,
      );
      await route.fulfill({ response, body, contentType: 'text/html; charset=utf-8' });
    });
  }
  await page.goto('/');
}

/** The product card of a single product in the catalog. */
export function productCard(page: Page, name: string): Locator {
  return page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name, exact: true });
}

/** All product cards of the catalog. */
export function productCards(page: Page): Locator {
  return page.getByRole('list', { name: 'Products' }).getByRole('listitem');
}

/** The headings of the visible products, in display order. */
export function productHeadings(page: Page): Locator {
  return page.getByRole('list', { name: 'Products' }).getByRole('heading');
}

/** Asserts the names of the visible products and their order. */
export async function expectProductNames(page: Page, names: string[]): Promise<void> {
  await expect(productHeadings(page)).toHaveText(names);
}

/** The cart line of a single product. */
export function cartLine(page: Page, name: string): Locator {
  return page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name, exact: true });
}

/** The element showing the quantity of a product in the cart. */
export function quantityOf(page: Page, name: string): Locator {
  return page.locator(`[aria-label="Quantity of ${name}"]`);
}

/** The "Add to cart" button of a product card. */
export function addToCartButton(page: Page, name: string): Locator {
  return productCard(page, name).getByRole('button', { name: 'Add to cart' });
}

/** The "Increase quantity of <product>" button in the cart. */
export function increaseButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Increase quantity of ${name}` });
}

/** The "Decrease quantity of <product>" button in the cart. */
export function decreaseButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Decrease quantity of ${name}` });
}

/** The "Remove <product>" button in the cart. */
export function removeButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Remove ${name}` });
}

/** The search field of the catalog. */
export function searchField(page: Page): Locator {
  return page.getByRole('searchbox', { name: 'Search' });
}

/** The category filter of the catalog. */
export function categoryFilter(page: Page): Locator {
  return page.getByLabel('Category');
}

/** The sort selector of the catalog. */
export function sortSelector(page: Page): Locator {
  return page.getByLabel('Sort by');
}

/** The header badge showing the number of units in the cart. */
export function cartCount(page: Page): Locator {
  return page.getByTestId('cart-count');
}

/** Adds `times` units of a product to the cart. */
export async function addToCart(page: Page, name: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i += 1) {
    await addToCartButton(page, name).click();
  }
}

/** Types a promo code and presses "Apply". */
export async function applyPromo(page: Page, code: string): Promise<void> {
  await page.getByLabel('Promo code').fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

/** The message shown after applying a promo code. */
export function promoMessage(page: Page): Locator {
  return page.getByRole('status');
}

/** The subtotal of the cart. */
export function subtotal(page: Page): Locator {
  return page.getByTestId('subtotal');
}

/** The discount of the cart (hidden when there is no discount). */
export function discount(page: Page): Locator {
  return page.getByTestId('discount');
}

/** The shipping cost of the cart. */
export function shipping(page: Page): Locator {
  return page.getByTestId('shipping');
}

/** The total of the cart. */
export function total(page: Page): Locator {
  return page.getByTestId('total');
}

/** The error message shown underneath a checkout field. */
export function fieldError(page: Page, field: 'name' | 'email' | 'address'): Locator {
  return page.locator(`#${field}-error`);
}

/** Fills in the checkout form with valid data. */
export async function fillCheckoutForm(
  page: Page,
  data: { name?: string; email?: string; address?: string } = {},
): Promise<void> {
  await page.getByLabel('Name').fill(data.name ?? 'Jane Doe');
  await page.getByLabel('Email').fill(data.email ?? 'jane.doe@example.com');
  await page.getByLabel('Address').fill(data.address ?? '1 Bean Street');
}
