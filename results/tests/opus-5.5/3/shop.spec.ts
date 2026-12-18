import { test, expect, Page } from '@playwright/test';

const ALL = [
  'Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend', 'Sencha Green Tea',
  'Earl Grey', 'Chamomile', 'Pour-Over Kettle', 'Ceramic Dripper',
];

const products = (page: Page) => page.getByRole('list', { name: 'Products' }).getByRole('listitem');
const product = (page: Page, n: string) => page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name: n, exact: true });
const addBtn = (page: Page, n: string) => product(page, n).getByRole('button', { name: 'Add to cart' });
async function add(page: Page, n: string, times = 1) {
  for (let i = 0; i < times; i++) await addBtn(page, n).click();
}
const cart = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
const line = (page: Page, n: string) => cart(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name: n, exact: true });
const lines = (page: Page) => cart(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem');
const total = (page: Page, label: string) =>
  cart(page).getByRole('term').filter({ hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::*[1]');
const cartCount = (page: Page) => page.getByRole('banner').getByText(/Cart \(\d+\)/);
async function applyPromo(page: Page, code: string) {
  await cart(page).getByRole('textbox', { name: 'Promo code' }).fill(code);
  await cart(page).getByRole('button', { name: 'Apply' }).click();
}
const status = (page: Page) => cart(page).getByRole('status');
const headings = (page: Page) => products(page).getByRole('heading');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Catalog', () => {
  test('lists all products in featured order with details', async ({ page }) => {
    await expect(headings(page)).toHaveText(ALL);
    const eth = product(page, 'Ethiopia Yirgacheffe');
    await expect(eth).toContainText('Coffee');
    await expect(eth).toContainText('$18.00');
    await expect(eth.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await expect(product(page, 'Earl Grey')).toContainText('$9.50');
    await expect(product(page, 'Pour-Over Kettle')).toContainText('Gear');
    await expect(product(page, 'Pour-Over Kettle')).toContainText('$45.00');
    await expect(product(page, 'Chamomile')).toContainText('Tea');
    await expect(product(page, 'Chamomile')).toContainText('$8.00');
  });

  test('out of stock product', async ({ page }) => {
    await expect(product(page, 'Earl Grey')).toContainText('Out of stock');
    await expect(addBtn(page, 'Earl Grey')).toBeDisabled();
    for (const n of ALL.filter((x) => x !== 'Earl Grey')) {
      await expect(product(page, n)).not.toContainText('Out of stock');
      await expect(addBtn(page, n)).toBeEnabled();
    }
  });

  test('search is case-insensitive substring', async ({ page }) => {
    const s = page.getByRole('searchbox', { name: 'Search' });
    await s.fill('TEA');
    await expect(headings(page)).toHaveText(['Sencha Green Tea']);
    await s.fill('er');
    await expect(headings(page)).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);
    await s.fill('grey');
    await expect(headings(page)).toHaveText(['Earl Grey']);
    await s.fill('');
    await expect(headings(page)).toHaveText(ALL);
  });

  test('no products found', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search' }).fill('xyzzy');
    await expect(page.getByText('No products found')).toBeVisible();
    await expect(products(page)).toHaveCount(0);
  });

  test('category filter', async ({ page }) => {
    const cat = page.getByRole('combobox', { name: 'Category' });
    await cat.selectOption('Coffee');
    await expect(headings(page)).toHaveText(ALL.slice(0, 3));
    await cat.selectOption('Tea');
    await expect(headings(page)).toHaveText(ALL.slice(3, 6));
    await cat.selectOption('Gear');
    await expect(headings(page)).toHaveText(ALL.slice(6));
    await cat.selectOption('All');
    await expect(headings(page)).toHaveText(ALL);
  });

  test('sorting', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption('Price: low to high');
    await expect(headings(page)).toHaveText([
      'Chamomile', 'Earl Grey', 'Sencha Green Tea', 'Colombia Supremo', 'Ethiopia Yirgacheffe',
      'Ceramic Dripper', 'House Espresso Blend', 'Pour-Over Kettle',
    ]);
    await sort.selectOption('Price: high to low');
    await expect(headings(page)).toHaveText([
      'Pour-Over Kettle', 'House Espresso Blend', 'Ceramic Dripper', 'Ethiopia Yirgacheffe',
      'Colombia Supremo', 'Sencha Green Tea', 'Earl Grey', 'Chamomile',
    ]);
    await sort.selectOption('Featured');
    await expect(headings(page)).toHaveText(ALL);
  });

  test('search, category and sort combine', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: high to low');
    await expect(headings(page)).toHaveText(['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);
    await page.getByRole('searchbox', { name: 'Search' }).fill('s');
    await expect(headings(page)).toHaveText(['House Espresso Blend', 'Colombia Supremo']);
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: low to high');
    await expect(headings(page)).toHaveText(['Colombia Supremo', 'House Espresso Blend']);
    await page.getByRole('combobox', { name: 'Category' }).selectOption('All');
    await expect(headings(page)).toHaveText(['Sencha Green Tea', 'Colombia Supremo', 'House Espresso Blend']);
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Tea');
    await expect(headings(page)).toHaveText(['Sencha Green Tea']);
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Gear');
    await expect(page.getByText('No products found')).toBeVisible();
  });
});

