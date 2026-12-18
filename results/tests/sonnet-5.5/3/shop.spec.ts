import { test, expect, Page } from '@playwright/test';

const PRODUCTS = [
  ['Ethiopia Yirgacheffe', 'Coffee', '$18.00'],
  ['Colombia Supremo', 'Coffee', '$15.00'],
  ['House Espresso Blend', 'Coffee', '$25.00'],
  ['Sencha Green Tea', 'Tea', '$12.00'],
  ['Earl Grey', 'Tea', '$9.50'],
  ['Chamomile', 'Tea', '$8.00'],
  ['Pour-Over Kettle', 'Gear', '$45.00'],
  ['Ceramic Dripper', 'Gear', '$22.00'],
];
const NAMES = PRODUCTS.map((p) => p[0]);

const card = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name, exact: true });
const cart = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
const line = (page: Page, name: string) =>
  cart(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name, exact: true });
const add = async (page: Page, name: string, times = 1) => {
  for (let i = 0; i < times; i++) await card(page, name).getByRole('button', { name: 'Add to cart' }).click();
};
const value = (page: Page, term: string) =>
  cart(page).locator('dt', { hasText: new RegExp(`^${term}$`) }).locator('xpath=following-sibling::dd[1]');
const noDiscount = async (page: Page) => {
  await expect(cart(page).getByTestId('discount')).toBeHidden();
  await expect(cart(page).locator('dt', { hasText: /^Discount$/ })).toBeHidden();
};
const names = async (page: Page) =>
  page.getByRole('list', { name: 'Products' }).getByRole('heading', { level: 3 }).allTextContents();
const applyPromo = async (page: Page, code: string) => {
  await cart(page).getByRole('textbox', { name: 'Promo code' }).fill(code);
  await cart(page).getByRole('button', { name: 'Apply' }).click();
};
const status = (page: Page) => cart(page).getByRole('status');
const header = (page: Page) => page.getByRole('banner');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/');
});

