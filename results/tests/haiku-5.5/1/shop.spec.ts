import { test, expect, Page, Locator } from '@playwright/test';

// ---------- helpers ----------

const PRODUCTS = {
  ethiopia: 'Ethiopia Yirgacheffe',
  colombia: 'Colombia Supremo',
  espresso: 'House Espresso Blend',
  sencha: 'Sencha Green Tea',
  earlGrey: 'Earl Grey',
  chamomile: 'Chamomile',
  kettle: 'Pour-Over Kettle',
  dripper: 'Ceramic Dripper',
} as const;

const FEATURED_ORDER = [
  'Ethiopia Yirgacheffe',
  'Colombia Supremo',
  'House Espresso Blend',
  'Sencha Green Tea',
  'Earl Grey',
  'Chamomile',
  'Pour-Over Kettle',
  'Ceramic Dripper',
];

function productCard(page: Page, name: string): Locator {
  return page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });
}

function addButton(page: Page, name: string): Locator {
  return productCard(page, name).getByRole('button', { name: 'Add to cart' });
}

async function addToCart(page: Page, name: string, times = 1) {
  for (let i = 0; i < times; i++) {
    await addButton(page, name).click();
  }
}

function cartItems(page: Page): Locator {
  return page.getByRole('list', { name: 'Cart items' }).getByRole('listitem');
}

function cartLine(page: Page, name: string): Locator {
  return cartItems(page).filter({ hasText: name });
}

function increaseButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Increase quantity of ${name}`, exact: true });
}

function decreaseButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Decrease quantity of ${name}`, exact: true });
}

function removeButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `Remove ${name}`, exact: true });
}

function summaryValue(page: Page, label: string): Locator {
  return page.getByText(label, { exact: true }).locator('xpath=following-sibling::dd[1]');
}

function discountLabel(page: Page): Locator {
  return page.getByText('Discount', { exact: true });
}

function emptyCartMessage(page: Page): Locator {
  return page.getByText('Your cart is empty', { exact: true });
}

function promoInput(page: Page): Locator {
  return page.getByRole('textbox', { name: 'Promo code', exact: true });
}

async function applyPromo(page: Page, code: string) {
  await promoInput(page).fill(code);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
}

function checkoutButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Checkout', exact: true });
}

function checkoutRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Checkout', exact: true });
}

function confirmationRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Order confirmation', exact: true });
}

async function openCheckout(page: Page) {
  await checkoutButton(page).click();
}

async function fillCheckout(
  page: Page,
  data: { name?: string; email?: string; address?: string },
) {
  const region = checkoutRegion(page);
  if (data.name !== undefined) await region.getByRole('textbox', { name: 'Name', exact: true }).fill(data.name);
  if (data.email !== undefined) await region.getByRole('textbox', { name: 'Email', exact: true }).fill(data.email);
  if (data.address !== undefined) await region.getByRole('textbox', { name: 'Address', exact: true }).fill(data.address);
}

async function placeOrder(page: Page) {
  await checkoutRegion(page).getByRole('button', { name: 'Place order', exact: true }).click();
}

function cartCount(page: Page, n: number): Promise<void> {
  return expect(page.getByRole('banner').getByText(`Cart (${n})`, { exact: true })).toBeVisible();
}

function productNames(page: Page): Promise<string[]> {
  return page.getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 }).allTextContents();
}