test.describe('Cart', () => {
  test('empty cart', async ({ page }) => {
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('adding increments quantity and header counts units', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(lines(page)).toHaveCount(1);
    await expect(line(page, 'Colombia Supremo').getByText('1', { exact: true })).toBeVisible();
    await expect(line(page, 'Colombia Supremo')).toContainText('$15.00');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cart(page).getByText('Your cart is empty')).toBeHidden();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeEnabled();

    await add(page, 'Colombia Supremo');
    await expect(lines(page)).toHaveCount(1);
    await expect(line(page, 'Colombia Supremo').getByText('2', { exact: true })).toBeVisible();
    await expect(line(page, 'Colombia Supremo')).toContainText('$30.00');
    await add(page, 'Chamomile');
    await expect(lines(page)).toHaveCount(2);
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(line(page, 'Chamomile')).toContainText('$8.00');
  });

  test('line shows quantity and line total', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    const l = line(page, 'Ethiopia Yirgacheffe');
    await expect(l).toContainText('Ethiopia Yirgacheffe');
    await expect(l).toContainText('$54.00');
    await expect(l.getByText('3', { exact: true })).toBeVisible();
    await expect(l.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(l.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(l.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })).toBeVisible();
  });

  test('stock limit disables add and increase', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    const inc = cart(page).getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' });
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeEnabled();
    await expect(inc).toBeEnabled();
    await inc.click();
    await expect(line(page, 'Pour-Over Kettle').getByText('2', { exact: true })).toBeVisible();
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(inc).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' }).click();
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeEnabled();
    await expect(inc).toBeEnabled();
  });

  test('stock limit via add to cart (House Espresso, 3)', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await expect(addBtn(page, 'House Espresso Blend')).toBeEnabled();
    await add(page, 'House Espresso Blend');
    await expect(addBtn(page, 'House Espresso Blend')).toBeDisabled();
    await expect(cart(page).getByRole('button', { name: 'Increase quantity of House Espresso Blend' })).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(line(page, 'House Espresso Blend')).toContainText('$75.00');
    await expect(addBtn(page, 'Ethiopia Yirgacheffe')).toBeEnabled();
  });

  test('stock limit for Ethiopia (5)', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 4);
    await expect(addBtn(page, 'Ethiopia Yirgacheffe')).toBeEnabled();
    await add(page, 'Ethiopia Yirgacheffe');
    await expect(addBtn(page, 'Ethiopia Yirgacheffe')).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (5)');
  });

  test('increase and decrease', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    await cart(page).getByRole('button', { name: 'Increase quantity of Sencha Green Tea' }).click();
    await cart(page).getByRole('button', { name: 'Increase quantity of Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toContainText('$36.00');
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toContainText('$24.00');
    await expect(cartCount(page)).toHaveText('Cart (2)');
  });

  test('decreasing quantity 1 removes line', async ({ page }) => {
    await add(page, 'Chamomile');
    await add(page, 'Colombia Supremo');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();
    await expect(line(page, 'Chamomile')).toHaveCount(0);
    await expect(lines(page)).toHaveCount(1);
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(lines(page)).toHaveCount(0);
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('remove removes only that line', async ({ page }) => {
    await add(page, 'Chamomile', 2);
    await add(page, 'Colombia Supremo');
    await add(page, 'Ceramic Dripper');
    await cart(page).getByRole('button', { name: 'Remove Chamomile' }).click();
    await expect(line(page, 'Chamomile')).toHaveCount(0);
    await expect(lines(page)).toHaveCount(2);
    await expect(line(page, 'Colombia Supremo')).toBeVisible();
    await expect(line(page, 'Ceramic Dripper')).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await expect(total(page, 'Subtotal')).toHaveText('$37.00');
  });

  test('cart survives reload, promo does not', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await add(page, 'Chamomile');
    await applyPromo(page, 'SAVE10');
    await expect(total(page, 'Discount')).toHaveText('-$4.40');
    await page.reload();
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(line(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
    await expect(line(page, 'Chamomile')).toContainText('$8.00');
    await expect(total(page, 'Subtotal')).toHaveText('$44.00');
    await expect(total(page, 'Discount')).toHaveCount(0);
    await expect(total(page, 'Total')).toHaveText('$49.00');
  });
});

test.describe('Totals', () => {
  test('example 1: Colombia x1', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(total(page, 'Subtotal')).toHaveText('$15.00');
    await expect(total(page, 'Discount')).toHaveCount(0);
    await expect(total(page, 'Shipping')).toHaveText('$5.00');
    await expect(total(page, 'Total')).toHaveText('$20.00');
  });

  test('example 2: espresso x2 free shipping', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await expect(total(page, 'Subtotal')).toHaveText('$50.00');
    await expect(total(page, 'Shipping')).toHaveText('Free');
    await expect(total(page, 'Total')).toHaveText('$50.00');
  });

  test('shipping applies below 50 and subtotal sums lines', async ({ page }) => {
    await add(page, 'Sencha Green Tea', 3); // 36
    await add(page, 'Chamomile'); // 44
    await expect(total(page, 'Subtotal')).toHaveText('$44.00');
    await expect(total(page, 'Shipping')).toHaveText('$5.00');
    await expect(total(page, 'Total')).toHaveText('$49.00');
  });

  test('example 3: Ethiopia x3 with SAVE10', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(status(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(total(page, 'Subtotal')).toHaveText('$54.00');
    await expect(total(page, 'Discount')).toHaveText('-$5.40');
    await expect(total(page, 'Shipping')).toHaveText('$5.00');
    await expect(total(page, 'Total')).toHaveText('$53.60');
  });

  test('promo lowercase works; free shipping after discount >= 50', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await add(page, 'Ceramic Dripper'); // 67 -> 60.30
    await applyPromo(page, 'save10');
    await expect(status(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(total(page, 'Discount')).toHaveText('-$6.70');
    await expect(total(page, 'Shipping')).toHaveText('Free');
    await expect(total(page, 'Total')).toHaveText('$60.30');
  });

  test('discount drops subtotal below 50 -> shipping charged', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3); // 54 -> 48.60
    await expect(total(page, 'Shipping')).toHaveText('Free');
    await expect(total(page, 'Total')).toHaveText('$54.00');
    await applyPromo(page, 'SAVE10');
    await expect(total(page, 'Shipping')).toHaveText('$5.00');
    await expect(total(page, 'Total')).toHaveText('$53.60');
  });

  test('promo at exactly $30.00 is accepted', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(status(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(total(page, 'Discount')).toHaveText('-$3.00');
    await expect(total(page, 'Total')).toHaveText('$32.00');
  });

  test('promo below $30 rejected ($22)', async ({ page }) => {
    await add(page, 'Ceramic Dripper');
    await applyPromo(page, 'SAVE10');
    await expect(status(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(total(page, 'Discount')).toHaveCount(0);
    await expect(total(page, 'Total')).toHaveText('$27.00');
  });

  test('promo just below $30 rejected ($28)', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    await add(page, 'Chamomile', 2); // 28
    await expect(total(page, 'Subtotal')).toHaveText('$28.00');
    await applyPromo(page, 'save10');
    await expect(status(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(total(page, 'Discount')).toHaveCount(0);
    await expect(total(page, 'Total')).toHaveText('$33.00');
  });

  test('invalid promo code', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await applyPromo(page, 'SAVE20');
    await expect(status(page)).toHaveText('Invalid promo code');
    await expect(total(page, 'Discount')).toHaveCount(0);
    await expect(total(page, 'Total')).toHaveText('$50.00');
  });

  test('discount removed when subtotal drops below 30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(total(page, 'Discount')).toHaveText('-$3.00');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(total(page, 'Subtotal')).toHaveText('$15.00');
    await expect(total(page, 'Discount')).toHaveCount(0);
    await expect(total(page, 'Total')).toHaveText('$20.00');
  });

  test('discount recalculates on cart change', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2); // 36
    await applyPromo(page, 'SAVE10');
    await expect(total(page, 'Discount')).toHaveText('-$3.60');
    await expect(total(page, 'Total')).toHaveText('$37.40');
    await add(page, 'Chamomile');
    await expect(total(page, 'Subtotal')).toHaveText('$44.00');
    await expect(total(page, 'Discount')).toHaveText('-$4.40');
    await expect(total(page, 'Total')).toHaveText('$44.60');
  });
});