test.describe('catalog', () => {
  test('lists products in default order with category and price', async ({ page }) => {
    expect(await names(page)).toEqual(NAMES);
    for (const [name, category, price] of PRODUCTS) {
      const c = card(page, name);
      await expect(c.getByText(category, { exact: true })).toBeVisible();
      await expect(c.getByText(price, { exact: true })).toBeVisible();
      await expect(c.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('search is a case-insensitive substring match', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    await search.fill('tea');
    expect(await names(page)).toEqual(['Sencha Green Tea']);
    await search.fill('EARL');
    expect(await names(page)).toEqual(['Earl Grey']);
    await search.fill('o');
    expect(await names(page)).toEqual(NAMES.filter((n) => n.toLowerCase().includes('o')));
    await search.fill('r k');
    expect(await names(page)).toEqual(['Pour-Over Kettle']);
    await search.fill('kettle pour');
    expect(await names(page)).toEqual([]);
  });

  test('shows message when nothing matches', async ({ page }) => {
    await expect(page.getByText('No products found')).toBeHidden();
    await page.getByRole('searchbox', { name: 'Search' }).fill('zzzz');
    await expect(page.getByText('No products found')).toBeVisible();
    expect(await names(page)).toEqual([]);
    await page.getByRole('searchbox', { name: 'Search' }).fill('');
    await expect(page.getByText('No products found')).toBeHidden();
    expect(await names(page)).toEqual(NAMES);
  });

  for (const [cat, expected] of [
    ['Coffee', ['Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend']],
    ['Tea', ['Sencha Green Tea', 'Earl Grey', 'Chamomile']],
    ['Gear', ['Pour-Over Kettle', 'Ceramic Dripper']],
    ['All', NAMES],
  ] as [string, string[]][]) {
    test(`category filter: ${cat}`, async ({ page }) => {
      await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: cat });
      expect(await names(page)).toEqual(expected);
    });
  }

  test('sorting by price', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption({ label: 'Price: low to high' });
    expect(await names(page)).toEqual([
      'Chamomile', 'Earl Grey', 'Sencha Green Tea', 'Colombia Supremo', 'Ethiopia Yirgacheffe',
      'Ceramic Dripper', 'House Espresso Blend', 'Pour-Over Kettle',
    ]);
    await sort.selectOption({ label: 'Price: high to low' });
    expect(await names(page)).toEqual([
      'Pour-Over Kettle', 'House Espresso Blend', 'Ceramic Dripper', 'Ethiopia Yirgacheffe',
      'Colombia Supremo', 'Sencha Green Tea', 'Earl Grey', 'Chamomile',
    ]);
    await sort.selectOption({ label: 'Featured' });
    expect(await names(page)).toEqual(NAMES);
  });

  test('search, category and sort work together', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Coffee' });
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Price: low to high' });
    await page.getByRole('searchbox', { name: 'Search' }).fill('e');
    expect(await names(page)).toEqual(['Colombia Supremo', 'Ethiopia Yirgacheffe', 'House Espresso Blend']);
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Price: high to low' });
    expect(await names(page)).toEqual(['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);
    await page.getByRole('searchbox', { name: 'Search' }).fill('tea');
    await expect(page.getByText('No products found')).toBeVisible();
    await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Tea' });
    expect(await names(page)).toEqual(['Sencha Green Tea']);
  });

  test('out of stock product is marked and disabled', async ({ page }) => {
    const c = card(page, 'Earl Grey');
    await expect(c.getByText('Out of stock')).toBeVisible();
    await expect(c.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(card(page, 'Chamomile').getByText('Out of stock')).toHaveCount(0);
    await expect(card(page, 'Chamomile').getByRole('button', { name: 'Add to cart' })).toBeEnabled();
  });
});

test.describe('cart', () => {
  test('empty cart state', async ({ page }) => {
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(header(page)).toContainText('Cart (0)');
  });

  test('add to cart, quantity increments and header counts units', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(header(page)).toContainText('Cart (1)');
    await expect(cart(page).getByText('Your cart is empty')).toBeHidden();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeEnabled();
    const l = line(page, 'Colombia Supremo');
    await expect(l).toContainText('$15.00');
    await add(page, 'Colombia Supremo');
    await expect(l).toContainText('2');
    await expect(l).toContainText('$30.00');
    await add(page, 'Chamomile');
    await expect(header(page)).toContainText('Cart (3)');
    await expect(cart(page).getByRole('list', { name: 'Cart items' }).getByRole('listitem')).toHaveCount(2);
    await expect(line(page, 'Chamomile')).toContainText('$8.00');
  });

  test('line quantity and total are shown', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    const l = line(page, 'Ethiopia Yirgacheffe');
    await expect(l).toContainText('$54.00');
    await expect(l.getByText('3', { exact: true })).toBeVisible();
  });

  test('cannot add more than stock (Add button)', async ({ page }) => {
    await add(page, 'Pour-Over Kettle', 2); // stock 2
    await expect(card(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(cart(page).getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();
    await expect(header(page)).toContainText('Cart (2)');
    await expect(card(page, 'Ceramic Dripper').getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await cart(page).getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' }).click();
    await expect(card(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await expect(cart(page).getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeEnabled();
  });

  test('stock limit for each product with stock', async ({ page }) => {
    const stock: Record<string, number> = {
      'Ethiopia Yirgacheffe': 5, 'Colombia Supremo': 10, 'House Espresso Blend': 3,
      'Sencha Green Tea': 8, 'Chamomile': 6, 'Ceramic Dripper': 4,
    };
    for (const [name, n] of Object.entries(stock)) {
      const btn = card(page, name).getByRole('button', { name: 'Add to cart' });
      for (let i = 0; i < n - 1; i++) await btn.click();
      await expect(btn).toBeEnabled();
      await btn.click();
      await expect(btn).toBeDisabled();
      await expect(cart(page).getByRole('button', { name: `Increase quantity of ${name}` })).toBeDisabled();
      await expect(line(page, name)).toContainText(`${n}`);
    }
  });

  test('cannot exceed stock via the increase button', async ({ page }) => {
    await add(page, 'House Espresso Blend', 1);
    const inc = cart(page).getByRole('button', { name: 'Increase quantity of House Espresso Blend' });
    await inc.click();
    await expect(inc).toBeEnabled();
    await inc.click();
    await expect(inc).toBeDisabled();
    await expect(header(page)).toContainText('Cart (3)');
    await expect(card(page, 'House Espresso Blend').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });

  test('increase and decrease buttons change quantity and totals', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    const l = line(page, 'Sencha Green Tea');
    await cart(page).getByRole('button', { name: 'Increase quantity of Sencha Green Tea' }).click();
    await expect(l).toContainText('$24.00');
    await expect(header(page)).toContainText('Cart (2)');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(l).toContainText('$12.00');
    await expect(header(page)).toContainText('Cart (1)');
  });

  test('decreasing quantity 1 removes the line', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    await add(page, 'Chamomile');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toHaveCount(0);
    await expect(line(page, 'Chamomile')).toBeVisible();
    await expect(header(page)).toContainText('Cart (1)');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('remove deletes only that product line', async ({ page }) => {
    await add(page, 'Sencha Green Tea', 2);
    await add(page, 'Chamomile', 3);
    await cart(page).getByRole('button', { name: 'Remove Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toHaveCount(0);
    await expect(line(page, 'Chamomile')).toContainText('$24.00');
    await expect(header(page)).toContainText('Cart (3)');
    await expect(value(page, 'Subtotal')).toHaveText('$24.00');
    await expect(card(page, 'Sencha Green Tea').getByRole('button', { name: 'Add to cart' })).toBeEnabled();
  });

  test('cart survives reload, promo does not', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await add(page, 'Chamomile');
    await applyPromo(page, 'SAVE10');
    await expect(value(page, 'Discount')).toHaveText('-$4.40');
    await page.reload();
    await expect(header(page)).toContainText('Cart (3)');
    await expect(line(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
    await expect(line(page, 'Chamomile')).toContainText('$8.00');
    await expect(value(page, 'Subtotal')).toHaveText('$44.00');
    await noDiscount(page);
    await expect(value(page, 'Total')).toHaveText('$49.00');
    await expect(cart(page).getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    await expect(status(page)).toHaveText('');
  });
});

test.describe('totals', () => {
  test('single item: shipping $5', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(value(page, 'Subtotal')).toHaveText('$15.00');
    await noDiscount(page);
    await expect(value(page, 'Shipping')).toHaveText('$5.00');
    await expect(value(page, 'Total')).toHaveText('$20.00');
  });

  test('subtotal of $50 gives free shipping', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await expect(value(page, 'Subtotal')).toHaveText('$50.00');
    await expect(value(page, 'Shipping')).toHaveText('Free');
    await expect(value(page, 'Total')).toHaveText('$50.00');
  });

  test('subtotal just below $50 pays shipping', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2); // 36
    await add(page, 'Sencha Green Tea', 1); // 48
    await expect(value(page, 'Subtotal')).toHaveText('$48.00');
    await expect(value(page, 'Shipping')).toHaveText('$5.00');
    await expect(value(page, 'Total')).toHaveText('$53.00');
    await add(page, 'Chamomile'); // 56
    await expect(value(page, 'Shipping')).toHaveText('Free');
    await expect(value(page, 'Total')).toHaveText('$56.00');
  });

  test('shipping appears again when subtotal drops below 50', async ({ page }) => {
    await add(page, 'Pour-Over Kettle'); // 45
    await add(page, 'Chamomile'); // 53 free
    await expect(value(page, 'Shipping')).toHaveText('Free');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();
    await expect(value(page, 'Shipping')).toHaveText('$5.00');
    await expect(value(page, 'Total')).toHaveText('$50.00');
  });

  test('SAVE10 example: 3 x Ethiopia', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(status(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(value(page, 'Subtotal')).toHaveText('$54.00');
    await expect(value(page, 'Discount')).toHaveText('-$5.40');
    await expect(value(page, 'Shipping')).toHaveText('$5.00');
    await expect(value(page, 'Total')).toHaveText('$53.60');
  });

  test('promo code is case-insensitive', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await applyPromo(page, 'save10');
    await expect(status(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(value(page, 'Discount')).toHaveText('-$3.60');
    await expect(value(page, 'Total')).toHaveText('$37.40');
  });

  test('promo requires subtotal of $30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 1);
    await add(page, 'Chamomile', 1); // 23
    await applyPromo(page, 'SAVE10');
    await expect(status(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await noDiscount(page);
    await expect(value(page, 'Total')).toHaveText('$28.00');
  });

  test('promo applies at exactly $30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(status(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(value(page, 'Discount')).toHaveText('-$3.00');
    await expect(value(page, 'Total')).toHaveText('$32.00');
  });

  test('promo just below $30 is rejected', async ({ page }) => {
    await add(page, 'Chamomile', 2); // 16
    await add(page, 'Sencha Green Tea', 1); // 28
    await applyPromo(page, 'SAVE10');
    await expect(status(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await noDiscount(page);
    await expect(value(page, 'Total')).toHaveText('$33.00');
  });

  test('invalid promo code', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3); // 54, free shipping
    await applyPromo(page, 'BOGUS');
    await expect(status(page)).toHaveText('Invalid promo code');
    await noDiscount(page);
    await expect(value(page, 'Total')).toHaveText('$54.00');
  });

  test('discount is dropped when subtotal falls below $30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(value(page, 'Discount')).toHaveText('-$3.00');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Colombia Supremo' }).click();
    await expect(value(page, 'Subtotal')).toHaveText('$15.00');
    await noDiscount(page);
    await expect(value(page, 'Shipping')).toHaveText('$5.00');
    await expect(value(page, 'Total')).toHaveText('$20.00');
  });

  test('free shipping is decided on the subtotal after discount', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2); // 36
    await add(page, 'Chamomile', 2); // 52
    await expect(value(page, 'Subtotal')).toHaveText('$52.00');
    await expect(value(page, 'Shipping')).toHaveText('Free');
    await applyPromo(page, 'SAVE10'); // 46.80
    await expect(value(page, 'Discount')).toHaveText('-$5.20');
    await expect(value(page, 'Shipping')).toHaveText('$5.00');
    await expect(value(page, 'Total')).toHaveText('$51.80');
  });

  test('promo with free shipping after discount', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await add(page, 'Ceramic Dripper'); // 67
    await applyPromo(page, 'SAVE10');
    await expect(value(page, 'Discount')).toHaveText('-$6.70');
    await expect(value(page, 'Shipping')).toHaveText('Free');
    await expect(value(page, 'Total')).toHaveText('$60.30');
  });
});

test.describe('checkout', () => {
  const open = async (page: Page) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await cart(page).getByRole('button', { name: 'Checkout' }).click();
  };
  const checkout = (page: Page) => page.getByRole('region', { name: 'Checkout' });
  const confirmation = (page: Page) => page.getByRole('region', { name: 'Order confirmation' });
  const fill = async (page: Page, name: string, email: string, address: string) => {
    await checkout(page).getByRole('textbox', { name: 'Name' }).fill(name);
    await checkout(page).getByRole('textbox', { name: 'Email' }).fill(email);
    await checkout(page).getByRole('textbox', { name: 'Address' }).fill(address);
  };

  test('checkout page shows total and form', async ({ page }) => {
    await open(page);
    await expect(checkout(page).getByText('Order total: $53.60')).toBeVisible();
    await expect(checkout(page).getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(checkout(page).getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(checkout(page).getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(checkout(page).getByRole('button', { name: 'Place order' })).toBeVisible();
  });

  test('back to cart returns to the shop with cart intact', async ({ page }) => {
    await open(page);
    await checkout(page).getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkout(page)).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(header(page)).toContainText('Cart (3)');
    await expect(line(page, 'Ethiopia Yirgacheffe')).toBeVisible();
  });

  test('empty fields show required errors', async ({ page }) => {
    await open(page);
    await checkout(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkout(page).getByText('Name is required')).toBeVisible();
    await expect(checkout(page).getByText('Email is required')).toBeVisible();
    await expect(checkout(page).getByText('Address is required')).toBeVisible();
    await expect(confirmation(page)).toBeHidden();
    await expect(header(page)).toContainText('Cart (3)');
  });

  test('only the invalid field shows its error', async ({ page }) => {
    await open(page);
    await fill(page, 'Ann', 'ann@example.com', '');
    await checkout(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkout(page).getByText('Address is required')).toBeVisible();
    await expect(checkout(page).getByText('Name is required')).toBeHidden();
    await expect(checkout(page).getByText('Email is required')).toBeHidden();
    await expect(checkout(page).getByText('Enter a valid email address')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();

    await fill(page, '', 'ann@example.com', '1 Main St');
    await checkout(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkout(page).getByText('Name is required')).toBeVisible();
    await expect(checkout(page).getByText('Address is required')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();

    await fill(page, 'Ann', '', '1 Main St');
    await checkout(page).getByRole('button', { name: 'Place order' }).click();
    await expect(checkout(page).getByText('Email is required')).toBeVisible();
    await expect(checkout(page).getByText('Enter a valid email address')).toBeHidden();
    await expect(checkout(page).getByText('Name is required')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();
  });

  for (const bad of ['plainaddress', 'a@b', 'a@', '@b.com', 'a b@c.com', 'a@b.c om', 'a@@b.com']) {
    test(`invalid email "${bad}"`, async ({ page }) => {
      await open(page);
      await fill(page, 'Ann', bad, '1 Main St');
      await checkout(page).getByRole('button', { name: 'Place order' }).click();
      await expect(checkout(page).getByText('Enter a valid email address')).toBeVisible();
      await expect(checkout(page).getByText('Email is required')).toBeHidden();
      await expect(confirmation(page)).toBeHidden();
    });
  }

  test('successful order shows confirmation and empties cart', async ({ page }) => {
    await open(page);
    await fill(page, 'Ann Lee', 'ann@example.com', '1 Main St');
    await checkout(page).getByRole('button', { name: 'Place order' }).click();
    const conf = confirmation(page);
    await expect(conf.getByRole('heading', { name: 'Thank you, Ann Lee!' })).toBeVisible();
    await expect(conf.getByText('Order total: $53.60')).toBeVisible();
    await expect(conf.getByText(/Order number: BB-\d{5}$/)).toBeVisible();
    await expect(header(page)).toContainText('Cart (0)');
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();

    await conf.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(conf).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(header(page)).toContainText('Cart (0)');

    await page.reload();
    await expect(header(page)).toContainText('Cart (0)');
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
  });

  test('confirmation total with free shipping and no promo', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await cart(page).getByRole('button', { name: 'Checkout' }).click();
    await expect(checkout(page).getByText('Order total: $50.00')).toBeVisible();
    await fill(page, 'Bob', 'bob@mail.org', '2 Side Rd');
    await checkout(page).getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation(page).getByRole('heading', { name: 'Thank you, Bob!' })).toBeVisible();
    await expect(confirmation(page).getByText('Order total: $50.00')).toBeVisible();
    await expect(confirmation(page).getByText(/Order number: BB-\d{5}$/)).toBeVisible();
  });

  test('confirmation total with shipping for small order', async ({ page }) => {
    await add(page, 'Chamomile');
    await cart(page).getByRole('button', { name: 'Checkout' }).click();
    await expect(checkout(page).getByText('Order total: $13.00')).toBeVisible();
    await fill(page, 'Cy', 'cy@mail.org', '3 Road');
    await checkout(page).getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation(page).getByText('Order total: $13.00')).toBeVisible();
  });
});
