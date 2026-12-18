import { test, expect, Page } from '@playwright/test';

const FEATURED = [
  'Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend', 'Sencha Green Tea',
  'Earl Grey', 'Chamomile', 'Pour-Over Kettle', 'Ceramic Dripper',
];

const products = (page: Page) => page.getByRole('list', { name: 'Products' }).getByRole('listitem');
const product = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name, exact: true });
const addBtn = (page: Page, name: string) => product(page, name).getByRole('button', { name: 'Add to cart' });
const cart = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
const cartLines = (page: Page) => page.getByRole('list', { name: 'Cart items' }).getByRole('listitem');
const line = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name, exact: true });
const qty = (page: Page, name: string) => line(page, name).getByLabel(`Quantity of ${name}`, { exact: true });
const summary = (page: Page, term: string) =>
  cart(page).locator('dt').filter({ hasText: new RegExp(`^\\s*${term}\\s*$`) }).locator('xpath=following-sibling::dd[1]');
const cartCount = (page: Page) => page.getByRole('banner').getByText(/Cart \(\d+\)/);

async function expectNoDiscount(page: Page) {
  // Discount row must not be shown (it may exist in DOM but hidden)
  await expect(cart(page).getByRole('term').filter({ hasText: 'Discount' })).toHaveCount(0);
  await expect(cart(page).locator('dt').filter({ hasText: 'Discount' })).toBeHidden();
  await expect(summary(page, 'Discount')).toBeHidden();
}
async function add(page: Page, name: string, times = 1) {
  for (let i = 0; i < times; i++) await addBtn(page, name).click();
}
async function applyPromo(page: Page, code: string) {
  await page.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}
async function expectNames(page: Page, names: string[]) {
  await expect(products(page).getByRole('heading', { level: 3 })).toHaveText(names);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await page.reload();
});

test.describe('Catalog', () => {
  test('lists products in featured order with category and price', async ({ page }) => {
    await expectNames(page, FEATURED);
    const kettle = product(page, 'Pour-Over Kettle');
    await expect(kettle).toContainText('Gear');
    await expect(kettle).toContainText('$45.00');
    await expect(product(page, 'Earl Grey')).toContainText('$9.50');
    await expect(product(page, 'Earl Grey')).toContainText('Tea');
    await expect(product(page, 'Ethiopia Yirgacheffe')).toContainText('$18.00');
    await expect(product(page, 'Ethiopia Yirgacheffe')).toContainText('Coffee');
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('out of stock product is disabled', async ({ page }) => {
    await expect(product(page, 'Earl Grey')).toContainText('Out of stock');
    await expect(addBtn(page, 'Earl Grey')).toBeDisabled();
    await expect(product(page, 'Chamomile')).not.toContainText('Out of stock');
    await expect(addBtn(page, 'Chamomile')).toBeEnabled();
  });

  test('search is case-insensitive substring', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    await search.fill('TEA');
    await expectNames(page, ['Sencha Green Tea']);
    await search.fill('eR');
    await expectNames(page, ['Pour-Over Kettle', 'Ceramic Dripper']);
    await search.fill('xyz');
    await expect(products(page)).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();
    await search.fill('');
    await expectNames(page, FEATURED);
    await expect(page.getByText('No products found')).toBeHidden();
  });

  test('category filter', async ({ page }) => {
    const cat = page.getByRole('combobox', { name: 'Category' });
    await cat.selectOption('Coffee');
    await expectNames(page, FEATURED.slice(0, 3));
    await cat.selectOption('Tea');
    await expectNames(page, ['Sencha Green Tea', 'Earl Grey', 'Chamomile']);
    await cat.selectOption('Gear');
    await expectNames(page, ['Pour-Over Kettle', 'Ceramic Dripper']);
    await cat.selectOption('All');
    await expectNames(page, FEATURED);
  });

  test('sorting by price', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption('Price: low to high');
    await expectNames(page, ['Chamomile', 'Earl Grey', 'Sencha Green Tea', 'Colombia Supremo',
      'Ethiopia Yirgacheffe', 'Ceramic Dripper', 'House Espresso Blend', 'Pour-Over Kettle']);
    await sort.selectOption('Price: high to low');
    await expectNames(page, ['Pour-Over Kettle', 'House Espresso Blend', 'Ceramic Dripper',
      'Ethiopia Yirgacheffe', 'Colombia Supremo', 'Sencha Green Tea', 'Earl Grey', 'Chamomile']);
    await sort.selectOption('Featured');
    await expectNames(page, FEATURED);
  });

  test('search, category and sort combine', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Tea');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: low to high');
    await expectNames(page, ['Chamomile', 'Earl Grey', 'Sencha Green Tea']);
    await page.getByRole('searchbox', { name: 'Search' }).fill('GR');
    await expectNames(page, ['Earl Grey', 'Sencha Green Tea']);
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('Price: high to low');
    await expectNames(page, ['Sencha Green Tea', 'Earl Grey']);
    await page.getByRole('combobox', { name: 'Category' }).selectOption('All');
    await expectNames(page, ['Sencha Green Tea', 'Earl Grey']);
    await page.getByRole('searchbox', { name: 'Search' }).fill('o');
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
    await expectNames(page, ['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);
    await page.getByRole('searchbox', { name: 'Search' }).fill('grey');
    await expect(page.getByText('No products found')).toBeVisible();
  });
});

