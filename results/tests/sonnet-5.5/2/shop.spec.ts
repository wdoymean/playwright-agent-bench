import { test, expect, Page } from '@playwright/test';

const ALL = [
  'Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend', 'Sencha Green Tea',
  'Earl Grey', 'Chamomile', 'Pour-Over Kettle', 'Ceramic Dripper',
];

const catalog = (page: Page) => page.getByRole('list', { name: 'Products' });
const cart = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
const cartLines = (page: Page) => page.getByRole('list', { name: 'Cart items' });
const cartLine = (page: Page, name: string) => cartLines(page).getByRole('listitem', { name, exact: true });
const qty = (page: Page, name: string) => page.getByLabel(`Quantity of ${name}`, { exact: true });
const addButton = (page: Page, name: string) =>
  catalog(page).getByRole('listitem', { name, exact: true }).getByRole('button', { name: 'Add to cart' });
const incButton = (page: Page, name: string) => cart(page).getByRole('button', { name: `Increase quantity of ${name}`, exact: true });
const decButton = (page: Page, name: string) => cart(page).getByRole('button', { name: `Decrease quantity of ${name}`, exact: true });
const removeButton = (page: Page, name: string) => cart(page).getByRole('button', { name: `Remove ${name}`, exact: true });

async function add(page: Page, name: string, times = 1) {
  for (let i = 0; i < times; i++) {
    await addButton(page, name).click();
  }
}

const productNames = (page: Page) => catalog(page).getByRole('heading', { level: 3 });
const subtotal = (page: Page) => page.getByTestId('subtotal');
const shipping = (page: Page) => page.getByTestId('shipping');
const total = (page: Page) => page.getByTestId('total');
const discount = (page: Page) => page.getByTestId('discount');
const count = (page: Page) => page.getByTestId('cart-count');
const promoStatus = (page: Page) => page.getByRole('status');

