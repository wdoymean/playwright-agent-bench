import { expect, test, type Page } from '@playwright/test';

type Product = {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: string;
  stock: number;
};

const catalog: Product[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: '$18.00', stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: '$15.00', stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: '$25.00', stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: '$12.00', stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: '$9.50', stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: '$8.00', stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: '$45.00', stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: '$22.00', stock: 4 },
];

const featuredNames = catalog.map((product) => product.name);

function productList(page: Page) {
  return page.getByRole('list', { name: 'Products', exact: true });
}

function productCard(page: Page, name: string) {
  return productList(page).getByRole('listitem', { name, exact: true });
}

function cartLine(page: Page, name: string) {
  return page
    .getByRole('list', { name: 'Cart items', exact: true })
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: `Remove ${name}`, exact: true }) });
}

async function expectProductOrder(page: Page, names: string[]) {
  await expect(productList(page).getByRole('heading', { level: 3 })).toHaveText(names);
}

async function addToCart(page: Page, name: string, units = 1) {
  const button = productCard(page, name).getByRole('button', { name: 'Add to cart', exact: true });
  for (let unit = 0; unit < units; unit += 1) {
    await button.click();
  }
}

async function expectCartCount(page: Page, count: number) {
  await expect(page.getByRole('banner').getByText(`Cart (${count})`, { exact: true })).toBeVisible();
}

async function expectQuantity(page: Page, name: string, quantity: number) {
  await expect(cartLine(page, name).getByText(String(quantity), { exact: true })).toBeVisible();
}

function summaryValue(page: Page, label: string) {
  return page.getByText(label, { exact: true }).locator('xpath=following-sibling::dd[1]');
}

async function expectSummary(
  page: Page,
  expected: { subtotal: string; discount: string | null; shipping: string; total: string },
) {
  await expect(summaryValue(page, 'Subtotal')).toHaveText(expected.subtotal);

  if (expected.discount === null) {
    await expect(summaryValue(page, 'Discount')).toBeHidden();
  } else {
    await expect(summaryValue(page, 'Discount')).toHaveText(expected.discount);
  }

  await expect(summaryValue(page, 'Shipping')).toHaveText(expected.shipping);
  await expect(summaryValue(page, 'Total')).toHaveText(expected.total);
}

async function applyPromo(page: Page, code: string) {
  await page.getByRole('textbox', { name: 'Promo code', exact: true }).fill(code);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('catalog shows every product in Featured order with its details and no stock counts', async ({ page }) => {
  await expectProductOrder(page, featuredNames);

  for (const product of catalog) {
    const card = productCard(page, product.name);
    await expect(card).toBeVisible();

    // Exact visible text also guards against accidentally displaying inventory counts.
    const visibleText = (await card.innerText()).replace(/\s+/g, ' ').trim();
    const expectedParts = [product.name, product.category, product.price];
    if (product.stock === 0) expectedParts.push('Out of stock');
    expectedParts.push('Add to cart');
    expect(visibleText).toBe(expectedParts.join(' '));

    const addButton = card.getByRole('button', { name: 'Add to cart', exact: true });
    if (product.stock === 0) {
      await expect(addButton).toBeDisabled();
    } else {
      await expect(addButton).toBeEnabled();
    }
  }
});

test('search is a case-insensitive name substring filter and reports no matches', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search', exact: true });

  await search.fill('yIrGa');
  await expectProductOrder(page, ['Ethiopia Yirgacheffe']);

  await search.fill('presso');
  await expectProductOrder(page, ['House Espresso Blend']);

  // Category text is not part of a product's name and therefore must not match.
  await search.fill('Coffee');
  await expect(productList(page).getByRole('listitem')).toHaveCount(0);
  await expect(page.getByText('No products found', { exact: true })).toBeVisible();

  await search.fill('');
  await expectProductOrder(page, featuredNames);
  await expect(page.getByText('No products found', { exact: true })).toBeHidden();
});

