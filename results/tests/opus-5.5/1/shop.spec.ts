import { test, expect, Page } from '@playwright/test';

const ALL = [
  'Ethiopia Yirgacheffe', 'Colombia Supremo', 'House Espresso Blend', 'Sencha Green Tea',
  'Earl Grey', 'Chamomile', 'Pour-Over Kettle', 'Ceramic Dripper',
];

const products = (page: Page) => page.getByRole('list', { name: 'Products' });
const productCards = (page: Page) => products(page).getByRole('listitem');
const card = (page: Page, name: string) => products(page).getByRole('listitem', { name, exact: true });
const addBtn = (page: Page, name: string) => card(page, name).getByRole('button', { name: 'Add to cart' });
const cartLines = (page: Page) => page.getByRole('list', { name: 'Cart items' }).getByRole('listitem');
const cartLine = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name, exact: true });
const qty = (page: Page, name: string) => page.getByLabel(`Quantity of ${name}`, { exact: true });
const inc = (page: Page, name: string) => page.getByRole('button', { name: `Increase quantity of ${name}`, exact: true });
const dec = (page: Page, name: string) => page.getByRole('button', { name: `Decrease quantity of ${name}`, exact: true });
const badge = (page: Page) => page.getByTestId('cart-count');
const subtotal = (page: Page) => page.getByTestId('subtotal');
const discount = (page: Page) => page.getByTestId('discount');
const shipping = (page: Page) => page.getByTestId('shipping');
const total = (page: Page) => page.getByTestId('total');
const checkoutBtn = (page: Page) => page.getByRole('button', { name: 'Checkout', exact: true });

async function add(page: Page, name: string, times = 1) {
  for (let i = 0; i < times; i++) await addBtn(page, name).click();
}
async function applyPromo(page: Page, code: string) {
  await page.getByRole('textbox', { name: 'Promo code' }).fill(code);
  await page.getByRole('button', { name: 'Apply' }).click();
}
const promoMsg = (page: Page) => page.getByRole('complementary', { name: 'Cart' }).getByRole('status');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Catalog', () => {
  test('shows all products in featured order with category and price', async ({ page }) => {
    await expect(productCards(page)).toHaveCount(8);
    await expect(productCards(page).getByRole('heading')).toHaveText(ALL);
    await expect(card(page, 'Earl Grey')).toContainText('Tea');
    await expect(card(page, 'Earl Grey')).toContainText('$9.50');
    await expect(card(page, 'Pour-Over Kettle')).toContainText('Gear');
    await expect(card(page, 'Pour-Over Kettle')).toContainText('$45.00');
  });

  test('out of stock product is marked and cannot be added', async ({ page }) => {
    await expect(card(page, 'Earl Grey')).toContainText('Out of stock');
    await expect(addBtn(page, 'Earl Grey')).toBeDisabled();
    await expect(card(page, 'Chamomile')).not.toContainText('Out of stock');
    await expect(addBtn(page, 'Chamomile')).toBeEnabled();
  });

  test('search is case-insensitive substring', async ({ page }) => {
    const search = page.getByRole('searchbox', { name: 'Search' });
    await search.fill('GREY');
    await expect(productCards(page).getByRole('heading')).toHaveText(['Earl Grey']);
    await search.fill('ea');
    await expect(productCards(page).getByRole('heading')).toHaveText(['Sencha Green Tea', 'Earl Grey']);
    await search.fill('colombia');
    await expect(productCards(page).getByRole('heading')).toHaveText(['Colombia Supremo']);
  });

  test('no results message', async ({ page }) => {
    await expect(page.getByText('No products found')).toBeHidden();
    await page.getByRole('searchbox', { name: 'Search' }).fill('zzz');
    await expect(productCards(page)).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();
  });

  test('category filter', async ({ page }) => {
    const cat = page.getByRole('combobox', { name: 'Category' });
    await cat.selectOption('Tea');
    await expect(productCards(page).getByRole('heading')).toHaveText(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);
    await cat.selectOption('Gear');
    await expect(productCards(page).getByRole('heading')).toHaveText(['Pour-Over Kettle', 'Ceramic Dripper']);
    await cat.selectOption('All');
    await expect(productCards(page)).toHaveCount(8);
  });

  test('sort by price both directions', async ({ page }) => {
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption({ label: 'Price: low to high' });
    await expect(productCards(page).getByRole('heading')).toHaveText([
      'Chamomile', 'Earl Grey', 'Sencha Green Tea', 'Colombia Supremo', 'Ethiopia Yirgacheffe',
      'Ceramic Dripper', 'House Espresso Blend', 'Pour-Over Kettle',
    ]);
    await sort.selectOption({ label: 'Price: high to low' });
    await expect(productCards(page).getByRole('heading')).toHaveText([
      'Pour-Over Kettle', 'House Espresso Blend', 'Ceramic Dripper', 'Ethiopia Yirgacheffe',
      'Colombia Supremo', 'Sencha Green Tea', 'Earl Grey', 'Chamomile',
    ]);
    await sort.selectOption({ label: 'Featured' });
    await expect(productCards(page).getByRole('heading')).toHaveText(ALL);
  });

  test('search, category and sort combine', async ({ page }) => {
    await page.getByRole('combobox', { name: 'Category' }).selectOption('Coffee');
    await page.getByRole('searchbox', { name: 'Search' }).fill('e');
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption({ label: 'Price: high to low' });
    await expect(productCards(page).getByRole('heading')).toHaveText([
      'House Espresso Blend', 'Ethiopia Yirgacheffe', 'Colombia Supremo',
    ]);
    await page.getByRole('searchbox', { name: 'Search' }).fill('grey');
    await expect(productCards(page)).toHaveCount(0);
    await expect(page.getByText('No products found')).toBeVisible();
  });
});

