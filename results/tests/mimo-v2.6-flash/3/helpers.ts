import { expect, type Locator, type Page } from '@playwright/test';

export interface ProductInfo {
  name: string;
  category: string;
  price: string;
  stock: number;
}

/** The catalog from SPEC.md, in the default "Featured" order. */
export const PRODUCTS: ProductInfo[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', stock: 4 },
];

export function product(name: string): ProductInfo {
  const found = PRODUCTS.find((p) => p.name === name);
  if (!found) throw new Error(`Unknown product: ${name}`);
  return found;
}

/* ------------------------------- Locators ------------------------------- */

export function catalog(page: Page): Locator {
  return page.getByRole('region', { name: 'Catalog' });
}

export function card(page: Page, productName: string): Locator {
  return catalog(page).getByRole('listitem', { name: productName });
}

export function addToCartButton(page: Page, productName: string): Locator {
  return card(page, productName).getByRole('button', { name: 'Add to cart' });
}

/** Headings of the products currently listed, in display order. */
export function productHeadings(page: Page): Locator {
  return catalog(page).locator('#products > li > h3');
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

export function noResults(page: Page): Locator {
  return catalog(page).getByText('No products found');
}

export function cartPanel(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function cartLine(page: Page, productName: string): Locator {
  return cartPanel(page).getByRole('listitem', { name: productName });
}

/** All cart lines currently in the cart, in display order. */
export function cartLines(page: Page): Locator {
  return cartPanel(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem');
}

export function headerCartCount(page: Page, units: number): Locator {
  return page.getByRole('banner').getByText(`Cart (${units})`, { exact: true });
}

export function emptyCartMessage(page: Page): Locator {
  return cartPanel(page).getByText('Your cart is empty');
}

export function checkoutButton(page: Page): Locator {
  return cartPanel(page).getByRole('button', { name: 'Checkout' });
}

export function promoInput(page: Page): Locator {
  return cartPanel(page).getByRole('textbox', { name: 'Promo code' });
}

export function applyPromoButton(page: Page): Locator {
  return cartPanel(page).getByRole('button', { name: 'Apply' });
}

export function promoMessage(page: Page): Locator {
  return page.getByRole('status');
}

export function subtotal(page: Page): Locator {
  return cartPanel(page).getByTestId('subtotal');
}

export function discount(page: Page): Locator {
  return cartPanel(page).getByTestId('discount');
}

export function shipping(page: Page): Locator {
  return cartPanel(page).getByTestId('shipping');
}

export function total(page: Page): Locator {
  return cartPanel(page).getByTestId('total');
}

export function checkoutSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation' });
}

/* ------------------------------- Actions ------------------------------- */

export async function openShop(page: Page): Promise<void> {
  await page.goto('/');
}

/** Click "Add to cart" on a product card `units` times. */
export async function addUnits(page: Page, productName: string, units: number): Promise<void> {
  for (let i = 0; i < units; i++) {
    await addToCartButton(page, productName).click();
  }
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoInput(page).fill(code);
  await applyPromoButton(page).click();
}

export async function setCategory(page: Page, label: 'All' | 'Coffee' | 'Tea' | 'Gear'): Promise<void> {
  await categorySelect(page).selectOption({ label });
}

export async function setSort(
  page: Page,
  label: 'Featured' | 'Price: low to high' | 'Price: high to low',
): Promise<void> {
  await sortSelect(page).selectOption({ label });
}

export async function fillCheckoutForm(
  page: Page,
  data: { name?: string; email?: string; address?: string },
): Promise<void> {
  const section = checkoutSection(page);
  if (data.name !== undefined) await section.getByRole('textbox', { name: 'Name' }).fill(data.name);
  if (data.email !== undefined) await section.getByRole('textbox', { name: 'Email' }).fill(data.email);
  if (data.address !== undefined) await section.getByRole('textbox', { name: 'Address' }).fill(data.address);
}

/* ------------------------------- Utilities ------------------------------ */

/** Element text with all whitespace runs collapsed, e.g. "Earl Grey Tea $9.50". */
export async function textOf(locator: Locator): Promise<string> {
  return (await locator.innerText()).replace(/\s+/g, ' ').trim();
}