test('category select contains all categories and filters the catalog', async ({ page }) => {
  const category = page.getByRole('combobox', { name: 'Category', exact: true });
  await expect(category.locator('option')).toHaveText(['All', 'Coffee', 'Tea', 'Gear']);

  for (const selected of ['Coffee', 'Tea', 'Gear'] as const) {
    await category.selectOption({ label: selected });
    await expectProductOrder(
      page,
      catalog.filter((product) => product.category === selected).map((product) => product.name),
    );
  }

  await category.selectOption({ label: 'All' });
  await expectProductOrder(page, featuredNames);
});

test('sorting orders products by price in both directions and Featured restores catalog order', async ({ page }) => {
  const sort = page.getByRole('combobox', { name: 'Sort by', exact: true });
  await expect(sort.locator('option')).toHaveText([
    'Featured',
    'Price: low to high',
    'Price: high to low',
  ]);

  const lowToHigh = [
    'Chamomile',
    'Earl Grey',
    'Sencha Green Tea',
    'Colombia Supremo',
    'Ethiopia Yirgacheffe',
    'Ceramic Dripper',
    'House Espresso Blend',
    'Pour-Over Kettle',
  ];

  await sort.selectOption({ label: 'Price: low to high' });
  await expectProductOrder(page, lowToHigh);

  await sort.selectOption({ label: 'Price: high to low' });
  await expectProductOrder(page, [...lowToHigh].reverse());

  await sort.selectOption({ label: 'Featured' });
  await expectProductOrder(page, featuredNames);
});

test('search, category and sort are applied together', async ({ page }) => {
  await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('e');
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Coffee' });
  const sort = page.getByRole('combobox', { name: 'Sort by', exact: true });

  await sort.selectOption({ label: 'Price: low to high' });
  await expectProductOrder(page, [
    'Colombia Supremo',
    'Ethiopia Yirgacheffe',
    'House Espresso Blend',
  ]);

  await sort.selectOption({ label: 'Price: high to low' });
  await expectProductOrder(page, [
    'House Espresso Blend',
    'Ethiopia Yirgacheffe',
    'Colombia Supremo',
  ]);

  await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('supremo');
  await expectProductOrder(page, ['Colombia Supremo']);
});

test('adding products accumulates units, line totals, the header count and order totals', async ({ page }) => {
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();

  await addToCart(page, 'Colombia Supremo');
  await expectCartCount(page, 1);
  const colombiaLine = cartLine(page, 'Colombia Supremo');
  await expect(colombiaLine).toContainText('Colombia Supremo');
  await expect(colombiaLine).toContainText('$15.00');
  await expectQuantity(page, 'Colombia Supremo', 1);
  await expect(
    colombiaLine.getByRole('button', { name: 'Decrease quantity of Colombia Supremo', exact: true }),
  ).toBeEnabled();
  await expect(
    colombiaLine.getByRole('button', { name: 'Increase quantity of Colombia Supremo', exact: true }),
  ).toBeEnabled();
  await expect(colombiaLine.getByRole('button', { name: 'Remove Colombia Supremo', exact: true })).toBeEnabled();
  await expectSummary(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });

  await addToCart(page, 'Colombia Supremo');
  await expectCartCount(page, 2);
  await expectQuantity(page, 'Colombia Supremo', 2);
  await expect(colombiaLine).toContainText('$30.00');
  await expectSummary(page, { subtotal: '$30.00', discount: null, shipping: '$5.00', total: '$35.00' });

  await addToCart(page, 'House Espresso Blend', 2);
  await expectCartCount(page, 4);
  await expectQuantity(page, 'House Espresso Blend', 2);
  await expect(cartLine(page, 'House Espresso Blend')).toContainText('$50.00');
  await expect(page.getByRole('list', { name: 'Cart items', exact: true }).getByRole('listitem')).toHaveCount(2);
  await expectSummary(page, { subtotal: '$80.00', discount: null, shipping: 'Free', total: '$80.00' });
});

