import { test, expect, Page, Locator } from '@playwright/test';

const FEATURED = [
  'Ethiopia Yirgacheffe',
  'Colombia Supremo',
  'House Espresso Blend',
  'Sencha Green Tea',
  'Earl Grey',
  'Chamomile',
  'Pour-Over Kettle',
  'Ceramic Dripper',
];

// ---------- helpers ----------

/** "$12.34" / "-$5.40" -> integer cents */
function toCents(text: string): number {
  const cleaned = text.replace(/[$,\s]/g, '');
  const value = Number.parseFloat(cleaned);
  if (Number.isNaN(value)) throw new Error(`Not a money value: "${text}"`);
  return Math.round(value * 100);
}

const products = (page: Page) => page.getByRole('list', { name: 'Products' });
const card = (page: Page, name: string): Locator =>
  products(page).getByRole('listitem', { name, exact: true });
const cartBox = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
const cartItems = (page: Page) => page.getByRole('list', { name: 'Cart items' });
const cartLine = (page: Page, name: string): Locator =>
  cartItems(page).getByRole('listitem').filter({ hasText: name });
const checkoutRegion = (page: Page) => page.getByRole('region', { name: 'Checkout', exact: true });
const confirmation = (page: Page) => page.getByRole('region', { name: 'Order confirmation' });

async function addToCart(page: Page, name: string, times = 1) {
  for (let i = 0; i < times; i++) {
    await card(page, name).getByRole('button', { name: 'Add to cart' }).click();
  }
}