test.describe('Cart', () => {
  test('empty cart state', async ({ page }) => {
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(cartLines(page)).toHaveCount(0);
  });

  test('adding increments quantity and header counts units', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await expect(cart(page).getByText('Your cart is empty')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();
    await add(page, 'Colombia Supremo');
    await add(page, 'Chamomile');
    await expect(cartLines(page)).toHaveCount(2);
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(qty(page, 'Colombia Supremo')).toHaveText('2');
    await expect(line(page, 'Colombia Supremo')).toContainText('$30.00');
    await expect(qty(page, 'Chamomile')).toHaveText('1');
    await expect(line(page, 'Chamomile')).toContainText('$8.00');
    await expect(summary(page, 'Subtotal')).toHaveText('$38.00');
  });

  test('cannot exceed stock', async ({ page }) => {
    await add(page, 'Pour-Over Kettle', 2);
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();
    await expect(qty(page, 'Pour-Over Kettle')).toHaveText('2');
    await page.getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' }).click();
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeEnabled();
    await page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' }).click();
    await expect(qty(page, 'Pour-Over Kettle')).toHaveText('2');
    await expect(page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (2)');
  });

  test('stock limit via increase button for larger stock', async ({ page }) => {
    await add(page, 'House Espresso Blend');
    const inc = page.getByRole('button', { name: 'Increase quantity of House Espresso Blend' });
    await inc.click();
    await expect(qty(page, 'House Espresso Blend')).toHaveText('2');
    await expect(inc).toBeEnabled();
    await expect(addBtn(page, 'House Espresso Blend')).toBeEnabled();
    await inc.click();
    await expect(qty(page, 'House Espresso Blend')).toHaveText('3');
    await expect(inc).toBeDisabled();
    await expect(addBtn(page, 'House Espresso Blend')).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(line(page, 'House Espresso Blend')).toContainText('$75.00');
  });

  test('decrease, remove', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await add(page, 'Chamomile');
    await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(qty(page, 'Colombia Supremo')).toHaveText('1');
    await expect(line(page, 'Colombia Supremo')).toContainText('$15.00');
    await expect(cartCount(page)).toHaveText('Cart (2)');
    await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(line(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(cartLines(page)).toHaveCount(1);
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await add(page, 'Sencha Green Tea', 2);
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await page.getByRole('button', { name: 'Remove Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toHaveCount(0);
    await expect(line(page, 'Chamomile')).toBeVisible();
    await expect(qty(page, 'Chamomile')).toHaveText('1');
    await expect(cartCount(page)).toHaveText('Cart (1)');
    await page.getByRole('button', { name: 'Remove Chamomile' }).click();
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('cart persists after reload but promo does not', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await add(page, 'Chamomile');
    await applyPromo(page, 'SAVE10');
    await expect(summary(page, 'Discount')).toHaveText('-$4.40');
    await page.reload();
    await expect(cartCount(page)).toHaveText('Cart (3)');
    await expect(qty(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(line(page, 'Chamomile')).toBeVisible();
    await expect(summary(page, 'Subtotal')).toHaveText('$44.00');
    await expectNoDiscount(page);
    await expect(summary(page, 'Total')).toHaveText('$49.00');
  });
});

test.describe('Totals', () => {
  test('example 1: single item, shipping paid', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(summary(page, 'Subtotal')).toHaveText('$15.00');
    await expectNoDiscount(page);
    await expect(summary(page, 'Shipping')).toHaveText('$5.00');
    await expect(summary(page, 'Total')).toHaveText('$20.00');
  });

  test('example 2: free shipping at $50', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await expect(summary(page, 'Subtotal')).toHaveText('$50.00');
    await expect(summary(page, 'Shipping')).toHaveText('Free');
    await expect(summary(page, 'Total')).toHaveText('$50.00');
  });

  test('just under $50 pays shipping', async ({ page }) => {
    await add(page, 'Ceramic Dripper', 2); // 44
    await expect(summary(page, 'Shipping')).toHaveText('$5.00');
    await expect(summary(page, 'Total')).toHaveText('$49.00');
    await add(page, 'Chamomile'); // 52
    await expect(summary(page, 'Shipping')).toHaveText('Free');
    await expect(summary(page, 'Total')).toHaveText('$52.00');
  });

  test('example 3: SAVE10 with shipping', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(summary(page, 'Subtotal')).toHaveText('$54.00');
    await expect(summary(page, 'Discount')).toBeVisible();
    await expect(summary(page, 'Discount')).toHaveText('-$5.40');
    await expect(summary(page, 'Shipping')).toHaveText('$5.00');
    await expect(summary(page, 'Total')).toHaveText('$53.60');
  });

  test('lowercase promo works; free shipping after discount', async ({ page }) => {
    await add(page, 'Pour-Over Kettle', 2); // 90
    await applyPromo(page, 'save10');
    await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(summary(page, 'Discount')).toHaveText('-$9.00');
    await expect(summary(page, 'Shipping')).toHaveText('Free');
    await expect(summary(page, 'Total')).toHaveText('$81.00');
  });

  test('promo at exactly $30 applies', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2); // 30
    await applyPromo(page, 'SAVE10');
    await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(summary(page, 'Discount')).toHaveText('-$3.00');
    await expect(summary(page, 'Shipping')).toHaveText('$5.00');
    await expect(summary(page, 'Total')).toHaveText('$32.00');
  });

  test('promo below $30 is rejected', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe'); // 18
    await add(page, 'Chamomile'); // 26
    await applyPromo(page, 'SAVE10');
    await expect(cart(page).getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expectNoDiscount(page);
    await expect(summary(page, 'Total')).toHaveText('$31.00');
  });

  test('invalid promo code', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await applyPromo(page, 'SAVE20');
    await expect(cart(page).getByRole('status')).toHaveText('Invalid promo code');
    await expectNoDiscount(page);
    await expect(summary(page, 'Total')).toHaveText('$50.00');
  });

  test('discount removed when subtotal drops below $30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2); // 30
    await applyPromo(page, 'SAVE10');
    await expect(summary(page, 'Discount')).toHaveText('-$3.00');
    await page.getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(summary(page, 'Subtotal')).toHaveText('$15.00');
    await expectNoDiscount(page);
    await expect(summary(page, 'Total')).toHaveText('$20.00');
  });

  test('free shipping is based on subtotal after discount', async ({ page }) => {
    await add(page, 'Ceramic Dripper', 2); // 44
    await add(page, 'Chamomile'); // 52
    await expect(summary(page, 'Shipping')).toHaveText('Free');
    await applyPromo(page, 'SAVE10'); // 46.80
    await expect(summary(page, 'Discount')).toHaveText('-$5.20');
    await expect(summary(page, 'Shipping')).toHaveText('$5.00');
    await expect(summary(page, 'Total')).toHaveText('$51.80');
  });
});

