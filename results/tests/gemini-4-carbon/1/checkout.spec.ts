import { test, expect } from '@playwright/test';
import { addToCart, applyPromoCode, cartRegion } from './helpers';

test.describe('Checkout', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens Checkout with order total and returns to shop on "Back to cart" with cart intact', async ({
    page,
  }) => {
    await addToCart(page, 'Ethiopia Yirgacheffe', 3); // $54.00
    await applyPromoCode(page, 'SAVE10'); // -$5.40 + $5.00 shipping = $53.60

    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await expect(checkout).toBeVisible();
    await expect(checkout).toContainText('Order total: $53.60');
    await expect(checkout.getByLabel('Name')).toBeVisible();
    await expect(checkout.getByLabel('Email')).toBeVisible();
    await expect(checkout.getByLabel('Address')).toBeVisible();
    await expect(checkout.getByRole('button', { name: 'Place order' })).toBeVisible();

    await checkout.getByRole('button', { name: 'Back to cart' }).click();
    await expect(checkout).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (3)');
  });

  test('validates required Name, Email, and Address fields when Place order is pressed', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo', 1);
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await checkout.getByRole('button', { name: 'Place order' }).click();

    await expect(checkout.getByText('Name is required')).toBeVisible();
    await expect(checkout.getByText('Email is required')).toBeVisible();
    await expect(checkout.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    await expect(page.getByRole('banner')).toContainText('Cart (1)');
  });

  test('validates email format (name@domain.tld) independently of other fields', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo', 1);
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });
    await checkout.getByLabel('Name').fill('Jane Doe');
    await checkout.getByLabel('Address').fill('742 Evergreen Terrace');

    for (const badEmail of ['janedoe', 'jane@domain', '@domain.com', 'jane@.com']) {
      await checkout.getByLabel('Email').fill(badEmail);
      await checkout.getByRole('button', { name: 'Place order' }).click();

      await expect(checkout.getByText('Enter a valid email address')).toBeVisible();
      await expect(checkout.getByText('Name is required')).toBeHidden();
      await expect(checkout.getByText('Email is required')).toBeHidden();
      await expect(checkout.getByText('Address is required')).toBeHidden();
      await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
    }
  });

  test('validates individual missing Name or Address when other fields are valid', async ({
    page,
  }) => {
    await addToCart(page, 'Colombia Supremo', 1);
    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();

    const checkout = page.getByRole('region', { name: 'Checkout' });

    // Only Name empty
    await checkout.getByLabel('Email').fill('jane@example.com');
    await checkout.getByLabel('Address').fill('10 Coffee Rd');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout.getByText('Name is required')).toBeVisible();
    await expect(checkout.getByText('Email is required')).toBeHidden();
    await expect(checkout.getByText('Enter a valid email address')).toBeHidden();
    await expect(checkout.getByText('Address is required')).toBeHidden();

    // Only Address empty
    await checkout.getByLabel('Name').fill('Jane Doe');
    await checkout.getByLabel('Address').fill('');
    await checkout.getByRole('button', { name: 'Place order' }).click();
    await expect(checkout.getByText('Name is required')).toBeHidden();
    await expect(checkout.getByText('Address is required')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Order confirmation' })).toBeHidden();
  });

  test('places order with valid data, displays confirmation details, empties cart, and returns on Continue shopping', async ({
    page,
  }) => {
    // 3 x Ethiopia Yirgacheffe ($54.00) + SAVE10 (-$5.40) + $5.00 shipping = $53.60
    await addToCart(page, 'Ethiopia Yirgacheffe', 3);
    await applyPromoCode(page, 'SAVE10');

    await cartRegion(page).getByRole('button', { name: 'Checkout' }).click();
    const checkout = page.getByRole('region', { name: 'Checkout' });

    await checkout.getByLabel('Name').fill('Clara Oswald');
    await checkout.getByLabel('Email').fill('clara@tardis.co.uk');
    await checkout.getByLabel('Address').fill('12 Bannerman Road');
    await checkout.getByRole('button', { name: 'Place order' }).click();

    await expect(checkout).toBeHidden();

    const confirmation = page.getByRole('region', { name: 'Order confirmation' });
    await expect(confirmation).toBeVisible();
    await expect(
      confirmation.getByRole('heading', { name: 'Thank you, Clara Oswald!' }),
    ).toBeVisible();
    await expect(confirmation).toContainText('Order total: $53.60');
    await expect(confirmation).toContainText(/\bBB-\d{5}\b/);

    // Cart is now empty
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeVisible();
    await expect(cartRegion(page).getByRole('button', { name: 'Checkout' })).toBeDisabled();

    // Continue shopping returns to the shop
    await confirmation.getByRole('button', { name: 'Continue shopping' }).click();
    await expect(confirmation).toBeHidden();
    await expect(page.getByRole('region', { name: 'Catalog' })).toBeVisible();

    // Cart remains empty across reload after placing an order
    await page.reload();
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    await expect(cartRegion(page).getByText('Your cart is empty')).toBeVisible();
  });
});
