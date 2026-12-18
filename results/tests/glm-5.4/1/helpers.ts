import { expect, Page } from '@playwright/test';

export interface Product {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: string;
  stock: number;
}

/** The catalog in its default ("Featured") order, as described in SPEC.md. */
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

export const productNames = (p: Product[]) => p.map((x) => x.name);

// --- Catalog -----------------------------------------------------------------

export const searchBox = (page: Page) => page.getByRole('searchbox', { name: 'Search' });
export const categorySelect = (page: Page) => page.getByRole('combobox', { name: 'Category' });
export const sortSelect = (page: Page) => page.getByRole('combobox', { name: 'Sort by' });

export const productList = (page: Page) => page.getByRole('list', { name: 'Products' });
/** The product names currently listed, in display order. */
export const productHeadings = (page: Page) => productList(page).getByRole('heading', { level: 3 });
export const productCard = (page: Page, name: string) =>
  productList(page).getByRole('listitem', { name, exact: true });
export const addToCartButton = (page: Page, name: string) =>
  productCard(page, name).getByRole('button', { name: 'Add to cart' });

export async function addToCart(page: Page, name: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) {
    await addToCartButton(page, name).click();
  }
}

// --- Cart --------------------------------------------------------------------

export const cartBadge = (page: Page) =>
  page.getByRole('banner').getByText(/^Cart \(\d+\)$/);

export const cartLines = (page: Page) => page.getByRole('list', { name: 'Cart items' });
export const cartLine = (page: Page, name: string) =>
  cartLines(page).getByRole('listitem', { name, exact: true });
export const lineQuantity = (page: Page, name: string) =>
  cartLines(page).locator(`[aria-label="Quantity of ${name}"]`);
export const decreaseButton = (page: Page, name: string) =>
  cartLine(page, name).getByRole('button', { name: `Decrease quantity of ${name}` });
export const increaseButton = (page: Page, name: string) =>
  cartLine(page, name).getByRole('button', { name: `Increase quantity of ${name}` });
export const removeButton = (page: Page, name: string) =>
  cartLine(page, name).getByRole('button', { name: `Remove ${name}` });

export const emptyCartMessage = (page: Page) => page.getByText('Your cart is empty');
export const checkoutButton = (page: Page) => page.getByRole('button', { name: 'Checkout' });

export const promoInput = (page: Page) => page.getByRole('textbox', { name: 'Promo code' });
export const applyPromoButton = (page: Page) => page.getByRole('button', { name: 'Apply' });
export const promoMessage = (page: Page) => page.getByRole('status');

export const subtotal = (page: Page) => page.getByTestId('subtotal');
export const discount = (page: Page) => page.getByTestId('discount');
export const discountRow = (page: Page) => page.getByText('Discount', { exact: true });
export const shipping = (page: Page) => page.getByTestId('shipping');
export const total = (page: Page) => page.getByTestId('total');

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoInput(page).fill(code);
  await applyPromoButton(page).click();
}

/** Checks the whole totals block at once. `discount` is null when no discount must be shown. */
export async function expectTotals(
  page: Page,
  expected: { subtotal: string; discount?: string | null; shipping: string; total: string },
): Promise<void> {
  await expect(subtotal(page)).toHaveText(expected.subtotal);
  if (expected.discount) {
    await expect(discountRow(page)).toBeVisible();
    await expect(discount(page)).toHaveText(expected.discount);
  } else {
    await expect(discountRow(page)).toBeHidden();
    await expect(discount(page)).toBeHidden();
  }
  await expect(shipping(page)).toHaveText(expected.shipping);
  await expect(total(page)).toHaveText(expected.total);
}

// --- Checkout ----------------------------------------------------------------

export const checkoutRegion = (page: Page) => page.getByRole('region', { name: 'Checkout' });
export const checkoutTotal = (page: Page) => page.getByTestId('checkout-total');
export const nameField = (page: Page) => page.getByRole('textbox', { name: 'Name', exact: true });
export const emailField = (page: Page) => page.getByRole('textbox', { name: 'Email', exact: true });
export const addressField = (page: Page) => page.getByRole('textbox', { name: 'Address', exact: true });
export const placeOrderButton = (page: Page) => page.getByRole('button', { name: 'Place order' });
export const backToCartButton = (page: Page) => page.getByRole('button', { name: 'Back to cart' });
export const continueShoppingButton = (page: Page) =>
  page.getByRole('button', { name: 'Continue shopping' });

export const confirmationRegion = (page: Page) =>
  page.getByRole('region', { name: 'Order confirmation' });

export async function openCheckout(
  page: Page,
  items: Array<[string, number]>,
  promoCode?: string,
): Promise<void> {
  await page.goto('/');
  for (const [name, times] of items) {
    await addToCart(page, name, times);
  }
  if (promoCode) {
    await applyPromo(page, promoCode);
  }
  await checkoutButton(page).click();
  await expect(checkoutRegion(page)).toBeVisible();
}