test.describe('Cart', () => {
  test('empty cart state', async ({ page }) => {
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(checkoutBtn(page)).toBeDisabled();
    await expect(badge(page)).toHaveText('Cart (0)');
  });

  test('adding increments quantity, badge counts units, line total', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 2);
    await add(page, 'Chamomile');
    await expect(cartLines(page)).toHaveCount(2);
    await expect(qty(page, 'Ethiopia Yirgacheffe')).toHaveText('2');
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
    await expect(qty(page, 'Chamomile')).toHaveText('1');
    await expect(badge(page)).toHaveText('Cart (3)');
    await expect(page.getByText('Your cart is empty')).toBeHidden();
    await expect(checkoutBtn(page)).toBeEnabled();
    await expect(subtotal(page)).toHaveText('$44.00');
  });

  test('stock limit disables add and increase', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await expect(inc(page, 'Pour-Over Kettle')).toBeEnabled();
    await inc(page, 'Pour-Over Kettle').click();
    await expect(qty(page, 'Pour-Over Kettle')).toHaveText('2');
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeDisabled();
    await expect(inc(page, 'Pour-Over Kettle')).toBeDisabled();
    await dec(page, 'Pour-Over Kettle').click();
    await expect(addBtn(page, 'Pour-Over Kettle')).toBeEnabled();
    await expect(inc(page, 'Pour-Over Kettle')).toBeEnabled();
  });

  test('stock limit via add to cart only', async ({ page }) => {
    await add(page, 'House Espresso Blend', 3);
    await expect(addBtn(page, 'House Espresso Blend')).toBeDisabled();
    await expect(inc(page, 'House Espresso Blend')).toBeDisabled();
    await expect(qty(page, 'House Espresso Blend')).toHaveText('3');
  });

  test('decrease reduces quantity and removes at 1', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await dec(page, 'Colombia Supremo').click();
    await expect(qty(page, 'Colombia Supremo')).toHaveText('1');
    await expect(cartLine(page, 'Colombia Supremo')).toContainText('$15.00');
    await expect(badge(page)).toHaveText('Cart (1)');
    await dec(page, 'Colombia Supremo').click();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(badge(page)).toHaveText('Cart (0)');
    await expect(checkoutBtn(page)).toBeDisabled();
  });

  test('remove removes only that line', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe');
    await add(page, 'Chamomile');
    await add(page, 'Ceramic Dripper');
    await page.getByRole('button', { name: 'Remove Chamomile', exact: true }).click();
    await expect(cartLines(page)).toHaveCount(2);
    await expect(cartLine(page, 'Chamomile')).toHaveCount(0);
    await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
    await expect(cartLine(page, 'Ceramic Dripper')).toBeVisible();
  });

  test('cart survives reload, promo does not', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await add(page, 'Chamomile');
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$6.20');
    await page.reload();
    await expect(qty(page, 'Ethiopia Yirgacheffe')).toHaveText('3');
    await expect(qty(page, 'Chamomile')).toHaveText('1');
    await expect(badge(page)).toHaveText('Cart (4)');
    await expect(subtotal(page)).toHaveText('$62.00');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$62.00');
  });
});

