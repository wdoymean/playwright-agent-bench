import { expect, type Locator, type Page } from '@playwright/test';

/** Product data taken from SPEC.md (stock counts are not displayed by the app). */
export interface ProductInfo {
  category: string;
  price: string;
  stock: number;
}

export const PRODUCTS: Record<string, ProductInfo> = {
  'Ethiopia Yirgacheffe': { category: 'Coffee', price: '$18.00', stock: 5 },
  'Colombia Supremo': { category: 'Coffee', price: '$15.00', stock: 10 },
  'House Espresso Blend': { category: 'Coffee', price: '$25.00', stock: 3 },
  'Sencha Green Tea': { category: 'Tea', price: '$12.00', stock: 8 },
  'Earl Grey': { category: 'Tea', price: '$9.50', stock: 0 },
  'Chamomile': { category: 'Tea', price: '$8.00', stock: 6 },
  'Pour-Over Kettle': { category: 'Gear', price: '$45.00', stock: 2 },
  'Ceramic Dripper': { category: 'Gear', price: '$22.00', stock: 4 },
};

/** Default "Featured" order from SPEC.md. */
export const FEATURED_ORDER = Object.keys(PRODUCTS);

/** Products ordered by price, lowest first (derived from the SPEC table by hand). */
export const PRICE_LOW_TO_HIGH = [
  'Chamomile', // $8.00
  'Earl Grey', // $9.50
  'Sencha Green Tea', // $12.00
  'Colombia Supremo', // $15.00
  'Ethiopia Yirgacheffe', // $18.00
  'Ceramic Dripper', // $22.00
  'House Espresso Blend', // $25.00
  'Pour-Over Kettle', // $45.00
];

// ----- Catalog locators -------------------------------------------------------

export const productsList = (page: Page): Locator => page.getByRole('list', { name: 'Products' });
export const productHeadings = (page: Page): Locator => productsList(page).getByRole('heading');
export const productCard = (page: Page, name: string): Locator =>
  productsList(page).getByRole('listitem', { name, exact: true });
export const searchBox = (page: Page): Locator => page.getByRole('searchbox', { name: 'Search' });
export const categorySelect = (page: Page): Locator => page.getByRole('combobox', { name: 'Category' });
export const sortSelect = (page: Page): Locator => page.getByRole('combobox', { name: 'Sort by' });
export const noProductsFound = (page: Page): Locator => page.getByText('No products found');

/** Clicks "Add to cart" on a product card `times` times. */
export async function addToCart(page: Page, name: string, times = 1): Promise<void> {
  const button = productCard(page, name).getByRole('button', { name: 'Add to cart' });
  for (let i = 0; i < times; i++) {
    await button.click();
  }
}

// ----- Cart locators ---------------------------------------------------------

export const cartCount = (page: Page): Locator => page.getByTestId('cart-count');
export const cartLines = (page: Page): Locator => page.getByRole('list', { name: 'Cart items' });
export const cartLine = (page: Page, name: string): Locator =>
  cartLines(page).getByRole('listitem', { name, exact: true });
export const cartEmptyMessage = (page: Page): Locator => page.getByText('Your cart is empty');
export const checkoutButton = (page: Page): Locator => page.getByRole('button', { name: 'Checkout' });
export const promoInput = (page: Page): Locator => page.getByRole('textbox', { name: 'Promo code' });
export const promoMessage = (page: Page): Locator => page.getByRole('status');

/** The quantity shown on a cart line ("Quantity of <product>"). */
export const quantityOf = (page: Page, name: string): Locator =>
  cartLine(page, name).getByLabel(`Quantity of ${name}`, { exact: true });
export const decreaseButton = (page: Page, name: string): Locator =>
  cartLine(page, name).getByRole('button', { name: `Decrease quantity of ${name}`, exact: true });
export const increaseButton = (page: Page, name: string): Locator =>
  cartLine(page, name).getByRole('button', { name: `Increase quantity of ${name}`, exact: true });
export const removeButton = (page: Page, name: string): Locator =>
  cartLine(page, name).getByRole('button', { name: `Remove ${name}`, exact: true });
/** The line total (price x quantity) shown on a cart line. */
export const lineTotal = (page: Page, name: string): Locator =>
  cartLine(page, name).getByText(/^\$\d+\.\d{2}$/);

export interface ExpectedTotals {
  subtotal: string;
  /** Negative amount such as "-$5.40", or null when no discount row must be shown. */
  discount?: string | null;
  shipping: string;
  total: string;
}

export async function expectTotals(page: Page, expected: ExpectedTotals): Promise<void> {
  await expect(page.getByTestId('subtotal')).toHaveText(expected.subtotal);
  if (expected.discount) {
    await expect(page.getByTestId('discount')).toBeVisible();
    await expect(page.getByTestId('discount')).toHaveText(expected.discount);
  } else {
    await expect(page.getByTestId('discount')).toBeHidden();
  }
  await expect(page.getByTestId('shipping')).toHaveText(expected.shipping);
  await expect(page.getByTestId('total')).toHaveText(expected.total);
}

export async function applyPromo(page: Page, code: string): Promise<void> {
  await promoInput(page).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

// ----- Checkout locators -----------------------------------------------------

export const checkoutRegion = (page: Page): Locator => page.getByRole('region', { name: 'Checkout' });
export const confirmationRegion = (page: Page): Locator => page.getByRole('region', { name: 'Order confirmation' });
export const placeOrderButton = (page: Page): Locator => page.getByRole('button', { name: 'Place order' });
export const nameField = (page: Page): Locator => page.getByRole('textbox', { name: 'Name', exact: true });
export const emailField = (page: Page): Locator => page.getByRole('textbox', { name: 'Email', exact: true });
export const addressField = (page: Page): Locator => page.getByRole('textbox', { name: 'Address', exact: true });
export const nameError = (page: Page): Locator => page.locator('#name-error');
export const emailError = (page: Page): Locator => page.locator('#email-error');
export const addressError = (page: Page): Locator => page.locator('#address-error');