async function applyPromo(page: Page, code: string) {
  await page.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

/**
 * Returns the cart summary rows as { label: text }, e.g. { Subtotal: '$15.00', ... }.
 * Note: <dt> elements have no accessible name, so rows are read by position.
 */
async function summary(page: Page): Promise<Record<string, string>> {
  const rows: Record<string, string> = {};
  const terms = cartBox(page).getByRole('term');
  const count = await terms.count();
  for (let i = 0; i < count; i++) {
    const label = ((await terms.nth(i).textContent()) ?? '').trim();
    const value = ((await terms.nth(i).locator('xpath=following-sibling::*[1]').textContent()) ?? '').trim();
    rows[label] = value;
  }
  return rows;
}

/** Quantity and line total for a cart line, parsed from its text. */
async function lineInfo(page: Page, name: string) {
  const text = ((await cartLine(page, name).textContent()) ?? '').replace(/\s+/g, ' ');
  const match = text.match(/\$([\d,]+\.\d{2})\s*-\s*(\d+)\s*\+\s*Remove/);
  if (!match) throw new Error(`Cannot parse cart line "${text}"`);
  return { total: toCents(match[1]), quantity: Number(match[2]) };
}

/** Asserts the exact set of summary rows: Discount must be absent unless expected. */
async function expectCartSummary(
  page: Page,
  expected: { subtotal: string; discount?: string; shipping: string; total: string },
) {
  const expectedRows: Record<string, string> = {
    Subtotal: expected.subtotal,
    Shipping: expected.shipping,
    Total: expected.total,
  };
  if (expected.discount !== undefined) expectedRows['Discount'] = expected.discount;
  expect(await summary(page)).toEqual(expectedRows);
}

async function expectHeaderCount(page: Page, units: number) {
  await expect(page.getByRole('banner')).toContainText(`Cart (${units})`);
}

async function fillCheckout(page: Page, name: string, email: string, address: string) {
  await page.getByRole('textbox', { name: 'Name' }).fill(name);
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Address' }).fill(address);
}

async function priceList(page: Page): Promise<number[]> {
  const texts = await products(page).getByRole('listitem').evaluateAll((els) =>
    els.map((el) => el.textContent ?? ''),
  );
  return texts.map((t) => {
    const m = t.match(/\$([\d,]+\.\d{2})/);
    if (!m) throw new Error(`No price in "${t}"`);
    return toCents(m[1]);
  });
}

async function productNames(page: Page): Promise<string[]> {
  return products(page).getByRole('heading', { level: 3 }).allTextContents();
}

// ---------- catalog ----------

test.describe('Catalog', () => {
  test('lists all products in featured order with category, price and Add to cart', async ({ page }) => {
    await page.goto('/');
    expect(await productNames(page)).toEqual(FEATURED);

    const expected: Record<string, [string, string]> = {
      'Ethiopia Yirgacheffe': ['Coffee', '$18.00'],
      'Colombia Supremo': ['Coffee', '$15.00'],
      'House Espresso Blend': ['Coffee', '$25.00'],
      'Sencha Green Tea': ['Tea', '$12.00'],
      'Earl Grey': ['Tea', '$9.50'],
      Chamomile: ['Tea', '$8.00'],
      'Pour-Over Kettle': ['Gear', '$45.00'],
      'Ceramic Dripper': ['Gear', '$22.00'],
    };
    for (const [name, [category, price]] of Object.entries(expected)) {
      const c = card(page, name);
      await expect(c).toContainText(category);
      await expect(c).toContainText(price);
      await expect(c.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
    // stock counts are not shown
    await expect(products(page)).not.toContainText(/\b\d+\s+(in stock|left)\b/i);
  });

  test('out of stock product shows the label and a disabled Add to cart button', async ({ page }) => {
    await page.goto('/');
    const earl = card(page, 'Earl Grey');
    await expect(earl).toContainText('Out of stock');
    await expect(earl.getByRole('button', { name: 'Add to cart' })).toBeDisabled();

    for (const name of FEATURED.filter((n) => n !== 'Earl Grey')) {
      await expect(card(page, name)).not.toContainText('Out of stock');
      await expect(card(page, name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    }
  });

  test('search matches product names case-insensitively as a substring', async ({ page }) => {
    await page.goto('/');
    const search = page.getByRole('searchbox', { name: 'Search' });

    await search.fill('TEA');
    expect(await productNames(page)).toEqual(['Sencha Green Tea']);

    await search.fill('espresso');
    expect(await productNames(page)).toEqual(['House Espresso Blend']);

    await search.fill('');
    expect(await productNames(page)).toEqual(FEATURED);
  });

  test('search with no match shows "No products found"', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox', { name: 'Search' }).fill('zzz-no-such-product');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(products(page).getByRole('listitem')).toHaveCount(0);
  });

  test('category filter shows only products of that category', async ({ page }) => {
    await page.goto('/');
    const category = page.getByRole('combobox', { name: 'Category' });

    await category.selectOption('Coffee');
    expect(await productNames(page)).toEqual(['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']);

    await category.selectOption('Tea');
    expect(await productNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await category.selectOption('Gear');
    expect(await productNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

    await category.selectOption('All');
    expect(await productNames(page)).toEqual(FEATURED);
  });

  test('sort by price low to high and high to low', async ({ page }) => {
    await page.goto('/');
    const sort = page.getByRole('combobox', { name: 'Sort by' });

    await sort.selectOption({ label: 'Price: low to high' });
    let prices = await priceList(page);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(prices[0]).toBe(800);
    expect(prices[prices.length - 1]).toBe(4500);

    await sort.selectOption({ label: 'Price: high to low' });
    prices = await priceList(page);
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
    expect(prices[0]).toBe(4500);
    expect(prices[prices.length - 1]).toBe(800);

    await sort.selectOption({ label: 'Featured' });
    expect(await productNames(page)).toEqual(FEATURED);
  });

  test('search, category and sort work together', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Tea');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Price: high to low' });
    await page.getByRole('searchbox', { name: 'Search' }).fill('e');

    // Tea products containing "e": Sencha Green Tea (12.00), Earl Grey (9.50), Chamomile (8.00)
    expect(await productNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await page.getByRole('searchbox', { name: 'Search' }).fill('bl');
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
    expect(await productNames(page)).toEqual(['House Espresso Blend']);
  });
});

// ---------- cart ----------

test.describe('Cart', () => {
  test('empty cart shows message, zero totals and a disabled Checkout button', async ({ page }) => {
    await page.goto('/');
    await expect(cartBox(page).getByText('Your cart is empty')).toBeVisible();
    await expectHeaderCount(page, 0);
    await expectCartSummary(page, { subtotal: '$0.00', shipping: '$0.00', total: '$0.00' });
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('Add to cart adds a unit and increments the quantity of an existing line', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo');
    expect(await lineInfo(page, 'Colombia Supremo')).toEqual({ quantity: 1, total: 1500 });

    await addToCart(page, 'Colombia Supremo');
    expect(await lineInfo(page, 'Colombia Supremo')).toEqual({ quantity: 2, total: 3000 });
    await expect(cartItems(page).getByRole('listitem')).toHaveCount(1);

    await addToCart(page, 'Ethiopia Yirgacheffe');
    await expect(cartItems(page).getByRole('listitem')).toHaveCount(2);
    expect(await lineInfo(page, 'Ethiopia Yirgacheffe')).toEqual({ quantity: 1, total: 1800 });

    await expectHeaderCount(page, 3);
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });

  test('header counts units, not products', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'House Espresso Blend', 2);
    await addToCart(page, 'Chamomile', 1);
    await expectHeaderCount(page, 3);
  });

  test('Decrease quantity lowers quantity and removes the line at quantity 1', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Chamomile', 1);

    await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    expect(await lineInfo(page, 'Colombia Supremo')).toEqual({ quantity: 1, total: 1500 });
    await expectHeaderCount(page, 2);

    await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLine(page, 'Chamomile')).toHaveCount(1);
    await expectHeaderCount(page, 1);
  });

  test('Increase quantity raises the quantity and the line total', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Chamomile', 1);
    await page.getByRole('button', { name: 'Increase quantity of Chamomile' }).click();
    expect(await lineInfo(page, 'Chamomile')).toEqual({ quantity: 2, total: 1600 });
    await expectHeaderCount(page, 2);
  });

  test('Remove deletes only that product line', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo', 2);
    await addToCart(page, 'Chamomile', 1);
    await addToCart(page, 'Ceramic Dripper', 1);

    await page.getByRole('button', { name: 'Remove Colombia Supremo' }).click();
    await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLine(page, 'Chamomile')).toHaveCount(1);
    await expect(cartLine(page, 'Ceramic Dripper')).toHaveCount(1);
    await expectHeaderCount(page, 2);
  });

  test('cannot exceed stock: Add to cart and cart increase are disabled at the stock limit', async ({ page }) => {
    await page.goto('/');
    // Pour-Over Kettle has 2 in stock
    await addToCart(page, 'Pour-Over Kettle', 2);
    await expectHeaderCount(page, 2);

    await expect(card(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();
    expect(await lineInfo(page, 'Pour-Over Kettle')).toEqual({ quantity: 2, total: 9000 });

    // decreasing re-enables adding again
    await page.getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' }).click();
    await expect(card(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeEnabled();
  });

  test('cart contents survive a reload but the promo code does not', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Ethiopia Yirgacheffe', 2);
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toContainText('SAVE10 applied: 10% off');
    await expectCartSummary(page, { subtotal: '$36.00', discount: '-$3.60', shipping: '$5.00', total: '$37.40' });

    await page.reload();
    expect(await lineInfo(page, 'Ethiopia Yirgacheffe')).toEqual({ quantity: 2, total: 3600 });
    await expectHeaderCount(page, 2);
    await expectCartSummary(page, { subtotal: '$36.00', shipping: '$5.00', total: '$41.00' });
    await expect(page.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
  });
});

// ---------- totals ----------

test.describe('Totals and promo code', () => {
  test('single product: subtotal, shipping and total without discount', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo');
    await expectCartSummary(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
  });

  test('subtotal of exactly $50.00 ships free', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'House Espresso Blend', 2);
    await expectCartSummary(page, { subtotal: '$50.00', shipping: 'Free', total: '$50.00' });
  });

  test('SAVE10 at $54.00 subtotal: 10% discount and shipping still charged', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    // 48.60 after discount -> below $50 -> shipping $5
    await expectCartSummary(page, { subtotal: '$54.00', discount: '-$5.40', shipping: '$5.00', total: '$53.60' });
  });

  test('shipping is free when the subtotal after the discount is $50.00 or more', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Ethiopia Yirgacheffe', 4); // 72.00 -> discount 7.20 -> 64.80
    await applyPromo(page, 'SAVE10');
    await expectCartSummary(page, { subtotal: '$72.00', discount: '-$7.20', shipping: 'Free', total: '$64.80' });
  });

  test('promo code is case-insensitive', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo', 2); // 30.00
    await applyPromo(page, 'save10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectCartSummary(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });
  });

  test('SAVE10 at exactly $30.00 subtotal is applied', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expectCartSummary(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });
  });

  test('SAVE10 below $30.00 subtotal is refused with a message and no discount', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo', 1); // 15.00
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectCartSummary(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
  });

  test('an unknown promo code shows "Invalid promo code"', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo', 2); // 30.00, shipping $5
    await applyPromo(page, 'FREESTUFF');
    await expect(page.getByRole('status')).toHaveText('Invalid promo code');
    await expectCartSummary(page, { subtotal: '$30.00', shipping: '$5.00', total: '$35.00' });
  });

  test('discount is lost when the subtotal drops below $30.00', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo', 2); // 30.00
    await applyPromo(page, 'SAVE10');
    await expectCartSummary(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });

    await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click(); // 15.00
    await expectCartSummary(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
  });
});

