import { test, expect, Page } from '@playwright/test';

const PRODUCTS = [
  { name: 'Ethiopia Yirgacheffe', cat: 'Coffee', price: '$18.00', stock: 5 },
  { name: 'Colombia Supremo', cat: 'Coffee', price: '$15.00', stock: 10 },
  { name: 'House Espresso Blend', cat: 'Coffee', price: '$25.00', stock: 3 },
  { name: 'Sencha Green Tea', cat: 'Tea', price: '$12.00', stock: 8 },
  { name: 'Earl Grey', cat: 'Tea', price: '$9.50', stock: 0 },
  { name: 'Chamomile', cat: 'Tea', price: '$8.00', stock: 6 },
  { name: 'Pour-Over Kettle', cat: 'Gear', price: '$45.00', stock: 2 },
  { name: 'Ceramic Dripper', cat: 'Gear', price: '$22.00', stock: 4 },
];
const NAMES = PRODUCTS.map((p) => p.name);

const products = (page: Page) => page.getByRole('list', { name: 'Products' });
const card = (page: Page, name: string) => products(page).getByRole('listitem', { name });
const cartItems = (page: Page) => page.getByRole('list', { name: 'Cart items' });
const line = (page: Page, name: string) => cartItems(page).getByRole('listitem', { name });
const cartPanel = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
const money = (page: Page, label: string) =>
  cartPanel(page).getByText(label, { exact: true }).locator('xpath=following-sibling::*[1]');
const discountRow = (page: Page) => cartPanel(page).getByText('Discount', { exact: true });
const emptyMsg = (page: Page) => page.getByText('Your cart is empty');

async function add(page: Page, name: string, times = 1) {
  for (let i = 0; i < times; i++) {
    await card(page, name).getByRole('button', { name: 'Add to cart' }).click();
  }
}
async function promo(page: Page, code: string) {
  await page.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}
async function listedNames(page: Page) {
  return (await products(page).getByRole('heading', { level: 3 }).allTextContents()).map((s) => s.trim());
}
const qty = (n: number) => new RegExp(`(^|\\s)${n}(\\s|$)`);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(products(page)).toBeVisible();
});