// ---------- tests ----------

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Catalog', () => {
  test('shows all 8 products with category, price and add button in featured order', async ({ page }) => {
    expect(await productNames(page)).toEqual(FEATURED_ORDER);

    const rows: Array<[string, string, string]> = [
      ['Ethiopia Yirgacheffe', 'Coffee', '$18.00'],
      ['Colombia Supremo', 'Coffee', '$15.00'],
      ['House Espresso Blend', 'Coffee', '$25.00'],
      ['Sencha Green Tea', 'Tea', '$12.00'],
      ['Earl Grey', 'Tea', '$9.50'],
      ['Chamomile', 'Tea', '$8.00'],
      ['Pour-Over Kettle', 'Gear', '$45.00'],
      ['Ceramic Dripper', 'Gear', '$22.00'],
    ];
    for (const [name, category, price] of rows) {
      const card = productCard(page, name);
      await expect(card).toContainText(category);
      await expect(card).toContainText(price);
      await expect(card.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('stock counts are not shown', async ({ page }) => {
    await expect(page.getByText(/in stock/i)).toHaveCount(0);
  });

  test('out-of-stock product shows "Out of stock" and disabled add button', async ({ page }) => {
    const card = productCard(page, PRODUCTS.earlGrey);
    await expect(card.getByText('Out of stock', { exact: true })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });

  test('only the out-of-stock product shows "Out of stock"', async ({ page }) => {
    await expect(page.getByText('Out of stock', { exact: true })).toHaveCount(1);
  });

  test('search is a case-insensitive substring match on name', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search', exact: true });

    await search.fill('espresso');
    expect(await productNames(page)).toEqual(['House Espresso Blend']);

    await search.fill('COLOMBIA');
    expect(await productNames(page)).toEqual(['Colombia Supremo']);

    await search.fill('ea');
    expect(await productNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey']);

    await search.fill('');
    expect(await productNames(page)).toEqual(FEATURED_ORDER);
  });

  test('search does not match on category', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('Gear');
    await expect(page.getByText('No products found', { exact: true })).toBeVisible();
    expect(await productNames(page)).toEqual([]);
  });

  test('no matches shows "No products found"', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('xyzzy');
    await expect(page.getByText('No products found', { exact: true })).toBeVisible();
  });

  test('category filter shows only products of that category', async ({ page }) => {
    const select = page.getByRole('combobox', { name: 'Category', exact: true });

    await select.selectOption('Coffee');
    expect(await productNames(page)).toEqual(['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']);

    await select.selectOption('Tea');
    expect(await productNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);

    await select.selectOption('Gear');
    expect(await productNames(page)).toEqual(['Pour-Over Kettle', 'Ceramic Dripper']);

    await select.selectOption('All');
    expect(await productNames(page)).toEqual(FEATURED_ORDER);
  });

  test('sort by price low to high', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Sort by', exact: true }).selectOption('Price: low to high');
    expect(await productNames(page)).toEqual([
      'Chamomile',
      'Earl Grey',
      'Sencha Green Tea',
      'Colombia Supremo',
      'Ethiopia Yirgacheffe',
      'Ceramic Dripper',
      'House Espresso Blend',
      'Pour-Over Kettle',
    ]);
  });

  test('sort by price high to low', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Sort by', exact: true }).selectOption('Price: high to low');
    expect(await productNames(page)).toEqual([
      'Pour-Over Kettle',
      'House Espresso Blend',
      'Ceramic Dripper',
      'Ethiopia Yirgacheffe',
      'Colombia Supremo',
      'Sencha Green Tea',
      'Earl Grey',
      'Chamomile',
    ]);
  });

  test('sort by Featured restores the default order', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by', exact: true });
    await sort.selectOption('Price: high to low');
    await sort.selectOption('Featured');
    expect(await productNames(page)).toEqual(FEATURED_ORDER);
  });

  test('search, category and sort work together', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('Coffee');
    await page.getByRole('combobox', { name: 'Sort by', exact: true }).selectOption('Price: high to low');
    await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('e');
    // Coffee containing "e", highest price first
    expect(await productNames(page)).toEqual(['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);

    await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('espresso');
    expect(await productNames(page)).toEqual(['House Espresso Blend']);

    await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('Gear');
    await expect(page.getByText('No products found', { exact: true })).toBeVisible();
  });
});

