import { expect, test } from '@playwright/test';
import { addToCart, applyPromo, cart, cartLine, expectTotals } from './shop';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

const examples = [
  {
    title: 'one Colombia Supremo without a promo',
    product: 'Colombia Supremo',
    quantity: 1,
    promo: undefined,
    subtotal: '$15.00',
    discount: undefined,
    shipping: '$5.00',
    total: '$20.00',
  },
  {
    title: 'two House Espresso Blends qualify for free shipping',
    product: 'House Espresso Blend',
    quantity: 2,
    promo: undefined,
    subtotal: '$50.00',
    discount: undefined,
    shipping: 'Free',
    total: '$50.00',
  },
  {
    title: 'three Ethiopia Yirgacheffe with SAVE10',
    product: 'Ethiopia Yirgacheffe',
    quantity: 3,
    promo: 'save10',
    subtotal: '$54.00',
    discount: '-$5.40',
    shipping: '$5.00',
    total: '$53.60',
  },
];

for (const example of examples) {
  test(`calculates the documented example: ${example.title}`, async ({ page }) => {
    await addToCart(page, example.product, example.quantity);
    if (example.promo) {
      await applyPromo(page, example.promo);
      await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    }

    await expectTotals(page, example);
  });
}

test('SAVE10 works at exactly the $30 minimum and shows a negative discount', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');

  await expect(cart(page).getByRole('status')).toHaveText('SAVE10 applied: 10% off');
  await expectTotals(page, {
    subtotal: '$30.00',
    discount: '-$3.00',
    shipping: '$5.00',
    total: '$32.00',
  });
});

test('SAVE10 is rejected below $30 and gives no discount', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo');
  await applyPromo(page, 'SAVE10');

  await expect(cart(page).getByRole('status')).toHaveText(
    'SAVE10 requires a subtotal of $30.00 or more',
  );
  await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
});

test('an unknown promo code is invalid and does not alter the totals', async ({ page }) => {
  await addToCart(page, 'House Espresso Blend', 2);
  await applyPromo(page, 'SAVE20');

  await expect(cart(page).getByRole('status')).toHaveText('Invalid promo code');
  await expectTotals(page, { subtotal: '$50.00', shipping: 'Free', total: '$50.00' });
});

test('the discount is withdrawn when the subtotal later falls below $30', async ({ page }) => {
  await addToCart(page, 'Colombia Supremo', 2);
  await applyPromo(page, 'SAVE10');
  await expectTotals(page, {
    subtotal: '$30.00',
    discount: '-$3.00',
    shipping: '$5.00',
    total: '$32.00',
  });

  await cartLine(page, 'Colombia Supremo')
    .getByRole('button', { name: 'Decrease quantity of Colombia Supremo', exact: true })
    .click();

  await expectTotals(page, { subtotal: '$15.00', shipping: '$5.00', total: '$20.00' });
});

test('free shipping uses the discounted subtotal, on both sides of the $50 threshold', async ({
  page,
}) => {
  // $58 - $5.80 = $52.20, so shipping remains free after the discount.
  await addToCart(page, 'House Espresso Blend', 2);
  await addToCart(page, 'Chamomile');
  await applyPromo(page, 'SAVE10');
  await expectTotals(page, {
    subtotal: '$58.00',
    discount: '-$5.80',
    shipping: 'Free',
    total: '$52.20',
  });

  // Removing the tea leaves $50 - $5 = $45, so shipping is no longer free.
  await cartLine(page, 'Chamomile')
    .getByRole('button', { name: 'Remove Chamomile', exact: true })
    .click();
  await expectTotals(page, {
    subtotal: '$50.00',
    discount: '-$5.00',
    shipping: '$5.00',
    total: '$50.00',
  });
});
