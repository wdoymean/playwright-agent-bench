import { expect, type Locator, type Page } from '@playwright/test';

export interface Product {
  name: string;
  category: string;
  price: string;
  stock: number;
}

/** Catalog in the default "Featured" order as described in SPEC.md. */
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

export async function openShop(page: Page): Promise<void> {
  await page.goto('/');
}

export function header(page: Page): Locator {
  return page.getByRole('banner');
}

export function catalog(page: Page): Locator {
  return page.getByRole('region', { name: 'Catalog' });
}

export function cart(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function checkoutView(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationView(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation' });
}

export function searchBox(page: Page): Locator {
  return page.getByRole('searchbox', { name: 'Search' });
}

export function categorySelect(page: Page): Locator {
  return page.getByRole('combobox', { name: 'Category' });
}

export function sortSelect(page: Page): Locator {
  return page.getByRole('combobox', { name: 'Sort by' });
}

export function productCard(page: Page, name: string): Locator {
  return catalog(page).getByRole('listitem', { name, exact: true });
}

export function addToCartButton(page: Page, name: string): Locator {
  return productCard(page, name).getByRole('button', { name: 'Add to cart', exact: true });
}

export function cartLine(page: Page, name: string): Locator {
  return cart(page).getByRole('listitem', { name, exact: true });
}

export function quantity(page: Page, name: string): Locator {
  return page.locator(`[aria-label="Quantity of ${name}"]`);
}

export function increaseButton(page: Page, name: string): Locator {
  return cart(page).getByRole('button', { name: `Increase quantity of ${name}`, exact: true });
}

export function decreaseButton(page: Page, name: string): Locator {
  return cart(page).getByRole('button', { name: `Decrease quantity of ${name}`, exact: true });
}

export function removeButton(page: Page, name: string): Locator {
  return cart(page).getByRole('button', { name: `Remove ${name}`, exact: true });
}

export function promoInput(page: Page): Locator {
  return cart(page).getByRole('textbox', { name: 'Promo code' });
}

export function promoStatus(page: Page): Locator {
  return cart(page).getByRole('status');
}

export function discountRow(page: Page): Locator {
  return cart(page).getByTestId('discount');
}

export function checkoutButton(page: Page): Locator {
  return cart(page).getByRole('button', { name: 'Checkout', exact: true });
}

/** Asserts the header shows "Cart (<units>)". */
export function expectCartCount(page: Page, units: number): Promise<void> {
  return expect(header(page)).toContainText(`Cart (${units})`);
}

/** Clicks the product's "Add to cart" button <times> times. */
export async function addUnits(page: Page, name: string, times = 1): Promise<void> {
  const button = addToCartButton(page, name);
  for (let i = 0; i < times; i += 1) {
    await button.click();
  }
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoInput(page).fill(code);
  await cart(page).getByRole('button', { name: 'Apply', exact: true }).click();
}

/** Product names of the currently visible catalog cards, in display order. */
export async function visibleProductNames(page: Page): Promise<string[]> {
  return catalog(page).getByRole('listitem').locator('h3').allInnerTexts();
}

/** The text lines shown on a product card (name, category, price, ...). */
export async function cardText(page: Page, name: string): Promise<string[]> {
  const text = await productCard(page, name).innerText();
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * The totals block of the cart as a flat list of lines, e.g.
 * ['Subtotal', '$54.00', 'Discount', '-$5.40', 'Shipping', '$5.00', 'Total', '$53.60'].
 * Hidden rows (e.g. the Discount row when there is no discount) are excluded.
 */
export async function totals(page: Page): Promise<string[]> {
  const text = await cart(page).locator('dl').innerText();
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}