test.describe('Cart', () => {
  test('empty cart shows message, zero header count and disabled checkout', async ({ page }) => {
    await cartCount(page, 0);
    await expect(emptyCartMessage(page)).toBeVisible();
    await expect(checkoutButton(page)).toBeDisabled();
  });

  test('add to cart adds one unit and shows a cart line', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await cartCount(page, 1);
    await expect(cartLine(page, PRODUCTS.colombia)).toContainText('$15.00');
    await expect(cartLine(page, PRODUCTS.colombia)).toContainText('1');
    await expect(emptyCartMessage(page)).toBeHidden();
  });

  test('adding the same product again increases its quantity, not the line count', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia, 2);
    await expect(cartItems(page)).toHaveCount(1);
    await expect(cartLine(page, PRODUCTS.colombia)).toContainText('$30.00');
    await cartCount(page, 2);
  });

  test('header counts total units across products', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia, 2);
    await addToCart(page, PRODUCTS.chamomile, 1);
    await cartCount(page, 3);
    await expect(cartItems(page)).toHaveCount(2);
  });

  test('each cart line shows name, quantity, line total and three buttons', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 3);
    const line = cartLine(page, PRODUCTS.ethiopia);
    await expect(line).toContainText('Ethiopia Yirgacheffe');
    await expect(line).toContainText('3');
    await expect(line).toContainText('$54.00');
    await expect(decreaseButton(page, PRODUCTS.ethiopia)).toBeVisible();
    await expect(increaseButton(page, PRODUCTS.ethiopia)).toBeVisible();
    await expect(removeButton(page, PRODUCTS.ethiopia)).toBeVisible();
  });

  test('increase button raises quantity by one and updates line total', async ({ page }) => {
    await addToCart(page, PRODUCTS.sencha);
    await increaseButton(page, PRODUCTS.sencha).click();
    await expect(cartLine(page, PRODUCTS.sencha)).toContainText('$24.00');
    await cartCount(page, 2);
  });

  test('decrease button lowers quantity and updates line total', async ({ page }) => {
    await addToCart(page, PRODUCTS.sencha, 3);
    await decreaseButton(page, PRODUCTS.sencha).click();
    await expect(cartLine(page, PRODUCTS.sencha)).toContainText('$24.00');
    await cartCount(page, 2);
  });

  test('decreasing a line with quantity 1 removes the line', async ({ page }) => {
    await addToCart(page, PRODUCTS.chamomile);
    await decreaseButton(page, PRODUCTS.chamomile).click();
    await expect(cartLine(page, PRODUCTS.chamomile)).toHaveCount(0);
    await cartCount(page, 0);
    await expect(emptyCartMessage(page)).toBeVisible();
  });

  test('remove button removes only that product line', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia, 2);
    await addToCart(page, PRODUCTS.chamomile, 1);
    await removeButton(page, PRODUCTS.colombia).click();
    await expect(cartLine(page, PRODUCTS.colombia)).toHaveCount(0);
    await expect(cartLine(page, PRODUCTS.chamomile)).toContainText('$8.00');
    await cartCount(page, 1);
  });

  test('cannot exceed stock: add button and increase button disabled at the limit', async ({ page }) => {
    // Pour-Over Kettle has 2 in stock
    await addToCart(page, PRODUCTS.kettle, 2);
    await expect(addButton(page, PRODUCTS.kettle)).toBeDisabled();
    await expect(increaseButton(page, PRODUCTS.kettle)).toBeDisabled();
    await cartCount(page, 2);
    await expect(cartLine(page, PRODUCTS.kettle)).toContainText('$90.00');
  });

  test('below stock limit, add and increase buttons are enabled', async ({ page }) => {
    // House Espresso Blend has 3 in stock
    await addToCart(page, PRODUCTS.espresso, 2);
    await expect(addButton(page, PRODUCTS.espresso)).toBeEnabled();
    await expect(increaseButton(page, PRODUCTS.espresso)).toBeEnabled();
  });

  test('after reaching stock, decreasing re-enables adding', async ({ page }) => {
    await addToCart(page, PRODUCTS.kettle, 2);
    await expect(addButton(page, PRODUCTS.kettle)).toBeDisabled();
    await decreaseButton(page, PRODUCTS.kettle).click();
    await expect(addButton(page, PRODUCTS.kettle)).toBeEnabled();
    await expect(increaseButton(page, PRODUCTS.kettle)).toBeEnabled();
  });

  test('cannot add more than stock for a larger stock product (Ethiopia, 5)', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 5);
    await cartCount(page, 5);
    await expect(addButton(page, PRODUCTS.ethiopia)).toBeDisabled();
    await expect(increaseButton(page, PRODUCTS.ethiopia)).toBeDisabled();
  });

  test('cart contents survive a page reload', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia, 2);
    await addToCart(page, PRODUCTS.chamomile, 1);
    await page.reload();
    await cartCount(page, 3);
    await expect(cartLine(page, PRODUCTS.colombia)).toContainText('$30.00');
    await expect(cartLine(page, PRODUCTS.chamomile)).toContainText('$8.00');
  });
});