test.describe('Checkout', () => {
  const checkoutRegion = (page: Page) => page.getByRole('region', { name: 'Checkout' });
  const confirmation = (page: Page) => page.getByRole('region', { name: 'Order confirmation' });

  async function openCheckout(page: Page) {
    await cart(page).getByRole('button', { name: 'Checkout' }).click();
    await expect(checkoutRegion(page)).toBeVisible();
  }

  async function fill(page: Page, name: string, email: string, address: string) {
    const r = checkoutRegion(page);
    await r.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
    await r.getByRole('textbox', { name: 'Email' }).fill(email);
    await r.getByRole('textbox', { name: 'Address' }).fill(address);
    await r.getByRole('button', { name: 'Place order' }).click();
  }

  test('shows order total and back to cart', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await openCheckout(page);
    const r = checkoutRegion(page);
    await expect(r).toContainText('Order total: $53.60');
    await expect(r.getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
    await expect(r.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(r.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await r.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkoutRegion(page)).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(cartCount(page)).toHaveText('Cart (3)');
  });

  test('empty form shows all errors', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await openCheckout(page);
    const r = checkoutRegion(page);
    await expect(r.getByText('Name is required')).toHaveCount(0);
    await r.getByRole('button', { name: 'Place order' }).click();
    await expect(r.getByText('Name is required')).toBeVisible();
    await expect(r.getByText('Email is required')).toBeVisible();
    await expect(r.getByText('Address is required')).toBeVisible();
    await expect(confirmation(page)).toHaveCount(0);
    await expect(cartCount(page)).toHaveText('Cart (1)');
  });

  test('individual field errors', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await openCheckout(page);
    const r = checkoutRegion(page);
    await fill(page, 'Ann', 'ann@example.com', '');
    await expect(r.getByText('Address is required')).toBeVisible();
    await expect(r.getByText('Name is required')).toHaveCount(0);
    await expect(r.getByText('Email is required')).toHaveCount(0);
    await expect(r.getByText('Enter a valid email address')).toHaveCount(0);
    await expect(confirmation(page)).toHaveCount(0);

    await fill(page, '', 'ann@example.com', '1 Main St');
    await expect(r.getByText('Name is required')).toBeVisible();
    await expect(r.getByText('Address is required')).toHaveCount(0);
    await expect(confirmation(page)).toHaveCount(0);

    await fill(page, 'Ann', '', '1 Main St');
    await expect(r.getByText('Email is required')).toBeVisible();
    await expect(r.getByText('Name is required')).toHaveCount(0);
    await expect(confirmation(page)).toHaveCount(0);
    await expect(cartCount(page)).toHaveText('Cart (1)');
  });

  for (const bad of ['annexample.com', 'ann@example', 'ann@.com', '@example.com', 'ann @example.com', 'ann@example.']) {
    test(`invalid email "${bad}"`, async ({ page }) => {
      await add(page, 'Colombia Supremo');
      await openCheckout(page);
      const r = checkoutRegion(page);
      await fill(page, 'Ann', bad, '1 Main St');
      await expect(r.getByText('Enter a valid email address')).toBeVisible();
      await expect(r.getByText('Email is required')).toHaveCount(0);
      await expect(confirmation(page)).toHaveCount(0);
      await expect(cartCount(page)).toHaveText('Cart (1)');
    });
  }

  test('valid order shows confirmation and empties cart', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await openCheckout(page);
    await fill(page, 'Ann Smith', 'ann@example.com', '1 Main St');
    const conf = confirmation(page);
    await expect(conf.getByRole('heading', { name: 'Thank you, Ann Smith!' })).toBeVisible();
    await expect(conf).toContainText('Order total: $53.60');
    await expect(conf).toContainText(/Order number: BB-\d{5}(?!\d)/);
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await conf.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(conf).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(lines(page)).toHaveCount(0);
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await page.reload();
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await expect(lines(page)).toHaveCount(0);
  });

  test('order total with free shipping', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await openCheckout(page);
    await expect(checkoutRegion(page)).toContainText('Order total: $50.00');
    await fill(page, 'Bob', 'bob@shop.io', '2 Side St');
    const conf = confirmation(page);
    await expect(conf.getByRole('heading', { name: 'Thank you, Bob!' })).toBeVisible();
    await expect(conf).toContainText('Order total: $50.00');
  });

  test('order total with shipping, no promo', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await openCheckout(page);
    await expect(checkoutRegion(page)).toContainText('Order total: $20.00');
    await fill(page, 'Cy', 'cy@x.org', 'Road 3');
    await expect(confirmation(page)).toContainText('Order total: $20.00');
  });
});
