import { Page, expect } from '@playwright/test';

export interface Product {
  name: string;
  category: string;
  price: string;
}

export const CATALOG: Product[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00' },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00' },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00' },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00' },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50' },
  { name: 'Chamomile', category: 'Tea', price: '$8.00' },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00' },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00' },
];

/** Stock levels of the products (not shown in the shop, but needed for stock rules). */
export const STOCK: Record<string, number> = {
  'Ethiopia Yirgacheffe': 5,
  'Colombia Supremo': 10,
  'House Espresso Blend': 3,
  'Sencha Green Tea': 8,
  'Earl Grey': 0,
  Chamomile: 6,
  'Pour-Over Kettle': 2,
  'Ceramic Dripper': 4,
};

export const FEATURED_ORDER = CATALOG.map((p) => p.name);

export const PRICE_ASC_ORDER = [
  'Chamomile',
  'Earl Grey',
  'Sencha Green Tea',
  'Colombia Supremo',
  'Ethiopia Yirgacheffe',
  'Ceramic Dripper',
  'House Espresso Blend',
  'Pour-Over Kettle',
];

export const PRICE_DESC_ORDER = [...PRICE_ASC_ORDER].reverse();

/** Opens the shop with a clean (empty) cart and no applied promo code. */
export async function openShop(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bean & Brew' })).toBeVisible();
}

export function productList(page: Page) {
  return page.getByRole('list', { name: 'Products' });
}

export function productCard(page: Page, name: string) {
  return productList(page).getByRole('listitem', { name, exact: true });
}

export function addToCartButton(page: Page, name: string) {
  return productCard(page, name).getByRole('button', { name: 'Add to cart' });
}

export async function addToCart(page: Page, name: string): Promise<void> {
  await addToCartButton(page, name).click();
}

export function cartList(page: Page) {
  return page.getByRole('list', { name: 'Cart items' });
}

export function cartLine(page: Page, name: string) {
  return cartList(page).getByRole('listitem', { name, exact: true });
}

export function lineQuantity(page: Page, name: string) {
  return cartLine(page, name).locator(`[aria-label="Quantity of ${name}"]`);
}

export function lineTotal(page: Page, name: string) {
  return cartLine(page, name).getByText(/^\$[\d,]+\.\d{2}$/);
}

export function increaseButton(page: Page, name: string) {
  return cartLine(page, name).getByRole('button', { name: `Increase quantity of ${name}` });
}

export function decreaseButton(page: Page, name: string) {
  return cartLine(page, name).getByRole('button', { name: `Decrease quantity of ${name}` });
}

export function removeButton(page: Page, name: string) {
  return cartLine(page, name).getByRole('button', { name: `Remove ${name}` });
}

export function cartBadge(page: Page) {
  return page.getByTestId('cart-count');
}

export function subtotal(page: Page) {
  return page.getByTestId('subtotal');
}

export function discount(page: Page) {
  return page.getByTestId('discount');
}

export function shipping(page: Page) {
  return page.getByTestId('shipping');
}

export function total(page: Page) {
  return page.getByTestId('total');
}

export function promoMessage(page: Page) {
  return page.getByRole('status');
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await page.getByLabel('Promo code').fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

/** Names of the products currently shown in the catalog, in display order. */
export async function visibleProductNames(page: Page): Promise<string[]> {
  return productList(page)
    .getByRole('listitem')
    .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''));
}

/** Names of the products currently in the cart, in display order. */
export async function cartProductNames(page: Page): Promise<string[]> {
  return cartList(page)
    .getByRole('listitem')
    .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''));
}
