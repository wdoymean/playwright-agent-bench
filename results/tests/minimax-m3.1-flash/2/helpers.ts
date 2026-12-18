import { expect, Locator, Page } from '@playwright/test';

export interface Product {
  name: string;
  category: string;
  price: string;
}

/** The catalog as described in SPEC.md, in "Featured" order. */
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

export const PRODUCT_NAMES = CATALOG.map((p) => p.name);

/** Opens the shop with a guaranteed empty cart (the cart is kept in storage). */
export async function openShop(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => {
    try {
      window.localStorage.clear();
    } catch {
      /* ignore */
    }
    try {
      window.sessionStorage.clear();
    } catch {
      /* ignore */
    }
  });
  await page.reload();
  await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Cart' })).toBeVisible();
}

export function productList(page: Page): Locator {
  return page.getByRole('list', { name: 'Products' });
}

export function productCard(page: Page, name: string): Locator {
  return productList(page).getByRole('listitem', { name, exact: true });
}

export function addToCartButton(page: Page, name: string): Locator {
  return productCard(page, name).getByRole('button', { name: 'Add to cart' });
}

export async function addToCart(page: Page, name: string): Promise<void> {
  await addToCartButton(page, name).click();
}

export function catalogNames(page: Page): Promise<string[]> {
  return productList(page).getByRole('heading').allTextContents();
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

export function cartItems(page: Page): Locator {
  return page.getByRole('list', { name: 'Cart items' });
}

export function cartLine(page: Page, name: string): Locator {
  return cartItems(page).getByRole('listitem', { name, exact: true });
}

export function cartQuantity(page: Page, name: string): Locator {
  return cartLine(page, name).getByLabel(`Quantity of ${name}`, { exact: true });
}

export function increaseButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Increase quantity of ${name}` });
}

export function decreaseButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Decrease quantity of ${name}` });
}

export function removeButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Remove ${name}` });
}

export function cartCount(page: Page): Locator {
  return page.getByRole('banner').getByText(/^Cart \(\d+\)$/);
}

export function promoInput(page: Page): Locator {
  return page.getByLabel('Promo code');
}

export function promoMessage(page: Page): Locator {
  return page.locator('#promo-message');
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoInput(page).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

export function subtotal(page: Page): Locator {
  return page.getByTestId('subtotal');
}

export function discount(page: Page): Locator {
  return page.getByTestId('discount');
}

export function shipping(page: Page): Locator {
  return page.getByTestId('shipping');
}

export function total(page: Page): Locator {
  return page.getByTestId('total');
}

export function checkoutButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Checkout' });
}

export function checkoutRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation' });
}

export async function goToCheckout(page: Page): Promise<void> {
  await checkoutButton(page).click();
  await expect(checkoutRegion(page)).toBeVisible();
}

export function nameField(page: Page): Locator {
  return page.getByLabel('Name');
}

export function emailField(page: Page): Locator {
  return page.getByLabel('Email');
}

export function addressField(page: Page): Locator {
  return page.getByLabel('Address');
}

export async function fillCheckout(
  page: Page,
  data: { name: string; email: string; address: string },
): Promise<void> {
  await nameField(page).fill(data.name);
  await emailField(page).fill(data.email);
  await addressField(page).fill(data.address);
}

/** The total of the placed order, as shown on the confirmation page. */
export function confirmedOrderTotal(page: Page): Locator {
  return page.locator('#order-total');
}

/** The order number, as shown on the confirmation page. */
export function confirmedOrderNumber(page: Page): Locator {
  return page.locator('#order-number');
}
