import { test, expect, type Page } from '@playwright/test';

type Product = {
  name: string;
  category: 'Coffee' | 'Tea' | 'Gear';
  price: number;
  stock: number;
};

const catalog: Product[] = [
  { name: 'Ethiopia Yirgacheffe', category: 'Coffee', price: 18, stock: 5 },
  { name: 'Colombia Supremo', category: 'Coffee', price: 15, stock: 10 },
  { name: 'House Espresso Blend', category: 'Coffee', price: 25, stock: 3 },
  { name: 'Sencha Green Tea', category: 'Tea', price: 12, stock: 8 },
  { name: 'Earl Grey', category: 'Tea', price: 9.5, stock: 0 },
  { name: 'Chamomile', category: 'Tea', price: 8, stock: 6 },
  { name: 'Pour-Over Kettle', category: 'Gear', price: 45, stock: 2 },
  { name: 'Ceramic Dripper', category: 'Gear', price: 22, stock: 4 },
];

const featuredOrder = catalog.map((product) => product.name);

function money(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

function productList(page: Page) {
  return page.getByRole('list', { name: 'Products', exact: true });
}

function productCard(page: Page, name: string) {
  return productList(page).getByRole('listitem', { name, exact: true });
}

function cart(page: Page) {
  return page.getByRole('complementary', { name: 'Cart', exact: true });
}

function cartItems(page: Page) {
  return cart(page).getByRole('list', { name: 'Cart items', exact: true });
}

function cartLine(page: Page, name: string) {
  return cartItems(page).getByRole('listitem', { name, exact: true });
}

function checkout(page: Page) {
  return page.getByRole('region', { name: 'Checkout', exact: true });
}

function confirmation(page: Page) {
  return page.getByRole('region', { name: 'Order confirmation', exact: true });
}

async function addToCart(page: Page, name: string, units = 1) {
  const button = productCard(page, name).getByRole('button', {
    name: 'Add to cart',
    exact: true,
  });
  for (let unit = 0; unit < units; unit += 1) {
    await button.click();
  }
}

async function applyPromo(page: Page, code: string) {
  await cart(page).getByRole('textbox', { name: 'Promo code', exact: true }).fill(code);
  await cart(page).getByRole('button', { name: 'Apply', exact: true }).click();
}

async function expectProductOrder(page: Page, names: string[]) {
  await expect(productList(page).getByRole('listitem')).toHaveCount(names.length);
  await expect(productList(page).getByRole('heading', { level: 3 })).toHaveText(names);
}

async function expectCartCount(page: Page, count: number) {
  await expect(page.getByText(`Cart (${count})`, { exact: true })).toBeVisible();
}

async function expectQuantity(page: Page, name: string, quantity: number) {
  await expect(cartLine(page, name).getByText(String(quantity), { exact: true })).toBeVisible();
}

async function expectAmount(page: Page, label: string, value: string) {
  const term = cart(page).getByText(label, { exact: true });
  await expect(term).toBeVisible();
  await expect(term.locator('xpath=following::dd[1]')).toHaveText(value);
}

async function expectNoDiscount(page: Page) {
  await expect(cart(page).getByText('Discount', { exact: true })).toBeHidden();
}

async function openCheckout(page: Page) {
  await cart(page).getByRole('button', { name: 'Checkout', exact: true }).click();
  await expect(checkout(page)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('catalog shows every product in Featured order with its details and availability', async ({ page }) => {
  await expectProductOrder(page, featuredOrder);

  for (const product of catalog) {
    const card = productCard(page, product.name);
    await expect(card.getByRole('heading', { name: product.name, exact: true })).toBeVisible();
    await expect(card.getByRole('paragraph')).toHaveText(
      product.stock === 0
        ? [product.category, money(product.price), 'Out of stock']
        : [product.category, money(product.price)],
    );

    const addButton = card.getByRole('button', { name: 'Add to cart', exact: true });
    if (product.stock === 0) {
      await expect(addButton).toBeDisabled();
    } else {
      await expect(addButton).toBeEnabled();
      await expect(card.getByText('Out of stock', { exact: true })).toHaveCount(0);
    }
  }
});

test('search is a case-insensitive substring match and handles no results', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search', exact: true });

  await search.fill('CoLoMb');
  await expectProductOrder(page, ['Colombia Supremo']);

  await search.fill('green T');
  await expectProductOrder(page, ['Sencha Green Tea']);

  await search.fill('no-such-product');
  await expectProductOrder(page, []);
  await expect(page.getByText('No products found', { exact: true })).toBeVisible();

  await search.fill('');
  await expectProductOrder(page, featuredOrder);
  await expect(page.getByText('No products found', { exact: true })).toBeHidden();
});

test('category selection shows only the selected category and All restores the catalog', async ({ page }) => {
  const category = page.getByRole('combobox', { name: 'Category', exact: true });

  for (const selected of ['Coffee', 'Tea', 'Gear'] as const) {
    await category.selectOption({ label: selected });
    await expectProductOrder(
      page,
      catalog.filter((product) => product.category === selected).map((product) => product.name),
    );
  }

  await category.selectOption({ label: 'All' });
  await expectProductOrder(page, featuredOrder);
});

test('sorting by price works in both directions and Featured restores the original order', async ({ page }) => {
  const sort = page.getByRole('combobox', { name: 'Sort by', exact: true });
  const lowToHigh = [...catalog].sort((a, b) => a.price - b.price).map((product) => product.name);

  await sort.selectOption({ label: 'Price: low to high' });
  await expectProductOrder(page, lowToHigh);

  await sort.selectOption({ label: 'Price: high to low' });
  await expectProductOrder(page, [...lowToHigh].reverse());

  await sort.selectOption({ label: 'Featured' });
  await expectProductOrder(page, featuredOrder);
});

test('search, category, and sort are applied together', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Coffee' });
  await page.getByRole('searchbox', { name: 'Search', exact: true }).fill('S');
  const sort = page.getByRole('combobox', { name: 'Sort by', exact: true });

  await sort.selectOption({ label: 'Price: low to high' });
  await expectProductOrder(page, ['Colombia Supremo', 'House Espresso Blend']);

  await sort.selectOption({ label: 'Price: high to low' });
  await expectProductOrder(page, ['House Espresso Blend', 'Colombia Supremo']);

  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption({ label: 'Tea' });
  await expectProductOrder(page, ['Sencha Green Tea']);
});

test('an empty cart shows its empty state and disables checkout', async ({ page }) => {
  await expectCartCount(page, 0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(0);
  await expect(cart(page).getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();
  await expectAmount(page, 'Subtotal', '$0.00');
  await expectAmount(page, 'Shipping', '$0.00');
  await expectAmount(page, 'Total', '$0.00');
  await expectNoDiscount(page);
});

test('adding, increasing, decreasing, and removing lines keep quantities and totals correct', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await addToCart(page, 'Ethiopia Yirgacheffe');

  await expectCartCount(page, 3);
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(2);
  await expectQuantity(page, 'Colombia Supremo', 2);
  await expectQuantity(page, 'Ethiopia Yirgacheffe', 1);
  await expect(cartLine(page, 'Colombia Supremo')).toContainText('$30.00');
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$18.00');
  await expectAmount(page, 'Subtotal', '$48.00');
  await expectAmount(page, 'Shipping', '$5.00');
  await expectAmount(page, 'Total', '$53.00');

  await cartLine(page, 'Ethiopia Yirgacheffe')
    .getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe', exact: true })
    .click();
  await expectCartCount(page, 4);
  await expectQuantity(page, 'Ethiopia Yirgacheffe', 2);
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
  await expectAmount(page, 'Subtotal', '$66.00');
  await expectAmount(page, 'Shipping', 'Free');
  await expectAmount(page, 'Total', '$66.00');

  const decreaseEthiopia = cartLine(page, 'Ethiopia Yirgacheffe').getByRole('button', {
    name: 'Decrease quantity of Ethiopia Yirgacheffe',
    exact: true,
  });
  await decreaseEthiopia.click();
  await expectCartCount(page, 3);
  await expectQuantity(page, 'Ethiopia Yirgacheffe', 1);
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$18.00');
  await expectAmount(page, 'Subtotal', '$48.00');
  await expectAmount(page, 'Total', '$53.00');

  await decreaseEthiopia.click();
  await expect(cartLine(page, 'Ethiopia Yirgacheffe')).toHaveCount(0);
  await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
  await expectCartCount(page, 2);
  await expectAmount(page, 'Subtotal', '$30.00');
  await expectAmount(page, 'Shipping', '$5.00');
  await expectAmount(page, 'Total', '$35.00');

  await addToCart(page, 'House Espresso Blend');
  await cartLine(page, 'Colombia Supremo')
    .getByRole('button', { name: 'Remove Colombia Supremo', exact: true })
    .click();
  await expect(cartLine(page, 'Colombia Supremo')).toHaveCount(0);
  await expect(cartLine(page, 'House Espresso Blend')).toBeVisible();
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(1);
  await expectCartCount(page, 1);
  await expectAmount(page, 'Subtotal', '$25.00');
  await expectAmount(page, 'Total', '$30.00');

  await cartLine(page, 'House Espresso Blend')
    .getByRole('button', { name: 'Decrease quantity of House Espresso Blend', exact: true })
    .click();
  await expect(cartLine(page, 'House Espresso Blend')).toHaveCount(0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expectCartCount(page, 0);
});

test.describe('per-product stock limits', () => {
  for (const product of catalog.filter((item) => item.stock > 0)) {
    test(`${product.name} cannot be added beyond its ${product.stock} units in stock`, async ({ page }) => {
      await addToCart(page, product.name, product.stock);

      await expectCartCount(page, product.stock);
      await expectQuantity(page, product.name, product.stock);
      await expect(cartLine(page, product.name)).toContainText(money(product.price * product.stock));
      await expect(
        productCard(page, product.name).getByRole('button', { name: 'Add to cart', exact: true }),
      ).toBeDisabled();
      await expect(
        cartLine(page, product.name).getByRole('button', {
          name: `Increase quantity of ${product.name}`,
          exact: true,
        }),
      ).toBeDisabled();
    });
  }
});

test('stock-limit controls are re-enabled when quantity drops below stock', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 3);
  const addButton = productCard(page, 'House Espresso Blend').getByRole('button', {
    name: 'Add to cart',
    exact: true,
  });
  const increaseButton = cartLine(page, 'House Espresso Blend').getByRole('button', {
    name: 'Increase quantity of House Espresso Blend',
    exact: true,
  });
  await expect(addButton).toBeDisabled();
  await expect(increaseButton).toBeDisabled();

  await cartLine(page, 'House Espresso Blend')
    .getByRole('button', { name: 'Decrease quantity of House Espresso Blend', exact: true })
    .click();
  await expectQuantity(page, 'House Espresso Blend', 2);
  await expect(addButton).toBeEnabled();
  await expect(increaseButton).toBeEnabled();

  await increaseButton.click();
  await expectQuantity(page, 'House Espresso Blend', 3);
  await expect(addButton).toBeDisabled();
  await expect(increaseButton).toBeDisabled();
});

test('cart contents survive reload while the promo code and its discount do not', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 3);
  await applyPromo(page, 'SAVE10');
  await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
  await expectAmount(page, 'Subtotal', '$75.00');
  await expectAmount(page, 'Discount', '-$7.50');
  await expectAmount(page, 'Shipping', 'Free');
  await expectAmount(page, 'Total', '$67.50');

  await page.reload();

  await expectCartCount(page, 3);
  await expect(cartItems(page).getByRole('listitem')).toHaveCount(1);
  await expectQuantity(page, 'House Espresso Blend', 3);
  await expect(cartLine(page, 'House Espresso Blend')).toContainText('$75.00');
  await expect(cart(page).getByRole('textbox', { name: 'Promo code', exact: true })).toHaveValue('');
  await expect(cart(page).getByRole('status')).toHaveText('');
  await expectNoDiscount(page);
  await expectAmount(page, 'Subtotal', '$75.00');
  await expectAmount(page, 'Shipping', 'Free');
  await expectAmount(page, 'Total', '$75.00');
});