// ---------- checkout ----------

test.describe('Checkout', () => {
  test('Checkout opens the form with the cart total, and Back to cart returns to the shop', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();

    const form = checkoutRegion(page);
    await expect(form.getByText('Order total: $20.00')).toBeVisible();
    await expect(form.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(form.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(form.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(form.getByRole('button', { name: 'Place order' })).toBeVisible();

    await form.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkoutRegion(page)).toHaveCount(0);
    expect(await lineInfo(page, 'Colombia Supremo')).toEqual({ quantity: 1, total: 1500 });
  });

  test('Place order with empty fields shows all four errors and places nothing', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();

    const form = checkoutRegion(page);
    await expect(form.getByText('Name is required')).toBeVisible();
    await expect(form.getByText('Email is required')).toBeVisible();
    await expect(form.getByText('Address is required')).toBeVisible();
    await expect(confirmation(page)).toHaveCount(0);
    await expectHeaderCount(page, 1);
  });

  test('each missing field shows its own error when the others are filled', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();

    await fillCheckout(page, '', 'ann@example.com', '1 Main St');
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkoutRegion(page).getByText('Name is required')).toBeVisible();
    await expect(checkoutRegion(page).getByText('Email is required')).toHaveCount(0);
    await expect(checkoutRegion(page).getByText('Address is required')).toHaveCount(0);
    await expect(confirmation(page)).toHaveCount(0);

    await fillCheckout(page, 'Ann', '', '1 Main St');
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkoutRegion(page).getByText('Email is required')).toBeVisible();
    await expect(checkoutRegion(page).getByText('Name is required')).toHaveCount(0);
    await expect(confirmation(page)).toHaveCount(0);

    await fillCheckout(page, 'Ann', 'ann@example.com', '');
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkoutRegion(page).getByText('Address is required')).toBeVisible();
    await expect(checkoutRegion(page).getByText('Email is required')).toHaveCount(0);
    await expect(confirmation(page)).toHaveCount(0);
  });

  test('malformed email is rejected with "Enter a valid email address"', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();

    for (const bad of ['bad@x', 'bad', 'bad@', '@example.com', 'a b@example.com']) {
      await fillCheckout(page, 'Ann', bad, '1 Main St');
      await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();
      await expect(checkoutRegion(page).getByText('Enter a valid email address')).toBeVisible();
      await expect(confirmation(page)).toHaveCount(0);
    }
  });

  test('valid order: confirmation with name, total, order number; cart is emptied', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await page.getByRole('button', { name: 'Checkout' }).click();

    await fillCheckout(page, 'Ann', 'ann@example.com', '1 Main St');
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();

    const done = confirmation(page);
    await expect(done.getByRole('heading', { name: 'Thank you, Ann!' })).toBeVisible();
    await expect(done.getByText('Order total: $53.60')).toBeVisible();
    await expect(done.getByText(/Order number:\s*BB-\d{5}\b/)).toBeVisible();

    await expect(checkoutRegion(page)).toHaveCount(0);
    await expect(cartBox(page).getByText('Your cart is empty')).toBeVisible();
    await expectHeaderCount(page, 0);
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('order total equals the cart total for a plain order with shipping', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckout(page, 'Bo', 'bo@example.com', '2 Side Rd');
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation(page).getByText('Order total: $20.00')).toBeVisible();
    await expect(confirmation(page).getByRole('heading', { name: 'Thank you, Bo!' })).toBeVisible();
  });

  test('Continue shopping returns to the shop', async ({ page }) => {
    await page.goto('/');
    await addToCart(page, 'Chamomile');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckout(page, 'Cy', 'cy@example.com', '3 Hill Rd');
    await checkoutRegion(page).getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation(page)).toBeVisible();

    await confirmation(page).getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation(page)).toHaveCount(0);
    await expect(products(page).getByRole('listitem')).toHaveCount(8);
    await expectHeaderCount(page, 0);
  });
});