async function applyPromo(page: Page, code: string) {
  await page.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Catalog', () => {
  test('lists products in default order with category and price', async ({ page }) => {
    await expect(productNames(page)).toHaveText(ALL);
    const expected: [string, string, string][] = [
      ['Ethiopia Yirgacheffe', 'Coffee', '$18.00'],
      ['Colombia Supremo', 'Coffee', '$15.00'],
      ['House Espresso Blend', 'Coffee', '$25.00'],
      ['Sencha Green Tea', 'Tea', '$12.00'],
      ['Earl Grey', 'Tea', '$9.50'],
      ['Chamomile', 'Tea', '$8.00'],
      ['Pour-Over Kettle', 'Gear', '$45.00'],
      ['Ceramic Dripper', 'Gear', '$22.00'],
    ];
    for (const [name, cat, price] of expected) {
      const item = catalog(page).getByRole('listitem', { name, exact: true });
      await expect(item.getByText(cat, { exact: true })).toBeVisible();
      await expect(item.getByText(price, { exact: true })).toBeVisible();
      await expect(item.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('search is case-insensitive substring match on name', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    for (const term of ['GREEN', 'green', 'ee', 'o', 'pour', 'ER', 'a']) {
      await search.fill(term);
      await expect(productNames(page)).toHaveText(ALL.filter((n) => n.toLowerCase().includes(term.toLowerCase())));
    }
    await search.fill('pour');
    await expect(productNames(page)).toHaveText(['Pour-Over Kettle']);
  });

  test('search does not match category, shows empty message', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    await search.fill('zzz');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(productNames(page)).toHaveCount(0);
    await search.fill('Gear');
    await expect(page.getByText('No products found')).toBeVisible();
    await search.fill('');
    await expect(productNames(page)).toHaveCount(8);
    await expect(page.getByText('No products found')).toBeHidden();
  });

  test('category filter', async ({ page }) => {
    const category = page.getByRole('combobox', { name: 'Category' });
    await category.selectOption('Coffee');
    await expect(productNames(page)).toHaveText(['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']);
    await category.selectOption('Tea');
    await expect(productNames(page)).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);
    await category.selectOption('Gear');
    await expect(productNames(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);
    await category.selectOption('All');
    await expect(productNames(page)).toHaveText(ALL);
  });

  test('sorting by price', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption('Price: low to high');
    await expect(productNames(page)).toHaveText([
      'Chamomile', 'Earl Grey', 'Sencha Green Tea', 'Colombia Supremo',
      'Ethiopia Yirgacheffe', 'Ceramic Dripper', 'House Espresso Blend', 'Pour-Over Kettle',
    ]);
    await sort.selectOption('Price: high to low');
    await expect(productNames(page)).toHaveText([
      'Pour-Over Kettle', 'House Espresso Blend', 'Ceramic Dripper', 'Ethiopia Yirgacheffe',
      'Colombia Supremo', 'Sencha Green Tea', 'Earl Grey', 'Chamomile',
    ]);
    await sort.selectOption('Featured');
    await expect(productNames(page)).toHaveText(ALL);
  });

  test('search, category and sort work together', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Tea');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: high to low');
    await expect(productNames(page)).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);
    await page.getByRole('searchbox', { name: 'Search' }).fill('am');
    await expect(productNames(page)).toHaveText(['Chamomile']);
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
    await expect(page.getByText('No products found')).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search' }).fill('o');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: low to high');
    await expect(productNames(page)).toHaveText(['Colombia Supremo', 'Ethiopia Yirgacheffe', 'House Espresso Blend']);
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: high to low');
    await expect(productNames(page)).toHaveText(['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Gear');
    await page.getByRole('searchbox', { name: 'Search' }).fill('e');
    await expect(productNames(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);
  });

  test('out of stock product is marked and cannot be added', async ({ page }) => {
    const item = catalog(page).getByRole('listitem', { name: 'Earl Grey', exact: true });
    await expect(item.getByText('Out of stock')).toBeVisible();
    await expect(item.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    const other = catalog(page).getByRole('listitem', { name: 'Chamomile', exact: true });
    await expect(other.getByText('Out of stock')).toHaveCount(0);
    await expect(other.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await expect(page.getByText('Out of stock')).toHaveCount(1);
  });
});