test('SAVE10 applies at the exact $30 subtotal threshold', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');

  await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
  await expectAmount(page, 'Subtotal', '$30.00');
  await expectAmount(page, 'Discount', '-$3.00');
  await expectAmount(page, 'Shipping', '$5.00');
  await expectAmount(page, 'Total', '$32.00');
});

test('promo matching is case-insensitive and shipping uses the discounted subtotal', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'sAvE10');

  await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
  await expectAmount(page, 'Subtotal', '$54.00');
  await expectAmount(page, 'Discount', '-$5.40');
  await expectAmount(page, 'Shipping', '$5.00');
  await expectAmount(page, 'Total', '$53.60');
});

test('SAVE10 is rejected below $30 without changing totals', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await applyPromo(page, 'SAVE10');

  await expect(cart(page).getByRole('status')).toHaveText(
    'SAVE10 requires a subtotal of $30.00 or more',
  );
  await expectNoDiscount(page);
  await expectAmount(page, 'Subtotal', '$15.00');
  await expectAmount(page, 'Shipping', '$5.00');
  await expectAmount(page, 'Total', '$20.00');
});

test('an unknown promo code is rejected without a discount', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 2);
  await applyPromo(page, 'NOT-A-CODE');

  await expect(cart(page).getByRole('status')).toHaveText('Invalid promo code');
  await expectNoDiscount(page);
  await expectAmount(page, 'Subtotal', '$36.00');
  await expectAmount(page, 'Shipping', '$5.00');
  await expectAmount(page, 'Total', '$41.00');
});