test.describe('Totals and promo code', () => {
  test('subtotal, shipping and total for a cart under $50', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await expect(summaryValue(page, 'Subtotal')).toHaveText('$15.00');
    await expect(discountLabel(page)).toBeHidden();
    await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(summaryValue(page, 'Total')).toHaveText('$20.00');
  });

  test('free shipping at exactly $50.00 subtotal', async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso, 2);
    await expect(summaryValue(page, 'Subtotal')).toHaveText('$50.00');
    await expect(summaryValue(page, 'Shipping')).toHaveText('Free');
    await expect(summaryValue(page, 'Total')).toHaveText('$50.00');
  });

  test('shipping is still charged just below $50.00 subtotal', async ({ page }) => {
    await addToCart(page, PRODUCTS.sencha, 4); // $48.00
    await expect(summaryValue(page, 'Subtotal')).toHaveText('$48.00');
    await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(summaryValue(page, 'Total')).toHaveText('$53.00');
  });

  test('SAVE10 applies 10% off with success message and negative discount', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 3); // $54.00
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(summaryValue(page, 'Subtotal')).toHaveText('$54.00');
    await expect(summaryValue(page, 'Discount')).toHaveText('-$5.40');
    // 48.60 after discount -> shipping still charged
    await expect(summaryValue(page, 'Shipping')).toHaveText('$5.00');
    await expect(summaryValue(page, 'Total')).toHaveText('$53.60');
  });

  test('SAVE10 is case-insensitive', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 3);
    await applyPromo(page, 'save10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(summaryValue(page, 'Discount')).toHaveText('-$5.40');
    await expect(summaryValue(page, 'Total')).toHaveText('$53.60');
  });

  test('SAVE10 applies at exactly $30.00 subtotal', async ({ page }) => {
    await addToCart(page, PRODUCTS.dripper);   // $22.00
    await addToCart(page, PRODUCTS.chamomile); // $8.00
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(summaryValue(page, 'Subtotal')).toHaveText('$30.00');
    await expect(summaryValue(page, 'Discount')).toHaveText('-$3.00');
    // 27.00 after discount + $5.00 shipping
    await expect(summaryValue(page, 'Total')).toHaveText('$32.00');
  });

  test('SAVE10 is refused below $30.00 subtotal, with no discount', async ({ page }) => {
    await addToCart(page, PRODUCTS.sencha);   // $12.00
    await addToCart(page, PRODUCTS.chamomile); // $8.00 => $20.00
    await applyPromo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discountLabel(page)).toBeHidden();
    await expect(summaryValue(page, 'Total')).toHaveText('$25.00');
  });

  test('invalid promo code shows "Invalid promo code" and gives no discount', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 3); // $54.00, free shipping
    await applyPromo(page, 'SAVE20');
    await expect(page.getByRole('status')).toHaveText('Invalid promo code');
    await expect(discountLabel(page)).toBeHidden();
    await expect(summaryValue(page, 'Total')).toHaveText('$54.00');
  });

  test('discount is lost when subtotal later drops below $30.00', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 2); // $36.00
    await applyPromo(page, 'SAVE10');
    await expect(summaryValue(page, 'Discount')).toHaveText('-$3.60');

    await decreaseButton(page, PRODUCTS.ethiopia).click(); // $18.00
    await expect(summaryValue(page, 'Subtotal')).toHaveText('$18.00');
    await expect(discountLabel(page)).toBeHidden();
    await expect(summaryValue(page, 'Total')).toHaveText('$23.00');
  });

  test('free shipping is evaluated after the discount', async ({ page }) => {
    // 60.00 subtotal -> 54.00 after SAVE10 -> still free shipping
    await addToCart(page, PRODUCTS.sencha, 5);
    await applyPromo(page, 'SAVE10');
    await expect(summaryValue(page, 'Discount')).toHaveText('-$6.00');
    await expect(summaryValue(page, 'Shipping')).toHaveText('Free');
    await expect(summaryValue(page, 'Total')).toHaveText('$54.00');
  });

  test('promo code does not survive a page reload', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 3);
    await applyPromo(page, 'SAVE10');
    await expect(summaryValue(page, 'Discount')).toHaveText('-$5.40');

    await page.reload();
    await cartCount(page, 3);
    await expect(discountLabel(page)).toBeHidden();
    await expect(summaryValue(page, 'Total')).toHaveText('$54.00');
    await expect(page.getByRole('status')).toHaveText('');
  });
});