test.describe('Cart', () => {
  test('empty cart state', async ({ page }) => {
    await expect(count(page)).toHaveText('Cart (0)');
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(total(page)).toHaveText('$0.00');
  });

  test('add to cart, quantity increments and line shows totals', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(count(page)).toHaveText('Cart (1)');
    const line = cartLine(page, 'Colombia Supremo');
    await expect(line).toContainText('$15.00');
    await expect(qty(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cart(page).getByText('Your cart is empty')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();

    await add(page, 'Colombia Supremo', 2);
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(1);
    await expect(qty(page, 'Colombia Supremo')).toHaveText('3');
    await expect(line).toContainText('$45.00');
    await expect(count(page)).toHaveText('Cart (3)');
  });

  test('header counts units, not products', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await add(page, 'Chamomile', 3);
    await add(page, 'Ceramic Dripper');
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(3);
    await expect(count(page)).toHaveText('Cart (6)');
  });

  test('cannot add more than stock (add button)', async ({ page }) => {
    const btn = addButton(page, 'House Espresso Blend');
    await add(page, 'House Espresso Blend', 2);
    await expect(btn).toBeEnabled();
    await expect(incButton(page, 'House Espresso Blend')).toBeEnabled();
    await add(page, 'House Espresso Blend');
    await expect(btn).toBeDisabled();
    await expect(incButton(page, 'House Espresso Blend')).toBeDisabled();
    await expect(count(page)).toHaveText('Cart (3)');
    await expect(qty(page, 'House Espresso Blend')).toHaveText('3');
    // decreasing re-enables both
    await decButton(page, 'House Espresso Blend').click();
    await expect(btn).toBeEnabled();
    await expect(incButton(page, 'House Espresso Blend')).toBeEnabled();
  });

  test('cannot exceed stock using increase button', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    const inc = incButton(page, 'Pour-Over Kettle');
    await expect(inc).toBeEnabled();
    await inc.click();
    await expect(qty(page, 'Pour-Over Kettle')).toHaveText('2');
    await expect(inc).toBeDisabled();
    await expect(addButton(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(count(page)).toHaveText('Cart (2)');
    await expect(subtotal(page)).toHaveText('$90.00');
  });

  test('stock limit applies per product', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 5);
    await expect(addButton(page, 'Ethiopia Yirgacheffe')).toBeDisabled();
    await expect(addButton(page, 'Colombia Supremo')).toBeEnabled();
    await add(page, 'Colombia Supremo', 10);
    await expect(addButton(page, 'Colombia Supremo')).toBeDisabled();
    await expect(count(page)).toHaveText('Cart (15)');
  });

  test('increase and decrease buttons change quantity and totals', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    const line = cartLine(page, 'Sencha Green Tea');
    await incButton(page, 'Sencha Green Tea').click();
    await expect(qty(page, 'Sencha Green Tea')).toHaveText('2');
    await expect(line).toContainText('$24.00');
    await expect(count(page)).toHaveText('Cart (2)');
    await decButton(page, 'Sencha Green Tea').click();
    await expect(qty(page, 'Sencha Green Tea')).toHaveText('1');
    await expect(line).toContainText('$12.00');
    await expect(count(page)).toHaveText('Cart (1)');
  });

  test('decreasing quantity 1 removes the line', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    await add(page, 'Chamomile');
    await decButton(page, 'Sencha Green Tea').click();
    await expect(cartLine(page, 'Sencha Green Tea')).toHaveCount(0);
    await expect(cartLine(page, 'Chamomile')).toHaveCount(1);
    await expect(count(page)).toHaveText('Cart (1)');
    await decButton(page, 'Chamomile').click();
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(0);
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(count(page)).toHaveText('Cart (0)');
  });

  test('remove deletes only that product line, whole quantity', async ({ page }) => {
    await add(page, 'Sencha Green Tea', 3);
    await add(page, 'Chamomile', 2);
    await removeButton(page, 'Sencha Green Tea').click();
    await expect(cartLines(page).getByRole('listitem')).toHaveCount(1);
    await expect(cartLine(page, 'Chamomile')).toBeVisible();
    await expect(qty(page, 'Chamomile')).toHaveText('2');
    await expect(count(page)).toHaveText('Cart (2)');
    await expect(subtotal(page)).toHaveText('$16.00');
    // product can be added again
    await add(page, 'Sencha Green Tea');
    await expect(count(page)).toHaveText('Cart (3)');
  });

  test('cart survives reload, promo code does not', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await add(page, 'Chamomile');
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toBeVisible();
    await page.reload();
    await expect(count(page)).toHaveText('Cart (3)');
    await expect(qty(page, 'Colombia Supremo')).toHaveText('2');
    await expect(qty(page, 'Chamomile')).toHaveText('1');
    await expect(subtotal(page)).toHaveText('$38.00');
    await expect(discount(page)).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    await expect(promoStatus(page)).toHaveText('');
    await expect(total(page)).toHaveText('$43.00');
  });
});