test('an applied discount disappears when the subtotal later falls below $30', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 2);
  await applyPromo(page, 'SAVE10');
  await expectAmount(page, 'Discount', '-$3.60');
  await expectAmount(page, 'Total', '$37.40');

  await cartLine(page, 'Ethiopia Yirgacheffe')
    .getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe', exact: true })
    .click();

  await expectNoDiscount(page);
  await expectAmount(page, 'Subtotal', '$18.00');
  await expectAmount(page, 'Shipping', '$5.00');
  await expectAmount(page, 'Total', '$23.00');
});

test('shipping is free at an undiscounted subtotal of exactly $50', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 2);

  await expectAmount(page, 'Subtotal', '$50.00');
  await expectNoDiscount(page);
  await expectAmount(page, 'Shipping', 'Free');
  await expectAmount(page, 'Total', '$50.00');
});

test('checkout shows the order total and Back to cart preserves the order', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await openCheckout(page);

  await expect(checkout(page).getByRole('heading', { name: 'Checkout', exact: true })).toBeVisible();
  await expect(checkout(page).getByText('Order total: $20.00', { exact: true })).toBeVisible();
  await expect(checkout(page).getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
  await expect(checkout(page).getByRole('textbox', { name: 'Email', exact: true })).toBeVisible();
  await expect(checkout(page).getByRole('textbox', { name: 'Address', exact: true })).toBeVisible();
  await expect(checkout(page).getByRole('button', { name: 'Place order', exact: true })).toBeVisible();

  await checkout(page).getByRole('button', { name: 'Back to cart', exact: true }).click();
  await expect(checkout(page)).toHaveCount(0);
  await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
  await expectQuantity(page, 'Colombia Supremo', 1);
  await expectCartCount(page, 1);
  await expectAmount(page, 'Total', '$20.00');
});