test.describe('Checkout', () => {
  test('Checkout opens the form with the order total', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    const region = checkoutRegion(page);
    await expect(region.getByRole('heading', { name: 'Checkout', exact: true })).toBeVisible();
    await expect(region.getByText('Order total: $20.00', { exact: true })).toBeVisible();
    await expect(region.getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
    await expect(region.getByRole('textbox', { name: 'Email', exact: true })).toBeVisible();
    await expect(region.getByRole('textbox', { name: 'Address', exact: true })).toBeVisible();
    await expect(region.getByRole('button', { name: 'Place order', exact: true })).toBeVisible();
  });

  test('Back to cart returns to the shop with the cart intact', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia, 2);
    await openCheckout(page);
    await checkoutRegion(page).getByRole('button', { name: 'Back to cart', exact: true }).click();
    await expect(checkoutRegion(page)).toBeHidden();
    await cartCount(page, 2);
    await expect(cartLine(page, PRODUCTS.colombia)).toContainText('$30.00');
  });

  test('all empty fields show their required errors and no order is placed', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    await placeOrder(page);

    const region = checkoutRegion(page);
    await expect(region.getByText('Name is required', { exact: true })).toBeVisible();
    await expect(region.getByText('Email is required', { exact: true })).toBeVisible();
    await expect(region.getByText('Address is required', { exact: true })).toBeVisible();
    await expect(confirmationRegion(page)).toHaveCount(0);
    await cartCount(page, 1);
  });

  test('only the empty field shows an error', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    await fillCheckout(page, { name: 'Ann', email: 'ann@example.com' });
    await placeOrder(page);

    const region = checkoutRegion(page);
    await expect(region.getByText('Address is required', { exact: true })).toBeVisible();
    await expect(region.getByText('Name is required', { exact: true })).toBeHidden();
    await expect(region.getByText('Email is required', { exact: true })).toBeHidden();
    await expect(confirmationRegion(page)).toHaveCount(0);
  });

  test('empty name shows "Name is required"', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    await fillCheckout(page, { name: '', email: 'ann@example.com', address: '1 Main St' });
    await placeOrder(page);
    await expect(checkoutRegion(page).getByText('Name is required', { exact: true })).toBeVisible();
    await expect(confirmationRegion(page)).toHaveCount(0);
  });

  test('empty email shows "Email is required"', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    await fillCheckout(page, { name: 'Ann', email: '', address: '1 Main St' });
    await placeOrder(page);
    await expect(checkoutRegion(page).getByText('Email is required', { exact: true })).toBeVisible();
    await expect(confirmationRegion(page)).toHaveCount(0);
  });

  for (const badEmail of ['bad@', 'no-at-sign.com', 'ann@example', 'ann.example.com', 'ann@@example.com']) {
    test(`invalid email "${badEmail}" shows "Enter a valid email address"`, async ({ page }) => {
      await addToCart(page, PRODUCTS.colombia);
      await openCheckout(page);
      await fillCheckout(page, { name: 'Ann', email: badEmail, address: '1 Main St' });
      await placeOrder(page);
      await expect(checkoutRegion(page).getByText('Enter a valid email address', { exact: true })).toBeVisible();
      await expect(checkoutRegion(page).getByText('Email is required', { exact: true })).toBeHidden();
      await expect(confirmationRegion(page)).toHaveCount(0);
    });
  }

  test('empty address shows "Address is required"', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    await fillCheckout(page, { name: 'Ann', email: 'ann@example.com', address: '' });
    await placeOrder(page);
    await expect(checkoutRegion(page).getByText('Address is required', { exact: true })).toBeVisible();
    await expect(confirmationRegion(page)).toHaveCount(0);
  });

  test('placing an order shows confirmation with name, total and order number, and empties the cart', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    await fillCheckout(page, { name: 'Ann', email: 'ann@example.com', address: '1 Main St' });
    await placeOrder(page);

    const region = confirmationRegion(page);
    await expect(region.getByRole('heading', { name: 'Thank you, Ann!', exact: true })).toBeVisible();
    await expect(region.getByText('Order total: $20.00', { exact: true })).toBeVisible();
    await expect(region.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
    await cartCount(page, 0);
    await expect(emptyCartMessage(page)).toBeVisible();
  });

  test('confirmation total includes promo discount and shipping, matching the cart', async ({ page }) => {
    await addToCart(page, PRODUCTS.ethiopia, 3);
    await applyPromo(page, 'SAVE10');
    await expect(summaryValue(page, 'Total')).toHaveText('$53.60');
    await openCheckout(page);
    await expect(checkoutRegion(page).getByText('Order total: $53.60', { exact: true })).toBeVisible();
    await fillCheckout(page, { name: 'Bo', email: 'bo@example.org', address: 'Somewhere 2' });
    await placeOrder(page);
    await expect(confirmationRegion(page).getByText('Order total: $53.60', { exact: true })).toBeVisible();
  });

  test('confirmation total for a free-shipping order', async ({ page }) => {
    await addToCart(page, PRODUCTS.espresso, 2);
    await openCheckout(page);
    await fillCheckout(page, { name: 'Cy', email: 'cy@example.com', address: 'Road 9' });
    await placeOrder(page);
    await expect(confirmationRegion(page).getByText('Order total: $50.00', { exact: true })).toBeVisible();
  });

  test('Continue shopping returns to the shop with an empty cart', async ({ page }) => {
    await addToCart(page, PRODUCTS.colombia);
    await openCheckout(page);
    await fillCheckout(page, { name: 'Ann', email: 'ann@example.com', address: '1 Main St' });
    await placeOrder(page);
    await confirmationRegion(page).getByRole('button', { name: 'Continue shopping', exact: true }).click();

    await expect(confirmationRegion(page)).toBeHidden();
    await expect(page.getByRole('list', { name: 'Products' })).toBeVisible();
    await cartCount(page, 0);
    await expect(checkoutButton(page)).toBeDisabled();
  });
});