test('cart and catalog controls enforce the stock limit of every product', async ({ page }) => {
  let expectedUnits = 0;

  for (const product of catalog.filter((item) => item.stock > 0)) {
    await addToCart(page, product.name, product.stock);
    expectedUnits += product.stock;

    await expect(
      productCard(page, product.name).getByRole('button', { name: 'Add to cart', exact: true }),
    ).toBeDisabled();
    await expectQuantity(page, product.name, product.stock);
    await expect(
      cartLine(page, product.name).getByRole('button', {
        name: `Increase quantity of ${product.name}`,
        exact: true,
      }),
    ).toBeDisabled();
    await expectCartCount(page, expectedUnits);
  }

  await expect(cartLine(page, 'Earl Grey')).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Cart items', exact: true }).getByRole('listitem')).toHaveCount(7);
  await expectSummary(page, { subtotal: '$637.00', discount: null, shipping: 'Free', total: '$637.00' });
});

test('decrease and remove update only their line, and decreasing quantity one empties the cart', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 2);
  await addToCart(page, 'Colombia Supremo');
  await expectCartCount(page, 3);

  await page
    .getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe', exact: true })
    .click();
  await expectQuantity(page, 'Ethiopia Yirgacheffe', 1);
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$18.00');
  await expectQuantity(page, 'Colombia Supremo', 1);
  await expectCartCount(page, 2);
  await expectSummary(page, { subtotal: '$33.00', discount: null, shipping: '$5.00', total: '$38.00' });

  await page.getByRole('button', { name: 'Remove Colombia Supremo', exact: true }).click();
  await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toBeVisible();
  await expectCartCount(page, 1);
  await expectSummary(page, { subtotal: '$18.00', discount: null, shipping: '$5.00', total: '$23.00' });

  await page
    .getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe', exact: true })
    .click();
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
  await expectCartCount(page, 0);
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();
});

test('shipping is free at a subtotal of exactly fifty dollars', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 2);
  await expectSummary(page, { subtotal: '$50.00', discount: null, shipping: 'Free', total: '$50.00' });
});

test('promo validation rejects bad or ineligible codes and accepts SAVE10 case-insensitively at the threshold', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');

  await applyPromo(page, 'SAVE10');
  await expect(page.getByRole('status')).toHaveText('SAVE10 requires a subtotal of $30.00 or more');
  await expectSummary(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });

  await applyPromo(page, 'NOT-A-CODE');
  await expect(page.getByRole('status')).toHaveText('Invalid promo code');
  await expectSummary(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });

  await addToCart(page, 'Colombia Supremo');
  await applyPromo(page, 'sAvE10');
  await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
  await expectSummary(page, { subtotal: '$30.00', discount: '-$3.00', shipping: '$5.00', total: '$32.00' });
});

test('SAVE10 calculates the documented example and is withdrawn when the subtotal falls below thirty dollars', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'save10');
  await expect(page.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
  await expectSummary(page, { subtotal: '$54.00', discount: '-$5.40', shipping: '$5.00', total: '$53.60' });

  const decrease = page.getByRole('button', {
    name: 'Decrease quantity of Ethiopia Yirgacheffe',
    exact: true,
  });
  await decrease.click();
  await expectSummary(page, { subtotal: '$36.00', discount: '-$3.60', shipping: '$5.00', total: '$37.40' });

  await decrease.click();
  await expectSummary(page, { subtotal: '$18.00', discount: null, shipping: '$5.00', total: '$23.00' });
});

test('cart contents survive reload while the promo code and its discount do not', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 3);
  await applyPromo(page, 'SAVE10');
  await expectSummary(page, { subtotal: '$75.00', discount: '-$7.50', shipping: 'Free', total: '$67.50' });

  await page.reload();

  await expectCartCount(page, 3);
  await expectQuantity(page, 'House Espresso Blend', 3);
  await expect(cartLine(page, 'House Espresso Blend')).toContainText('$75.00');
  await expect(page.getByRole('textbox', { name: 'Promo code', exact: true })).toHaveValue('');
  await expect(page.getByRole('status')).toHaveText('');
  await expectSummary(page, { subtotal: '$75.00', discount: null, shipping: 'Free', total: '$75.00' });
  await expect(
    productCard(page, 'House Espresso Blend').getByRole('button', { name: 'Add to cart', exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Increase quantity of House Espresso Blend', exact: true }),
  ).toBeDisabled();
});