test.describe('Totals', () => {
  test('1 x Colombia Supremo', async ({ page }) => {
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

  test('SAVE10 with shipping based on discounted subtotal', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(promoMsg(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(subtotal(page)).toHaveText('$54.00');
    await expect(discount(page)).toBeVisible();
    await expect(discount(page)).toHaveText('-$5.40');
    await expect(shipping(page)).toHaveText('$5.00');
    await expect(total(page)).toHaveText('$53.60');
  });

  test('lowercase promo code works', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await applyPromo(page, 'save10');
    await expect(promoMsg(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$4.50');
    await expect(total(page)).toHaveText('$45.50');
  });

  test('promo below minimum', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await add(page, 'Sencha Green Tea');
    await applyPromo(page, 'SAVE10');
    await expect(promoMsg(page)).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$32.00');
  });

  test('promo at exactly $30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(promoMsg(page)).toHaveText('SAVE10 applied: 10% off');
    await expect(discount(page)).toHaveText('-$3.00');
    await expect(total(page)).toHaveText('$32.00');
  });

  test('invalid promo code', async ({ page }) => {
    await add(page, 'Pour-Over Kettle');
    await applyPromo(page, 'SAVE20');
    await expect(promoMsg(page)).toHaveText('Invalid promo code');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$50.00');
  });

  test('discount dropped when subtotal falls below $30', async ({ page }) => {
    await add(page, 'Colombia Supremo', 2);
    await applyPromo(page, 'SAVE10');
    await expect(discount(page)).toHaveText('-$3.00');
    await dec(page, 'Colombia Supremo').click();
    await expect(subtotal(page)).toHaveText('$15.00');
    await expect(discount(page)).toBeHidden();
    await expect(total(page)).toHaveText('$20.00');
  });
});

test.describe('Checkout', () => {
  async function toCheckout(page: Page) {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromo(page, 'SAVE10');
    await expect(total(page)).toHaveText('$53.60');
    await checkoutBtn(page).click();
  }
  const region = (page: Page) => page.getByRole('region', { name: 'Checkout' });
  const confirmation = (page: Page) => page.getByRole('region', { name: 'Order confirmation' });

  test('checkout page shows total and back to cart works', async ({ page }) => {
    await toCheckout(page);
    await expect(region(page)).toBeVisible();
    await expect(region(page)).toContainText('Order total: $53.60');
    await page.getByRole('button', { name: 'Back to cart' }).click();
    await expect(products(page)).toBeVisible();
    await expect(region(page)).toBeHidden();
  });

  test('empty fields show required errors', async ({ page }) => {
    await toCheckout(page);
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(region(page).getByText('Name is required')).toBeVisible();
    await expect(region(page).getByText('Email is required')).toBeVisible();
    await expect(region(page).getByText('Address is required')).toBeVisible();
    await expect(confirmation(page)).toBeHidden();
  });

  test('each field is validated separately', async ({ page }) => {
    await toCheckout(page);
    await page.getByLabel('Name', { exact: true }).fill('Ann');
    await page.getByLabel('Email', { exact: true }).fill('ann@example.com');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(region(page).getByText('Address is required')).toBeVisible();
    await expect(region(page).getByText('Name is required')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();

    await page.getByLabel('Name', { exact: true }).fill('');
    await page.getByLabel('Address', { exact: true }).fill('1 Main St');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(region(page).getByText('Name is required')).toBeVisible();
    await expect(region(page).getByText('Address is required')).toBeHidden();
    await expect(confirmation(page)).toBeHidden();
  });

  test('invalid email formats are rejected', async ({ page }) => {
    await toCheckout(page);
    await page.getByLabel('Name', { exact: true }).fill('Ann');
    await page.getByLabel('Address', { exact: true }).fill('1 Main St');
    for (const bad of ['ann', 'ann@example', 'ann@', '@example.com']) {
      await page.getByLabel('Email', { exact: true }).fill(bad);
      await page.getByRole('button', { name: 'Place order' }).click();
      await expect(region(page).getByText('Enter a valid email address')).toBeVisible();
      await expect(region(page).getByText('Email is required')).toBeHidden();
      await expect(confirmation(page)).toBeHidden();
    }
  });

  test('valid order shows confirmation and empties the cart', async ({ page }) => {
    await toCheckout(page);
    await page.getByLabel('Name', { exact: true }).fill('Ann Smith');
    await page.getByLabel('Email', { exact: true }).fill('ann@example.com');
    await page.getByLabel('Address', { exact: true }).fill('1 Main St');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(confirmation(page).getByRole('heading', { name: 'Thank you, Ann Smith!' })).toBeVisible();
    await expect(confirmation(page).getByText('Order total: $53.60')).toBeVisible();
    await expect(confirmation(page).getByText(/BB-\d{5}\b/)).toBeVisible();
    await expect(badge(page)).toHaveText('Cart (0)');
    await page.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(products(page)).toBeVisible();
    await expect(page.getByText('Your cart is empty')).toBeVisible();
    await expect(cartLines(page)).toHaveCount(0);
    await expect(checkoutBtn(page)).toBeDisabled();
    await page.reload();
    await expect(badge(page)).toHaveText('Cart (0)');
  });
});
