import { expect, type Locator, type Page } from '@playwright/test';

export type Product = {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: number;
  stock: number;
};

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

export const money = (amount: number) => `$${amount.toFixed(2)}`;

export const productList = (page: Page) =>
  page.getByRole('list', { name: 'Products', exact: true });

export const productCard = (page: Page, name: string) =>
  productList(page).getByRole('listitem', { name, exact: true });

export const cart = (page: Page) =>
  page.getByRole('complementary', { name: 'Cart', exact: true });

export const cartLine = (page: Page, name: string): Locator =>
  cart(page)
    .getByRole('list', { name: 'Cart items', exact: true })
    .getByRole('listitem', { name, exact: true });

export async function addToCart(page: Page, name: string, quantity = 1) {
  const addButton = productCard(page, name).getByRole('button', {
    name: 'Add to cart',
    exact: true,
  });

  for (let index = 0; index < quantity; index += 1) {
    await addButton.click();
  }
}

export async function applyPromo(page: Page, code: string) {
  await cart(page).getByRole('textbox', { name: 'Promo code', exact: true }).fill(code);
  await cart(page).getByRole('button', { name: 'Apply', exact: true }).click();
}

export async function expectProductOrder(page: Page, names: string[]) {
  await expect(productList(page).getByRole('listitem')).toHaveCount(names.length);
  await expect(productList(page).getByRole('heading', { level: 3 })).toHaveText(names);
}

export async function expectCartCount(page: Page, count: number) {
  await expect(
    page.getByRole('banner').getByText(`Cart (${count})`, { exact: true }),
  ).toBeVisible();
}

export async function expectLineQuantity(page: Page, name: string, quantity: number) {
  await expect(cartLine(page, name).getByText(String(quantity), { exact: true })).toBeVisible();
}

export function totalValue(page: Page, label: 'Subtotal' | 'Discount' | 'Shipping' | 'Total') {
  return cart(page).getByTestId(label.toLowerCase());
}

export async function expectTotals(
  page: Page,
  expected: {
    subtotal: string;
    discount?: string;
    shipping: string;
    total: string;
  },
) {
  await expect(totalValue(page, 'Subtotal')).toHaveText(expected.subtotal);

  if (expected.discount === undefined) {
    await expect(totalValue(page, 'Discount')).toBeHidden();
  } else {
    await expect(totalValue(page, 'Discount')).toBeVisible();
    await expect(totalValue(page, 'Discount')).toHaveText(expected.discount);
  }

  await expect(totalValue(page, 'Shipping')).toHaveText(expected.shipping);
  await expect(totalValue(page, 'Total')).toHaveText(expected.total);
}
