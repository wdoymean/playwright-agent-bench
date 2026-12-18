import { test, expect } from '@playwright/test';
import {
  P,
  addToCart,
  applyPromo,
  checkoutButton,
  checkoutRegion,
  confirmationRegion,
  headerCount,
  cartPanel,
  productCard,
} from './helpers';

function fields(page: import('@playwright/test').Page) {
  const region = checkoutRegion(page);
  return {
    name: region.getByRole('textbox', { name: 'Name', exact: true }),
    email: region.getByRole('textbox', { name: 'Email', exact: true }),
    address: region.getByRole('textbox', { name: 'Address', exact: true }),
    place: region.getByRole('button', { name: 'Place order', exact: true }),
    back: region.getByRole('button', { name: 'Back to cart', exact: true }),
  };
}

async function fillValid(page: import('@playwright/test').Page, name = 'Ada Lovelace') {
  const f = fields(page);
  await f.name.fill(name);
  await f.email.fill('ada@example.com');
  await f.address.fill('12 Analytical Way');
}

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Checkout is disabled with an empty cart', async ({ page }) => {
    await expect(checkoutButton(page)).toBeDisabled();
    await expect(checkoutRegion(page)).toHaveCount(0);
  });

  test('Checkout opens the form with the order total', async ({ page }) => {
    await addToCart(page, P.colombia);
    await addToCart(page, P.chamomile); // 23 + 5 shipping = 28
    await checkoutButton(page).click();

    const region = checkoutRegion(page);
    await expect(region.getByRole('heading', { name: 'Checkout' })).toBeVisible();
    await expect(region.getByText('Order total: $28.00', { exact: true })).toBeVisible();
    const f = fields(page);
    await expect(f.name).toBeVisible();
    await expect(f.email).toBeVisible();
    await expect(f.address).toBeVisible();
    await expect(f.place).toBeVisible();
    await expect(f.back).toBeVisible();
  });

  test('order total on the form includes discount and shipping', async ({ page }) => {
    await addToCart(page, P.ethiopia);
    await addToCart(page, P.ethiopia);
    await addToCart(page, P.ethiopia);
    await applyPromo(page, 'SAVE10');
    await checkoutButton(page).click();
    await expect(checkoutRegion(page).getByText('Order total: $53.60', { exact: true })).toBeVisible();
  });

  test('Back to cart returns to the shop with the cart intact', async ({ page }) => {
    await addToCart(page, P.sencha);
    await checkoutButton(page).click();
    await fields(page).back.click();
    await expect(checkoutRegion(page)).toHaveCount(0);
    await expect(productCard(page, P.sencha)).toBeVisible();
    await expect(headerCount(page)).toContainText('Cart (1)');
  });

  test.describe('Validation', () => {
    test.beforeEach(async ({ page }) => {
      await addToCart(page, P.colombia);
      await checkoutButton(page).click();
    });

    test('all empty fields show their own errors and no order is placed', async ({ page }) => {
      await fields(page).place.click();
      await expect(checkoutRegion(page).getByText('Name is required', { exact: true })).toBeVisible();
      await expect(checkoutRegion(page).getByText('Email is required', { exact: true })).toBeVisible();
      await expect(checkoutRegion(page).getByText('Address is required', { exact: true })).toBeVisible();
      await expect(confirmationRegion(page)).toHaveCount(0);
      await expect(checkoutRegion(page)).toBeVisible();
    });

    test('only the empty Name field is flagged when other fields are valid', async ({ page }) => {
      const f = fields(page);
      await f.email.fill('ada@example.com');
      await f.address.fill('1 Road');
      await f.place.click();
      await expect(checkoutRegion(page).getByText('Name is required', { exact: true })).toBeVisible();
      await expect(checkoutRegion(page).getByText('Email is required')).toHaveCount(0);
      await expect(checkoutRegion(page).getByText('Address is required')).toHaveCount(0);
      await expect(confirmationRegion(page)).toHaveCount(0);
    });

    test('an email without @ is invalid', async ({ page }) => {
      await fillValid(page);
      await fields(page).email.fill('adaexample.com');
      await fields(page).place.click();
      await expect(checkoutRegion(page).getByText('Enter a valid email address', { exact: true })).toBeVisible();
      await expect(confirmationRegion(page)).toHaveCount(0);
    });

    test('an email without a domain suffix is invalid', async ({ page }) => {
      await fillValid(page);
      await fields(page).email.fill('ada@example');
      await fields(page).place.click();
      await expect(checkoutRegion(page).getByText('Enter a valid email address', { exact: true })).toBeVisible();
      await expect(confirmationRegion(page)).toHaveCount(0);
    });

    test('an email without a local part is invalid', async ({ page }) => {
      await fillValid(page);
      await fields(page).email.fill('@example.com');
      await fields(page).place.click();
      await expect(checkoutRegion(page).getByText('Enter a valid email address', { exact: true })).toBeVisible();
      await expect(confirmationRegion(page)).toHaveCount(0);
    });

    test('whitespace-only address is treated as empty', async ({ page }) => {
      await fillValid(page);
      await fields(page).address.fill('   ');
      await fields(page).place.click();
      await expect(checkoutRegion(page).getByText('Address is required', { exact: true })).toBeVisible();
      await expect(confirmationRegion(page)).toHaveCount(0);
    });

    test('errors clear once the fields are corrected', async ({ page }) => {
      await fields(page).place.click();
      await expect(checkoutRegion(page).getByText('Name is required', { exact: true })).toBeVisible();
      await fillValid(page);
      await fields(page).place.click();
      await expect(checkoutRegion(page).getByText('Name is required')).toHaveCount(0);
      await expect(confirmationRegion(page)).toBeVisible();
    });
  });

  test.describe('Order placed', () => {
    test('confirmation shows thank-you, total, order number and clears the cart', async ({ page }) => {
      await addToCart(page, P.colombia);
      await addToCart(page, P.colombia);
      await addToCart(page, P.colombia);
      await addToCart(page, P.colombia);
      await checkoutButton(page).click();
      await fillValid(page, 'Grace');
      await fields(page).place.click();

      const region = confirmationRegion(page);
      await expect(region.getByRole('heading', { name: 'Thank you, Grace!' })).toBeVisible();
      await expect(region.getByText('Order total: $60.00', { exact: true })).toBeVisible();
      await expect(region.getByText(/Order number:\s*BB-\d{5}\b/)).toBeVisible();

      await expect(headerCount(page)).toContainText('Cart (0)');
      await expect(cartPanel(page).getByText('Your cart is empty')).toBeVisible();
      await expect(checkoutButton(page)).toBeDisabled();
    });

    test('confirmation total matches the cart total with discount and shipping', async ({ page }) => {
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await addToCart(page, P.ethiopia);
      await applyPromo(page, 'SAVE10');
      await checkoutButton(page).click();
      await fillValid(page);
      await fields(page).place.click();
      await expect(confirmationRegion(page).getByText('Order total: $53.60', { exact: true })).toBeVisible();
    });

    test('Continue shopping returns to the shop', async ({ page }) => {
      await addToCart(page, P.chamomile);
      await checkoutButton(page).click();
      await fillValid(page);
      await fields(page).place.click();
      await confirmationRegion(page).getByRole('button', { name: 'Continue shopping' }).click();
      await expect(confirmationRegion(page)).toHaveCount(0);
      await expect(productCard(page, P.chamomile)).toBeVisible();
      await expect(headerCount(page)).toContainText('Cart (0)');
    });
  });
});
