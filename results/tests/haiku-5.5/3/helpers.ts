import { Page, Locator } from '@playwright/test';

export const P = {
  ethiopia: 'Ethiopia Yirgacheffe',
  colombia: 'Colombia Supremo',
  house: 'House Espresso Blend',
  sencha: 'Sencha Green Tea',
  earl: 'Earl Grey',
  chamomile: 'Chamomile',
  kettle: 'Pour-Over Kettle',
  dripper: 'Ceramic Dripper',
};

export const FEATURED_ORDER = [
  P.ethiopia,
  P.colombia,
  P.house,
  P.sencha,
  P.earl,
  P.chamomile,
  P.kettle,
  P.dripper,
];

export function productCard(page: Page, name: string): Locator {
  return page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name, exact: true });
}

export function addToCart(page: Page, name: string): Promise<void> {
  return productCard(page, name).getByRole('button', { name: 'Add to cart' }).click();
}

export function cartLine(page: Page, name: string): Locator {
  return page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name, exact: true });
}

export function cartPanel(page: Page): Locator {
  return page.getByRole('complementary', { name: 'Cart' });
}

/** The value (dd) belonging to a summary label such as "Subtotal", "Discount", "Shipping", "Total". */
export function summaryValue(page: Page, label: string): Locator {
  return cartPanel(page)
    .getByRole('term')
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator('xpath=following-sibling::dd[1]');
}

export function summaryLabel(page: Page, label: string): Locator {
  return cartPanel(page).getByRole('term').filter({ hasText: new RegExp(`^${label}$`) });
}

export function headerCount(page: Page): Locator {
  return page.getByRole('banner');
}

export function checkoutRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout' });
}

export function confirmationRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation' });
}

export function promoInput(page: Page): Locator {
  return cartPanel(page).getByRole('textbox', { name: 'Promo code' });
}

export function applyPromo(page: Page, code: string): Promise<void> {
  return promoInput(page).fill(code).then(() =>
    cartPanel(page).getByRole('button', { name: 'Apply' }).click(),
  );
}

export function checkoutButton(page: Page): Locator {
  return cartPanel(page).getByRole('button', { name: 'Checkout', exact: true });
}

/** Reads the visible product names in on-screen order. */
export async function visibleProductNames(page: Page): Promise<string[]> {
  return page.getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 }).allTextContents();
}

/** Reads the visible product prices (as strings like "$18.00") in on-screen order. */
export async function visibleProductPrices(page: Page): Promise<number[]> {
  const texts = await page
    .getByRole('list', { name: 'Products' })
    .getByRole('listitem')
    .locator('p')
    .filter({ hasText: /^\$\d/ })
    .allTextContents();
  return texts.map((t) => Number(t.replace('$', '')));
}