test('checkout validates each field and rejects a malformed email without placing the order', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await openCheckout(page);
  const placeOrder = checkout(page).getByRole('button', { name: 'Place order', exact: true });

  await placeOrder.click();
  await expect(checkout(page).getByText('Name is required', { exact: true })).toBeVisible();
  await expect(checkout(page).getByText('Email is required', { exact: true })).toBeVisible();
  await expect(checkout(page).getByText('Address is required', { exact: true })).toBeVisible();
  await expect(confirmation(page)).toHaveCount(0);
  await expectCartCount(page, 1);

  await checkout(page).getByRole('textbox', { name: 'Name', exact: true }).fill('Ada Lovelace');
  await checkout(page).getByRole('textbox', { name: 'Email', exact: true }).fill('ada@example');
  await checkout(page).getByRole('textbox', { name: 'Address', exact: true }).fill('123 Coffee Street');
  await placeOrder.click();

  await expect(checkout(page).getByText('Enter a valid email address', { exact: true })).toBeVisible();
  await expect(checkout(page).getByText('Name is required', { exact: true })).toHaveCount(0);
  await expect(checkout(page).getByText('Email is required', { exact: true })).toHaveCount(0);
  await expect(checkout(page).getByText('Address is required', { exact: true })).toHaveCount(0);
  await expect(confirmation(page)).toHaveCount(0);
  await expect(cartLine(page, 'Colombia Supremo')).toBeVisible();
});

test('a valid discounted order shows confirmation, clears the cart, and can continue shopping', async ({ page }) => {
  await addToCart(page, 'Ethiopia Yirgacheffe', 3);
  await applyPromo(page, 'SAVE10');
  await expectAmount(page, 'Total', '$53.60');
  await openCheckout(page);
  await expect(checkout(page).getByText('Order total: $53.60', { exact: true })).toBeVisible();

  await checkout(page).getByRole('textbox', { name: 'Name', exact: true }).fill('Ada Lovelace');
  await checkout(page).getByRole('textbox', { name: 'Email', exact: true }).fill('ada@example.com');
  await checkout(page).getByRole('textbox', { name: 'Address', exact: true }).fill('123 Coffee Street');
  await checkout(page).getByRole('button', { name: 'Place order', exact: true }).click();

  await expect(confirmation(page)).toBeVisible();
  await expect(
    confirmation(page).getByRole('heading', { name: 'Thank you, Ada Lovelace!', exact: true }),
  ).toBeVisible();
  await expect(confirmation(page).getByText('Order total: $53.60', { exact: true })).toBeVisible();
  await expect(confirmation(page).getByText(/^Order number: BB-\d{5}$/)).toBeVisible();
  await expect(checkout(page)).toHaveCount(0);
  await expectCartCount(page, 0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
  await expect(cart(page).getByRole('button', { name: 'Checkout', exact: true })).toBeDisabled();

  await confirmation(page).getByRole('button', { name: 'Continue shopping', exact: true }).click();
  await expect(confirmation(page)).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Catalog', exact: true })).toBeVisible();
  await expectProductOrder(page, featuredOrder);

  await page.reload();
  await expectCartCount(page, 0);
  await expect(cart(page).getByText('Your cart is empty', { exact: true })).toBeVisible();
});
