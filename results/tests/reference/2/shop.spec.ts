import { test, expect, type Page } from '@playwright/test';

const product = (page: Page, name: string) => page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name });
const cart = (page: Page) => page.getByRole('complementary', { name: 'Cart' });
const add = (page: Page, name: string, times = 1) => test.step(`add ${times} × ${name}`, async () => {
  for (let i = 0; i < times; i++) await product(page, name).getByRole('button', { name: 'Add to cart' }).click();
});
const productNames = (page: Page) => page.getByRole('list', { name: 'Products' }).getByRole('heading').allTextContents();

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('catalog', () => {
  test('search is case-insensitive', async ({ page }) => {
    await page.getByLabel('Search').fill('TEA');
    expect(await productNames(page)).toEqual(['Sencha Green Tea']);
    await page.getByLabel('Search').fill('zzz');
    await expect(page.getByText('No products found')).toBeVisible();
  });

  test('category filter', async ({ page }) => {
    await page.getByLabel('Category').selectOption('Tea');
    expect(await productNames(page)).toEqual(['Sencha Green Tea', 'Earl Grey', 'Chamomile']);
  });

  test('search and category work together', async ({ page }) => {
    await page.getByLabel('Category').selectOption('Coffee');
    await page.getByLabel('Search').fill('tea');
    await expect(page.getByText('No products found')).toBeVisible();
  });

  test('sort by price', async ({ page }) => {
    await page.getByLabel('Sort by').selectOption('Price: high to low');
    expect((await productNames(page))[0]).toBe('Pour-Over Kettle');
    await page.getByLabel('Sort by').selectOption('Price: low to high');
    expect((await productNames(page))[0]).toBe('Chamomile');
  });

  test('out of stock product cannot be added', async ({ page }) => {
    await expect(product(page, 'Earl Grey').getByText('Out of stock')).toBeVisible();
    await expect(product(page, 'Earl Grey').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
  });
});

test.describe('cart', () => {
  test('header counts units', async ({ page }) => {
    await add(page, 'Chamomile', 2);
    await add(page, 'Colombia Supremo');
    await expect(page.getByTestId('cart-count')).toHaveText('Cart (3)');
  });

  test('line total and decrease', async ({ page }) => {
    await add(page, 'Chamomile', 2);
    const line = cart(page).getByRole('listitem', { name: 'Chamomile' });
    await expect(line).toContainText('$16.00');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();
    await expect(line).toContainText('$8.00');
    await expect(page.getByTestId('cart-count')).toHaveText('Cart (1)');
  });

  test('decrease from 1 removes the line', async ({ page }) => {
    await add(page, 'Chamomile');
    await cart(page).getByRole('button', { name: 'Decrease quantity of Chamomile' }).click();
    await expect(cart(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cart(page).getByRole('listitem')).toHaveCount(0);
  });

  test('remove deletes the chosen line', async ({ page }) => {
    await add(page, 'Chamomile');
    await add(page, 'Colombia Supremo');
    await cart(page).getByRole('button', { name: 'Remove Colombia Supremo' }).click();
    await expect(cart(page).getByRole('listitem')).toHaveCount(1);
    await expect(cart(page).getByRole('listitem', { name: 'Chamomile' })).toBeVisible();
  });

  test('cannot exceed stock', async ({ page }) => {
    await add(page, 'Pour-Over Kettle', 2);
    await expect(product(page, 'Pour-Over Kettle').getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(cart(page).getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' })).toBeDisabled();
  });

  test('cart survives reload', async ({ page }) => {
    await add(page, 'Chamomile', 2);
    await page.reload();
    await expect(page.getByTestId('cart-count')).toHaveText('Cart (2)');
  });

  test('checkout is disabled for an empty cart', async ({ page }) => {
    await expect(cart(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });
});

test.describe('totals', () => {
  test('SAVE10 gives 10% and shipping is charged after the discount', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await page.getByLabel('Promo code').fill('save10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(page.getByTestId('subtotal')).toHaveText('$54.00');
    await expect(page.getByTestId('discount')).toHaveText('-$5.40');
    await expect(page.getByTestId('shipping')).toHaveText('$5.00');
    await expect(page.getByTestId('total')).toHaveText('$53.60');
  });

  test('discount goes when the subtotal drops below $30.00, promo does not survive reload', async ({ page }) => {
    await add(page, 'Ethiopia Yirgacheffe', 3);
    await page.getByLabel('Promo code').fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByTestId('discount')).toHaveText('-$5.40');
    await page.reload();
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByTestId('total')).toHaveText('$54.00');
    await page.getByLabel('Promo code').fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByTestId('discount')).toHaveText('-$5.40');
    for (let i = 0; i < 2; i++) await cart(page).getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' }).click();
    await expect(page.getByTestId('discount')).toBeHidden();
    await expect(page.getByTestId('total')).toHaveText('$23.00');
  });

  test('SAVE10 needs $30.00', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByLabel('Promo code').fill('SAVE10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
    await expect(page.getByTestId('total')).toHaveText('$20.00');
  });

  test('free shipping from exactly $50.00', async ({ page }) => {
    await add(page, 'House Espresso Blend', 2);
    await expect(page.getByTestId('shipping')).toHaveText('Free');
    await expect(page.getByTestId('total')).toHaveText('$50.00');
  });
});

test.describe('checkout', () => {
  test('required fields', async ({ page }) => {
    await add(page, 'Chamomile');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByText('Name is required')).toBeVisible();
    await expect(page.getByText('Email is required')).toBeVisible();
    await expect(page.getByText('Address is required')).toBeVisible();
  });

  test('validation errors', async ({ page }) => {
    await add(page, 'Chamomile');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await page.getByLabel('Email').fill('user@');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByText('Name is required')).toBeVisible();
    await expect(page.getByText('Enter a valid email address')).toBeVisible();
    await expect(page.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible();
  });

  test('order confirmation and empty cart', async ({ page }) => {
    await add(page, 'Colombia Supremo');
    await page.getByRole('button', { name: 'Checkout' }).click();
    await expect(page.getByTestId('checkout-total')).toHaveText('$20.00');
    await page.getByLabel('Name').fill('Ann');
    await page.getByLabel('Email').fill('ann@example.com');
    await page.getByLabel('Address').fill('1 Main St');
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('heading', { name: 'Thank you, Ann!' })).toBeVisible();
    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation.getByText('Order total: $20.00')).toBeVisible();
    await expect(confirmation.getByText(/Order number: BB-\d{5}/)).toBeVisible();
    await page.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(page.getByTestId('cart-count')).toHaveText('Cart (0)');
  });
});