test.describe('Catalog', () => {
  test('lists all products in default order with category, price', async ({ page }) => {
    expect(await listedNames(page)).toEqual(NAMES);
    for (const p of PRODUCTS) {
      const c = card(page, p.name);
      await expect(c).toContainText(p.cat);
      await expect(c).toContainText(p.price);
      await expect(c.getByRole('button', { name: 'Add to cart' })).toBeVisible();
    }
  });

  test('out of stock product is marked and disabled, others enabled', async ({ page }) => {
    await expect(card(page, 'Earl Grey')).toContainText('Out of stock');
    await expect(card(page, 'Earl Grey').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    for (const p of PRODUCTS.filter((p) => p.stock > 0)) {
      await expect(card(page, p.name)).not.toContainText('Out of stock');
      await expect(card(page, p.name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    }
  });

  test('search is a case-insensitive substring match', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    await search.fill('espresso');
    expect(await listedNames(page)).toEqual(['House Espresso Blend']);
    await search.fill('GREEN');
    expect(await listedNames(page)).toEqual(['Sencha Green Tea']);
    await search.fill('er');
    expect(await listedNames(page)).toEqual(NAMES.filter((n) => n.toLowerCase().includes('er')));
    await search.fill('');
    expect(await listedNames(page)).toEqual(NAMES);
  });

  test('search with no match shows message', async ({ page }) => {
    await page.getByRole('searchbox', { name: 'Search' }).fill('zzzz');
    await expect(page.getByText('No products found')).toBeVisible();
    expect(await listedNames(page)).toEqual([]);
  });

  for (const cat of ['Coffee', 'Tea', 'Gear']) {
    test(`category filter ${cat}`, async ({ page }) => {
      await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: cat });
      expect(await listedNames(page)).toEqual(PRODUCTS.filter((p) => p.cat === cat).map((p) => p.name));
      await page.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'All' });
      expect(await listedNames(page)).toEqual(NAMES);
    });
  }

  test('sort by price low to high and high to low', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption({ label: 'Price: low to high' });
    const asc = await listedNames(page);
    expect(asc).toEqual([
      'Chamomile', 'Earl Grey', 'Sencha Green Tea', 'Colombia Supremo',
      'Ethiopia Yirgacheffe', 'Ceramic Dripper', 'House Espresso Blend', 'Pour-Over Kettle',
    ]);
    await sort.selectOption({ label: 'Price: high to low' });
    expect(await listedNames(page)).toEqual([...asc].reverse());
    await sort.selectOption({ label: 'Featured' });
    expect(await listedNames(page)).toEqual(NAMES);
  });

  test('search, category and sort work together', async ({ page }) => {
    const cat = page.getByRole('combobox', { name: 'Category' });
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    const search = page.getByRole('searchbox', { name: 'Search' });
    await cat.selectOption({ label: 'Coffee' });
    await sort.selectOption({ label: 'Price: high to low' });
    expect(await listedNames(page)).toEqual(['House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo']);
    await search.fill('IA');
    expect(await listedNames(page)).toEqual(['Ethiopia Yirgacheffe', 'Colombia Supremo']);
    await sort.selectOption({ label: 'Price: low to high' });
    expect(await listedNames(page)).toEqual(['Colombia Supremo', 'Ethiopia Yirgacheffe']);
    await cat.selectOption({ label: 'Tea' });
    await expect(page.getByText('No products found')).toBeVisible();
    await search.fill('a');
    expect(await listedNames(page)).toEqual(['Chamomile', 'Earl Grey', 'Sencha Green Tea']);
    await cat.selectOption({ label: 'Gear' });
    expect(await listedNames(page)).toEqual(['Ceramic Dripper']);
  });
});