test.describe('Checkout', () => {
  test('validation errors', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    const co = page.getByRole('region', { name: 'Checkout' });
    await expect(co.getByText('Order total: $20.00')).toBeVisible();
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Name is required')).toBeVisible();
    await expect(co.getByText('Email is required')).toBeVisible();
    await expect(co.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);

    await co.getByRole('textbox', { name: 'Name' }).fill('Ann');
    await co.getByRole('textbox', { name: 'Email' }).fill('ann@example');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Name is required')).toBeHidden();
    await expect(co.getByText('Email is required')).toBeHidden();
    await expect(co.getByText('Enter a valid email address')).toBeVisible();
    await expect(co.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);

    await co.getByRole('textbox', { name: 'Email' }).fill('annexample.com');
    await co.getByRole('textbox', { name: 'Address' }).fill('1 Main St');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Enter a valid email address')).toBeVisible();
    await expect(co.getByText('Address is required')).toBeHidden();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);

    await co.getByRole('textbox', { name: 'Name' }).fill('');
    await co.getByRole('textbox', { name: 'Email' }).fill('ann@example.com');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Name is required')).toBeVisible();
    await expect(co.getByText('Enter a valid email address')).toBeHidden();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);
    await expect(cartCount(page)).toHaveText('Cart (1)');
  });

  test('back to cart returns to shop', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByRole('region', { name: 'Checkout' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to cart' }).click();
    await expect(page.getByRole('region', { name: 'Checkout' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(line(page, 'Colombia Supremo')).toBeVisible();
  });

  test('successful order with discount', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await page.getByRole('button', { name: 'Checkout' }).click();
    const co = page.getByRole('region', { name: 'Checkout' });
    await expect(co.getByText('Order total: $53.60')).toBeVisible();
    await co.getByRole('textbox', { name: 'Name' }).fill('Ann Lee');
    await co.getByRole('textbox', { name: 'Email' }).fill('ann@example.com');
    await co.getByRole('textbox', { name: 'Address' }).fill('1 Main St');
    await co.getByRole('button', { name: 'Place order' }).click();
    const conf = page.getByRole('region', { name: 'Order confirmation' });
    await expect(conf.getByRole('heading', { name: 'Thank you, Ann Lee!' })).toBeVisible();
    await expect(conf.getByText('Order total: $53.60')).toBeVisible();
    await expect(conf).toContainText(/BB-\d{5}(?!\d)/);
    await expect(cartCount(page)).toHaveText('Cart (0)');
    await conf.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await page.reload();
    await expect(cartCount(page)).toHaveText('Cart (0)');
  });

  test('order total with free shipping', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await page.getByRole('button', { name: 'Checkout' }).click();
    const co = page.getByRole('region', { name: 'Checkout' });
    await expect(co.getByText('Order total: $50.00')).toBeVisible();
    await co.getByRole('textbox', { name: 'Name' }).fill('Bob');
    await co.getByRole('textbox', { name: 'Email' }).fill('bob@mail.org');
    await co.getByRole('textbox', { name: 'Address' }).fill('Somewhere');
    await co.getByRole('button', { name: 'Place order' }).click();
    const conf = page.getByRole('region', { name: 'Order confirmation' });
    await expect(conf.getByRole('heading', { name: 'Thank you, Bob!' })).toBeVisible();
    await expect(conf.getByText('Order total: $50.00')).toBeVisible();
  });
});
