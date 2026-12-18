import { expect, Page } from '@playwright/test';

/** The catalog in the default "Featured" order, as described in SPEC.md. */
export const FEATURED: { name: string; category: string; price: string; stock: number }[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', stock: 4 },
];

/* ---------- page regions / locators ---------- */

export function catalog(page: Page) {
  return page.getByRole('region', { name: 'Catalog' });
}

export function cart(page: Page) {
  return page.getByRole('complementary', { name: 'Cart' });
}

export function checkoutView(page: Page) {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationView(page: Page) {
  return page.getByRole('region', { name: 'Order confirmation' });
}

/* ---------- catalog locators ---------- */

export function productCard(page: Page, name: string) {
  return catalog(page).getByRole('listitem', { name });
}

export function addToCartButton(page: Page, name: string) {
  return productCard(page, name).getByRole('button', { name: 'Add to cart' });
}

export function searchBox(page: Page) {
  return catalog(page).getByRole('searchbox', { name: 'Search' });
}

export function categorySelect(page: Page) {
  return catalog(page).getByRole('combobox', { name: 'Category' });
}

export function sortSelect(page: Page) {
  return catalog(page).getByRole('combobox', { name: 'Sort by' });
}

export function noResults(page: Page) {
  return catalog(page).getByText('No products found');
}

/** Names of the product headings currently displayed, in order. */
export function productNames(page: Page) {
  return catalog(page)
    .getByRole('list', { name: 'Products' })
    .getByRole('heading', { level: 3 })
    .allTextContents();
}

/* ---------- cart locators ---------- */

export function cartLine(page: Page, name: string) {
  return cart(page).getByRole('listitem', { name });
}

export function emptyCartMessage(page: Page) {
  return cart(page).getByText('Your cart is empty');
}

export function promoInput(page: Page) {
  return cart(page).getByRole('textbox', { name: 'Promo code' });
}

export function promoStatus(page: Page) {
  return cart(page).getByRole('status');
}

export function checkoutButton(page: Page) {
  return cart(page).getByRole('button', { name: 'Checkout' });
}

/* ---------- actions ---------- */

export async function addUnits(page: Page, name: string, units: number) {
  for (let i = 0; i < units; i += 1) {
    await addToCartButton(page, name).click();
  }
}

export async function applyPromo(page: Page, code: string) {
  await promoInput(page).fill(code);
  await cart(page).getByRole('button', { name: 'Apply' }).click();
}

export async function decreaseLine(page: Page, name: string, times: number) {
  const button = cart(page).getByRole('button', { name: `Decrease quantity of ${name}` });
  for (let i = 0; i < times; i += 1) {
    await button.click();
  }
}

/* ---------- expectations ---------- */

/** The header shows "Cart (N)" where N is the total number of units. */
export async function expectCartCount(page: Page, units: number) {
  await expect(page.getByRole('banner')).toContainText(`Cart (${units})`);
}

/** Asserts the exact list of product names currently displayed, in order. */
export async function expectProductNames(page: Page, expected: string[]) {
  await expect
    .poll(() => productNames(page), { timeout: 3_000 })
    .toEqual(expected);
}

/**
 * A cart line must show the product name, its quantity, the line total
 * (price x quantity) and the three control buttons.
 */
export async function expectCartLine(page: Page, name: string, quantity: number, lineTotal: string) {
  const line = cartLine(page, name);
  await expect(line).toBeVisible();
  await expect(line).toContainText(name);
  await expect(line).toContainText(lineTotal);

  // The quantity is rendered as a bare number among the line's tokens.
  const tokens = (await line.innerText()).split(/\s+/);
  expect(tokens).toContain(String(quantity));

  await expect(line.getByRole('button', { name: `Decrease quantity of ${name}` })).toBeVisible();
  await expect(line.getByRole('button', { name: `Increase quantity of ${name}` })).toBeVisible();
  await expect(line.getByRole('button', { name: `Remove ${name}` })).toBeVisible();
}

/**
 * Reads the visible cart totals as a { label: amount } map
 * (Subtotal/Discount/Shipping/Total). Rows that are not rendered for the user
 * (e.g. a Discount row without a discount) are ignored.
 */
export async function readTotals(page: Page): Promise<Record<string, string>> {
  const region = cart(page);
  const terms = region.locator('dt:visible');
  const definitions = region.locator('dd:visible');
  const count = await terms.count();
  const totals: Record<string, string> = {};
  for (let i = 0; i < count; i += 1) {
    const label = (await terms.nth(i).innerText()).trim();
    totals[label] = (await definitions.nth(i).innerText()).trim();
  }
  return totals;
}

/**
 * Asserts the Subtotal/Shipping/Total rows, plus the Discount row when a
 * discount is expected. When `discount` is omitted no Discount row may be
 * visible at all (the spec only shows Discount when there is a discount).
 */
export async function expectTotals(
  page: Page,
  expected: { subtotal: string; discount?: string; shipping: string; total: string },
) {
  await expect
    .poll(
      async () => {
        const totals = await readTotals(page);
        return JSON.stringify({
          subtotal: totals.Subtotal ?? null,
          discount: totals.Discount ?? null,
          shipping: totals.Shipping ?? null,
          total: totals.Total ?? null,
        });
      },
      { timeout: 3_000 },
    )
    .toBe(
      JSON.stringify({
        subtotal: expected.subtotal,
        discount: expected.discount ?? null,
        shipping: expected.shipping,
        total: expected.total,
      }),
    );
}