test.describe('Cart', () => {
  test('empty cart state', async ({ page }) => {
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(emptyMsg(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(money(page, 'Total')).toHaveText('$0.00');
  });

  test('add to cart, quantity increments, header counts units', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(emptyMsg(page)).toBeHidden();
    await expect(line(page, 'Colombia Supremo')).toContainText('$15.00');
    await expect(line(page, 'Colombia Supremo')).toHaveText(qty(1));
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();

    await add(page, 'Colombia Supremo');
    await expect(line(page, 'Colombia Supremo')).toHaveText(qty(2));
    await expect(line(page, 'Colombia Supremo')).toContainText('$30.00');
    await expect(cartItems(page).getByRole('listitem')).toHaveCount(1);

    await add(page, 'Chamomile');
    await expect(cartItems(page).getByRole('listitem')).toHaveCount(2);
    await expect(page.getByRole('banner')).toContainText('Cart (3)');
  });

  test('increase and decrease buttons change quantity and line total', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    await page.getByRole('button', { name: 'Increase quantity of Sencha Green Tea' }).click();
    await page.getByRole('button', { name: 'Increase quantity of Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toHaveText(qty(3));
    await expect(line(page, 'Sencha Green Tea')).toContainText('$36.00');
    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    await page.getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toHaveText(qty(2));
    await expect(line(page, 'Sencha Green Tea')).toContainText('$24.00');
    await expect(page.getByRole('banner')).toContainText('Cart (2)');
  });

  test('decreasing quantity 1 removes the line', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    await add(page, 'Chamomile');
    await page.getByRole('button', { name: 'Decrease quantity of Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toHaveCount(0);
    await expect(line(page, 'Chamomile')).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
  });

  test('remove removes only that product line', async ({ page }) => {
    await add(page, 'Sencha Green Tea', 2);
    await add(page, 'Chamomile');
    await page.getByRole('button', { name: 'Remove Sencha Green Tea' }).click();
    await expect(line(page, 'Sencha Green Tea')).toHaveCount(0);
    await expect(line(page, 'Chamomile')).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await page.getByRole('button', { name: 'Remove Chamomile' }).click();
    await expect(emptyMsg(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
  });

  for (const p of PRODUCTS.filter((p) => p.stock > 0 && p.stock <= 5)) {
    test(`cannot exceed stock of ${p.name} (${p.stock})`, async ({ page }) => {
      await add(page, p.name, p.stock - 1);
      await expect(card(page, p.name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
      await expect(page.getByRole('button', { name: `Increase quantity of ${p.name}` })).toBeEnabled();
      await add(page, p.name);
      await expect(card(page, p.name).getByRole('button', { name: 'Add to cart' })).toBeDisabled();
      await expect(page.getByRole('button', { name: `Increase quantity of ${p.name}` })).toBeDisabled();
      await expect(line(page, p.name)).toHaveText(qty(p.stock));
      await expect(page.getByRole('banner')).toContainText(`Cart (${p.stock})`);
      await page.getByRole('button', { name: `Decrease quantity of ${p.name}` }).click();
      await expect(card(page, p.name).getByRole('button', { name: 'Add to cart' })).toBeEnabled();
      await expect(page.getByRole('button', { name: `Increase quantity of ${p.name}` })).toBeEnabled();
    });
  }

  test('stock limit is reached via the increase button too', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' }).click();
    await expect(line(page, 'Pour-Over Kettle')).toHaveText(qty(2));
    await expect(page.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();
    await expect(card(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });

  test('stock limit with larger stock (Colombia 10)', async ({ page }) => {
    await add(page, 'Colombia Supremo', 10);
    await expect(line(page, 'Colombia Supremo')).toHaveText(qty(10));
    await expect(card(page, 'Colombia Supremo').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Increase quantity of Colombia Supremo' })).toBeDisabled();
  });

  test('cart survives reload, promo does not', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await add(page, 'Chamomile');
    await promo(page, 'SAVE10');
    await expect(money(page, 'Discount')).toHaveText('-$4.40');
    await page.reload();
    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    await expect(line(page, 'Ethiopia Yirgacheffe')).toHaveText(qty(2));
    await expect(line(page, 'Chamomile')).toHaveText(qty(1));
    await expect(money(page, 'Subtotal')).toHaveText('$44.00');
    await expect(discountRow(page)).toBeHidden();
    await expect(page.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
    await expect(money(page, 'Total')).toHaveText('$49.00');
  });
});

test.describe('Totals', () => {
  test('example: single item, no promo', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await expect(money(page, 'Subtotal')).toHaveText('$15.00');
    await expect(discountRow(page)).toBeHidden();
    await expect(money(page, 'Shipping')).toHaveText('$5.00');
    await expect(money(page, 'Total')).toHaveText('$20.00');
  });

  test('example: subtotal exactly $50 has free shipping', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await expect(money(page, 'Subtotal')).toHaveText('$50.00');
    await expect(money(page, 'Shipping')).toHaveText('Free');
    await expect(money(page, 'Total')).toHaveText('$50.00');
  });

  test('subtotal $49 still pays shipping', async ({ page }) => {
    await add(page, 'Sencha Green Tea');
    await add(page, 'Ceramic Dripper');
    await add(page, 'Colombia Supremo');
    await expect(money(page, 'Subtotal')).toHaveText('$49.00');
    await expect(money(page, 'Shipping')).toHaveText('$5.00');
    await expect(money(page, 'Total')).toHaveText('$54.00');
  });

  test('example: 3 x Ethiopia with SAVE10', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await promo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(money(page, 'Subtotal')).toHaveText('$54.00');
    await expect(money(page, 'Discount')).toHaveText('-$5.40');
    await expect(money(page, 'Shipping')).toHaveText('$5.00');
    await expect(money(page, 'Total')).toHaveText('$53.60');
  });

  test('promo code is case-insensitive', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await promo(page, 'save10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(money(page, 'Discount')).toHaveText('-$3.60');
    await expect(money(page, 'Total')).toHaveText('$37.40');
  });

  test('promo rejected below $30 subtotal', async ({ page }) => {
    await add(page, 'Colombia Supremo', 1);
    await add(page, 'Sencha Green Tea', 1);
    await promo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discountRow(page)).toBeHidden();
    await expect(money(page, 'Total')).toHaveText('$32.00');
  });

  test('promo accepted at exactly $30 subtotal', async ({ page }) => {
    await add(page, 'Ceramic Dripper');
    await add(page, 'Chamomile');
    await expect(money(page, 'Subtotal')).toHaveText('$30.00');
    await promo(page, 'SAVE10');
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(money(page, 'Discount')).toHaveText('-$3.00');
    await expect(money(page, 'Total')).toHaveText('$32.00');
  });

  test('invalid promo code', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await promo(page, 'FOO');
    await expect(page.getByRole('status')).toHaveText('Invalid promo code');
    await expect(discountRow(page)).toBeHidden();
    await expect(money(page, 'Total')).toHaveText('$54.00');
  });

  test('invalid promo code on a small cart is invalid, not threshold', async ({ page }) => {
    await add(page, 'Chamomile');
    await promo(page, 'NOPE');
    await expect(page.getByRole('status')).toHaveText('Invalid promo code');
  });

  test('discount is dropped when subtotal falls below $30', async ({ page }) => {
    await add(page, 'Ceramic Dripper');
    await add(page, 'Chamomile');
    await promo(page, 'SAVE10');
    await expect(money(page, 'Discount')).toHaveText('-$3.00');
    await page.getByRole('button', { name: 'Remove Chamomile' }).click();
    await expect(money(page, 'Subtotal')).toHaveText('$22.00');
    await expect(discountRow(page)).toBeHidden();
    await expect(money(page, 'Shipping')).toHaveText('$5.00');
    await expect(money(page, 'Total')).toHaveText('$27.00');
  });

  test('discount is dropped when quantity decreases below $30', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await promo(page, 'SAVE10');
    await expect(money(page, 'Discount')).toHaveText('-$3.60');
    await page.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' }).click();
    await expect(discountRow(page)).toBeHidden();
    await expect(money(page, 'Total')).toHaveText('$23.00');
  });

  test('shipping is judged on subtotal after discount', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await expect(money(page, 'Shipping')).toHaveText('Free');
    await promo(page, 'SAVE10');
    await expect(money(page, 'Shipping')).toHaveText('$5.00');
  });

  test('free shipping with discount when after-discount subtotal >= $50', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await add(page, 'Ceramic Dripper');
    await promo(page, 'SAVE10');
    await expect(money(page, 'Subtotal')).toHaveText('$67.00');
    await expect(money(page, 'Discount')).toHaveText('-$6.70');
    await expect(money(page, 'Shipping')).toHaveText('Free');
    await expect(money(page, 'Total')).toHaveText('$60.30');
  });

  test('subtotal sums multiple lines', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe');
    await add(page, 'Sencha Green Tea', 2);
    await add(page, 'Chamomile');
    await expect(money(page, 'Subtotal')).toHaveText('$50.00');
    await expect(money(page, 'Shipping')).toHaveText('Free');
  });
});

test.describe('Checkout', () => {
  async function toCheckout(page: Page) {
    await add(page, 'Ethiopia Yirgacheffe');
    await page.getByRole('button', { name: 'Checkout' }).click();
    return page.getByRole('region', { name: 'Checkout' });
  }
  const fill = async (page: Page, name: string, email: string, address: string) => {
    await page.getByRole('textbox', { name: 'Name' }).fill(name);
    await page.getByRole('textbox', { name: 'Email' }).fill(email);
    await page.getByRole('textbox', { name: 'Address' }).fill(address);
  };
  const confirmation = (page: Page) => page.getByRole('region', { name: 'Order confirmation' });

  test('checkout page shows total and form', async ({ page }) => {
    const co = await toCheckout(page);
    await expect(co.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(co).toContainText('Order total: $23.00');
    await expect(co.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expect(co.getByRole('textbox', { name: 'Email' })).toBeVisible();
    await expect(co.getByRole('textbox', { name: 'Address' })).toBeVisible();
    await expect(co.getByRole('button', { name: 'Place order' })).toBeVisible();
  });

  test('back to cart returns to the shop', async ({ page }) => {
    const co = await toCheckout(page);
    await co.getByRole('button', { name: 'Back to cart' }).click();
    await expect(page.getByRole('region', { name: 'Checkout' })).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
    await expect(line(page, 'Ethiopia Yirgacheffe')).toBeVisible();
  });

  test('all empty fields show their own errors', async ({ page }) => {
    const co = await toCheckout(page);
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Name is required')).toBeVisible();
    await expect(co.getByText('Email is required')).toBeVisible();
    await expect(co.getByText('Address is required')).toBeVisible();
    await expect(co.getByText('Enter a valid email address')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();
  });

  test('only name missing', async ({ page }) => {
    const co = await toCheckout(page);
    await fill(page, '', 'a@b.co', '1 Main St');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Name is required')).toBeVisible();
    await expect(co.getByText('Email is required')).toBeHidden();
    await expect(co.getByText('Address is required')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();
  });

  test('only email missing', async ({ page }) => {
    const co = await toCheckout(page);
    await fill(page, 'Ann', '', '1 Main St');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Email is required')).toBeVisible();
    await expect(co.getByText('Name is required')).toBeHidden();
    await expect(co.getByText('Address is required')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();
  });

  test('only address missing', async ({ page }) => {
    const co = await toCheckout(page);
    await fill(page, 'Ann', 'a@b.co', '');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Address is required')).toBeVisible();
    await expect(co.getByText('Name is required')).toBeHidden();
    await expect(co.getByText('Email is required')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();
  });

  for (const bad of ['plain', 'a@b', 'a@', '@b.co', 'a b@c.de', 'a@b.']) {
    test(`invalid email "${bad}"`, async ({ page }) => {
      const co = await toCheckout(page);
      await fill(page, 'Ann', bad, '1 Main St');
      await co.getByRole('button', { name: 'Place order' }).click();
      await expect(co.getByText('Enter a valid email address')).toBeVisible();
      await expect(co.getByText('Email is required')).toBeHidden();
      await expect(confirmation(page)).toBeHidden();
    });
  }

  test('successful order shows confirmation and empties the cart', async ({ page }) => {
    const co = await toCheckout(page);
    await fill(page, 'Ann Lee', 'ann.lee@example.com', '1 Main St');
    await co.getByRole('button', { name: 'Place order' }).click();
    const conf = confirmation(page);
    await expect(conf.getByRole('heading', { name: 'Thank you, Ann Lee!' })).toBeVisible();
    await expect(conf).toContainText('Order total: $23.00');
    await expect(conf).toContainText(/Order number:\s*BB-\d{5}\b/);
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(emptyMsg(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();

    await conf.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation(page)).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
  });

  test('confirmation total includes discount and shipping', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await promo(page, 'SAVE10');
    await page.getByRole('button', { name: 'Checkout' }).click();
    const co = page.getByRole('region', { name: 'Checkout' });
    await expect(co).toContainText('Order total: $53.60');
    await fill(page, 'Bob', 'bob@mail.org', '2 Side Rd');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation(page)).toContainText('Order total: $53.60');
    await expect(page.getByRole('heading', { name: 'Thank you, Bob!' })).toBeVisible();
  });

  test('confirmation total with free shipping', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByRole('region', { name: 'Checkout' })).toContainText('Order total: $50.00');
    await fill(page, 'Cy', 'cy@x.io', 'Somewhere');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation(page)).toContainText('Order total: $50.00');
  });

  test('errors can be fixed and order placed afterwards', async ({ page }) => {
    const co = await toCheckout(page);
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(co.getByText('Name is required')).toBeVisible();
    await fill(page, 'Dee', 'dee@x.io', 'Addr 1');
    await co.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('heading', { name: 'Thank you, Dee!' })).toBeVisible();
  });
});