test.describe('Totals', () => {
  test('single item: shipping charged', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('free shipping at exactly $50', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await expect(subtotal(page)).toHaveText('$50.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$50.00');
  });

  test('shipping still charged just below $50', async ({ page }) => {
    await add(page, 'House Espresso Blend');
    await add(page, 'Sencha Green Tea', 2);
    await expect(subtotal(page)).toHaveText('$49.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$54.00');
  });

  test('subtotal sums several lines; free shipping above $50', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await add(page, 'Chamomile');
    await expect(subtotal(page)).toHaveText('$53.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$53.00');
  });

  test('SAVE10 example: 3 x Ethiopia', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('promo code is case-insensitive', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'save10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('promo code mixed case', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SaVe10');
    await expect(discount(page)).toHaveText('-$5.40');
  });

  test('promo allowed at exactly $30.00', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$32.00');
  });

  test('promo rejected below $30.00', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await add(page, 'Sencha Green Tea');
    await expect(subtotal(page)).toHaveText('$27.00');
    await applyPromo(page, 'SAVE10');
    await expect(promoStatus(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$32.00');
  });

  test('promo rejected below $30.00 stays rejected when lowercase', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await decButton(page, 'Pour-Over Kettle').click();
    await add(page, 'Chamomile', 3);
    await expect(subtotal(page)).toHaveText('$24.00');
    await applyPromo(page, 'save10');
    await expect(promoStatus(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
  });

  test('invalid promo code', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'BOGUS');
    await expect(promoStatus(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$54.00');
    await applyPromo(page, 'SAVE20');
    await expect(promoStatus(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
  });

  test('invalid promo code on small cart is "Invalid", not threshold message', async ({ page }) => {
    await add(page, 'Chamomile');
    await applyPromo(page, 'NOPE');
    await expect(promoStatus(page)).toHaveText('Invalid promo code');
  });

  test('discount is lost when subtotal drops below $30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');
    await decButton(page, 'Colombia Supremo').click();
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$20.00');
  });

  test('discount follows subtotal changes while above threshold', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await add(page, 'Colombia Supremo');
    await expect(subtotal(page)).toHaveText('$45.00');
    await expect(discount(page)).toHaveText('-$4.50');
    await expect(total(page)).toHaveText('$45.50');
  });

  test('free shipping is based on subtotal after discount', async ({ page }) => {
    // 53.00 - 5.30 = 47.70 -> shipping charged
    await add(page, 'Pour-Over Kettle');
    await add(page, 'Chamomile');
    await expect(shipping(page)).toHaveText('Free');
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$5.30');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$52.70');
  });

  test('free shipping when discounted subtotal is still >= $50', async ({ page }) => {
    await add(page, 'Colombia Supremo', 4);
    await applyPromo(page, 'SAVE10');
    await expect(subtotal(page)).toHaveText('$60.00');
    await expect(discount(page)).toHaveText('-$6.00');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$54.00');
  });

  test('free shipping with discount on a mixed cart', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await add(page, 'Chamomile');
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$5.80');
    await expect(shipping(page)).toHaveText('Free');
    await expect(total(page)).toHaveText('$52.20');
  });
});

async function fillCheckout(page: Page, name: string, email: string, address: string) {
  await page.getByRole('textbox', { name: 'Name' }).fill(name);
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.getByRole('textbox', { name: 'Address' }).fill(address);
}