test('checkout opens with the total, returns to the cart, and validates each required field and email format', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await page.getByRole('button', { name: 'Checkout', exact: true }).click();

  const checkout = page.getByRole('region', { name: 'Checkout', exact: true });
  await expect(checkout).toBeVisible();
  await expect(checkout.getByText('Order total: $20.00', { exact: true })).toBeVisible();
  await expect(checkout.getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
  await expect(checkout.getByRole('textbox', { name: 'Email', exact: true })).toBeVisible();
  await expect(checkout.getByRole('textbox', { name: 'Address', exact: true })).toBeVisible();

  await checkout.getByRole('button', { name: 'Back to cart', exact: true }).click();
  await expect(checkout).toHaveCount(0);
  await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
  await expectSummary(page, { subtotal: '$15.00', discount: null, shipping: '$5.00', total: '$20.00' });

  await page.getByRole('button', { name: 'Checkout', exact: true }).click();
  await checkout.getByRole('button', { name: 'Place order', exact: true }).click();

  const name = checkout.getByRole('textbox', { name: 'Name', exact: true });
  const email = checkout.getByRole('textbox', { name: 'Email', exact: true });
  const address = checkout.getByRole('textbox', { name: 'Address', exact: true });
  await expect(name.locator('..').getByText('Name is required', { exact: true })).toBeVisible();
  await expect(email.locator('..').getByText('Email is required', { exact: true })).toBeVisible();
  await expect(address.locator('..').getByText('Address is required', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Order confirmation', exact: true })).toHaveCount(0);

  await name.fill('Ada Lovelace');
  await address.fill('1 Coffee Lane');
  await email.fill('ada@example');
  await checkout.getByRole('button', { name: 'Place order', exact: true }).click();

  await expect(email.locator('..').getByText('Enter a valid email address', { exact: true })).toBeVisible();
  await expect(checkout.getByText('Name is required', { exact: true })).toHaveCount(0);
  await expect(checkout.getByText('Email is required', { exact: true })).toHaveCount(0);
  await expect(checkout.getByText('Address is required', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Order confirmation', exact: true })).toHaveCount(0);
  await expectCartCount(page, 1);
});

test('a valid discounted order confirms its total and order number, empties the cart, and can continue shopping', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');
  await page.getByRole('button', { name: 'Checkout', exact: true }).click();

  const checkout = page.getByRole('region', { name: 'Checkout', exact: true });
  await expect(checkout.getByText('Order total: $53.60', { exact: true })).toBeVisible();
  await checkout.getByRole('textbox', { name: 'Name', exact: true }).fill('Ada Lovelace');
  await checkout.getByRole('textbox', { name: 'Email', exact: true }).fill('ada@example.com');
  await checkout.getByRole('textbox', { name: 'Address', exact: true }).fill('1 Coffee Lane');
  await checkout.getByRole('button', { name: 'Place order', exact: true }).click();

  const confirmation = page.getByRole('region', { name: 'Order confirmation', exact: true });
  await expect(confirmation.getByRole('heading', { name: 'Thank you, Ada Lovelace!', exact: true })).toBeVisible();
  await expect(confirmation.getByText('Order total: $53.60', { exact: true })).toBeVisible();
  await expect(confirmation.getByText(/^Order number: /)).toHaveText(/^Order number: BB-\d{5}$/);
  await expectCartCount(page, 0);
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();

  await confirmation.getByRole('button', { name: 'Continue shopping', exact: true }).click();
  await expect(confirmation).toHaveCount(0);
  await expect(productList(page)).toBeVisible();
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();

  await page.reload();
  await expectCartCount(page, 0);
  await expect(page.getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();
});