test.describe('Checkout', () => {
  test('opens with order total, back to cart returns to shop', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await page.getByRole('button', { name: 'Checkout' }).click();
    const region = page.getByRole('region', { name: 'Checkout' });
    await expect(region.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(region.getByText('Order total: $53.60')).toBeVisible();
    await expect(region.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(region.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(region.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await region.getByRole('button', { name: 'Back to cart' }).click();
    await expect(region).toBeHidden();
    await expect(page.getByRole('searchbox', { name: 'Search' })).toBeVisible();
    await expect(count(page)).toHaveText('Cart (3)');
  });

  test('empty form shows all required errors and does not place order', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();
    const region = page.getByRole('region', { name: 'Checkout' });
    await expect(region.getByText('Name is required')).toBeVisible();
    await expect(region.getByText('Email is required')).toBeVisible();
    await expect(region.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);
    await expect(count(page)).toHaveText('Cart (1)');
  });

  test('each field reports its own error', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    const region = page.getByRole('region', { name: 'Checkout' });

    await fillCheckout(page, '', 'a@b.co', '1 Main St');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(region.getByText('Name is required')).toBeVisible();
    await expect(region.getByText('Email is required')).toBeHidden();
    await expect(region.getByText('Enter a valid email address')).toBeHidden();
    await expect(region.getByText('Address is required')).toBeHidden();

    await fillCheckout(page, 'Ann', '', '1 Main St');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(region.getByText('Name is required')).toBeHidden();
    await expect(region.getByText('Email is required')).toBeVisible();
    await expect(region.getByText('Enter a valid email address')).toBeHidden();
    await expect(region.getByText('Address is required')).toBeHidden();

    await fillCheckout(page, 'Ann', 'a@b.co', '');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(region.getByText('Name is required')).toBeHidden();
    await expect(region.getByText('Email is required')).toBeHidden();
    await expect(region.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);
  });

  for (const bad of ['plain', 'a@b', 'a@b.', '@b.co', 'a@.co', 'a b@c.de', 'a@@b.co']) {
    test(`invalid email "${bad}" is rejected`, async ({ page }) => {
      await add(page, 'Colombia Supremo');
      await page.getByRole('button', { name: 'Checkout' }).click();
      await fillCheckout(page, 'Ann', bad, '1 Main St');
      await page.getByRole('button', { name: 'Place order' }).click();
      const region = page.getByRole('region', { name: 'Checkout' });
      await expect(region.getByText('Enter a valid email address')).toBeVisible();
      await expect(region.getByText('Email is required')).toBeHidden();
      await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);
    });
  }

  test('errors go away once data is corrected and order is placed', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();
    await fillCheckout(page, 'Ann', 'ann@example.com', '1 Main St');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeVisible();
  });

  test('successful order without promo', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByTestId('checkout-total')).toHaveText('$20.00');
    await fillCheckout(page, 'Ann Lee', 'ann.lee@example.com', '1 Main St');
    await page.getByRole('button', { name: 'Place order' }).click();
    const conf = page.getByRole('region', { name: 'Order confirmation' });
    await expect(conf.getByRole('heading', { name: 'Thank you, Ann Lee!' })).toBeVisible();
    await expect(conf.getByText('Order total: $20.00')).toBeVisible();
    await expect(conf.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
  });

  test('successful order with discount and shipping matches cart total', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(total(page)).toHaveText('$53.60');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckout(page, 'Bob', 'bob@mail.org', '2 Side Rd');
    await page.getByRole('button', { name: 'Place order' }).click();
    const conf = page.getByRole('region', { name: 'Order confirmation' });
    await expect(conf.getByRole('heading', { name: 'Thank you, Bob!' })).toBeVisible();
    await expect(conf.getByText('Order total: $53.60')).toBeVisible();
    await expect(conf.getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
  });

  test('successful order with free shipping', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByTestId('checkout-total')).toHaveText('$50.00');
    await fillCheckout(page, 'Cy', 'cy@x.io', 'Road 3');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('region', { name: 'Order confirmation' }).getByText('Order total: $50.00')).toBeVisible();
  });

  test('cart is empty after order, also after reload; continue shopping returns to shop', async ({ page }) => {
    await add(page, 'Chamomile', 2);
    await page.getByRole('button', { name: 'Checkout' }).click();
    await fillCheckout(page, 'Dee', 'dee@x.io', 'Road 4');
    await page.getByRole('button', { name: 'Place order' }).click();
    const conf = page.getByRole('region', { name: 'Order confirmation' });
    await expect(conf).toBeVisible();
    await conf.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(conf).toBeHidden();
    await expect(page.getByRole('searchbox', { name: 'Search' })).toBeVisible();
    await expect(count(page)).toHaveText('Cart (0)');
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(total(page)).toHaveText('$0.00');
    await page.reload();
    await expect(count(page)).toHaveText('Cart (0)');
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
  });
});
