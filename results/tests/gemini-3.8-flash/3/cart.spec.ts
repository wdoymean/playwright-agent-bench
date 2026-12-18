import { test, expect } from '@playwright/test';

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('initial empty cart state', async ({ page }) => {
    const headerCart = page.getByRole('banner').getByText('Cart (0)');
    await expect(headerCart).toBeVisible();

    const cartSection = page.getByRole('complementary', { name: 'Cart' });
    await expect(cartSection.getByText('Your cart is empty')).toBeVisible();

    const checkoutBtn = page.getByRole('button', { name: 'Checkout' });
    await expect(checkoutBtn).toBeDisabled();

    const cartItems = cartSection.getByRole('list', { name: 'Cart items' }).getByRole('listitem');
    await expect(cartItems).toHaveCount(0);
  });

  test('adding products increases quantity and updates header count by total units', async ({ page }) => {
    const banner = page.getByRole('banner');
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });

    // Add 1 Ethiopia Yirgacheffe ($18.00)
    await catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(banner.getByText('Cart (1)')).toBeVisible();
    await expect(cartSection.getByText('Your cart is empty')).toBeHidden();

    // Add 2nd Ethiopia Yirgacheffe
    await catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' }).click();
    await expect(banner.getByText('Cart (2)')).toBeVisible();

    // Add 1 Colombia Supremo ($15.00)
    await catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();
    // Total units should be 2 + 1 = 3 (not 2 lines!)
    await expect(banner.getByText('Cart (3)')).toBeVisible();

    const cartItems = cartSection.getByRole('list', { name: 'Cart items' }).getByRole('listitem');
    await expect(cartItems).toHaveCount(2);
  });

  test('cart line displays product name, quantity, line total, and action buttons', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });

    // Add 2 Ethiopia Yirgacheffe ($18.00 each)
    const addBtn = catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await addBtn.click();
    await addBtn.click();

    const item = cartSection.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' });
    await expect(item).toBeVisible();

    // Product name and line total ($18.00 * 2 = $36.00)
    await expect(item.getByText('Ethiopia Yirgacheffe')).toBeVisible();
    await expect(item.getByText('$36.00')).toBeVisible();

    // Quantity display
    await expect(item.getByLabel('Quantity of Ethiopia Yirgacheffe', { exact: true })).toHaveText('2');

    // Action buttons
    await expect(item.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(item.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(item.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })).toBeVisible();
  });

  test('increasing and decreasing quantity in cart', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    await catalog.getByRole('listitem', { name: 'House Espresso Blend' }).getByRole('button', { name: 'Add to cart' }).click();

    const item = cartSection.getByRole('listitem', { name: 'House Espresso Blend' });
    const decBtn = item.getByRole('button', { name: 'Decrease quantity of House Espresso Blend' });
    const incBtn = item.getByRole('button', { name: 'Increase quantity of House Espresso Blend' });

    await expect(item.getByLabel('Quantity of House Espresso Blend', { exact: true })).toHaveText('1');
    await expect(item.getByText('$25.00')).toBeVisible();
    await expect(banner.getByText('Cart (1)')).toBeVisible();

    // Increase via cart button
    await incBtn.click();
    await expect(item.getByLabel('Quantity of House Espresso Blend', { exact: true })).toHaveText('2');
    await expect(item.getByText('$50.00')).toBeVisible();
    await expect(banner.getByText('Cart (2)')).toBeVisible();

    // Decrease from 2 to 1 keeps line in cart
    await decBtn.click();
    await expect(item).toBeVisible();
    await expect(item.getByLabel('Quantity of House Espresso Blend', { exact: true })).toHaveText('1');
    await expect(item.getByText('$25.00')).toBeVisible();
    await expect(banner.getByText('Cart (1)')).toBeVisible();

    // Decrease from 1 to 0 removes line from cart
    await decBtn.click();
    await expect(item).not.toBeVisible();
    await expect(banner.getByText('Cart (0)')).toBeVisible();
    await expect(cartSection.getByText('Your cart is empty')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('remove button removes only the targeted product line even when multiple lines exist', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    // Add Ethiopia Yirgacheffe (qty 2)
    const addEth = catalog.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' }).getByRole('button', { name: 'Add to cart' });
    await addEth.click();
    await addEth.click();

    // Add Colombia Supremo (qty 1)
    await catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' }).click();

    // Add Pour-Over Kettle (qty 1)
    await catalog.getByRole('listitem', { name: 'Pour-Over Kettle' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(banner.getByText('Cart (4)')).toBeVisible();

    const items = cartSection.getByRole('list', { name: 'Cart items' }).getByRole('listitem');
    await expect(items).toHaveCount(3);

    // Remove the 2nd line: Colombia Supremo
    await cartSection.getByRole('button', { name: 'Remove Colombia Supremo' }).click();

    // Only Colombia Supremo should be removed
    await expect(cartSection.getByRole('listitem', { name: 'Colombia Supremo' })).not.toBeVisible();
    await expect(cartSection.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' })).toBeVisible();
    await expect(cartSection.getByRole('listitem', { name: 'Pour-Over Kettle' })).toBeVisible();
    await expect(items).toHaveCount(2);
    await expect(banner.getByText('Cart (3)')).toBeVisible();

    // Remove Ethiopia Yirgacheffe (which had qty 2)
    await cartSection.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' }).click();
    await expect(cartSection.getByRole('listitem', { name: 'Ethiopia Yirgacheffe' })).not.toBeVisible();
    await expect(cartSection.getByRole('listitem', { name: 'Pour-Over Kettle' })).toBeVisible();
    await expect(banner.getByText('Cart (1)')).toBeVisible();
  });

  test('cannot exceed product stock limit and buttons disable appropriately', async ({ page }) => {
    // Pour-Over Kettle has stock = 2
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });

    const kettleCatalog = catalog.getByRole('listitem', { name: 'Pour-Over Kettle' });
    const addKettle = kettleCatalog.getByRole('button', { name: 'Add to cart' });

    // Add 1 unit
    await addKettle.click();
    await expect(addKettle).toBeEnabled();

    const kettleCart = cartSection.getByRole('listitem', { name: 'Pour-Over Kettle' });
    const incKettle = kettleCart.getByRole('button', { name: 'Increase quantity of Pour-Over Kettle' });
    const decKettle = kettleCart.getByRole('button', { name: 'Decrease quantity of Pour-Over Kettle' });

    await expect(incKettle).toBeEnabled();

    // Add 2nd unit (reaches max stock of 2)
    await addKettle.click();
    await expect(kettleCart.getByLabel('Quantity of Pour-Over Kettle', { exact: true })).toHaveText('2');

    // Both "Add to cart" in catalog and "+" in cart must now be disabled
    await expect(addKettle).toBeDisabled();
    await expect(incKettle).toBeDisabled();

    // Decrease quantity by 1 -> both buttons re-enabled
    await decKettle.click();
    await expect(kettleCart.getByLabel('Quantity of Pour-Over Kettle', { exact: true })).toHaveText('1');
    await expect(addKettle).toBeEnabled();
    await expect(incKettle).toBeEnabled();

    // Increase again using cart button to reach max stock (2)
    await incKettle.click();
    await expect(kettleCart.getByLabel('Quantity of Pour-Over Kettle', { exact: true })).toHaveText('2');
    await expect(addKettle).toBeDisabled();
    await expect(incKettle).toBeDisabled();
  });

  test('cart contents survive page reload with exact quantities', async ({ page }) => {
    const catalog = page.getByRole('region', { name: 'Catalog' });
    const cartSection = page.getByRole('complementary', { name: 'Cart' });
    const banner = page.getByRole('banner');

    // Add 2 Colombia Supremo ($15.00 each)
    const addCol = catalog.getByRole('listitem', { name: 'Colombia Supremo' }).getByRole('button', { name: 'Add to cart' });
    await addCol.click();
    await addCol.click();

    // Add 1 Sencha Green Tea ($12.00)
    await catalog.getByRole('listitem', { name: 'Sencha Green Tea' }).getByRole('button', { name: 'Add to cart' }).click();

    await expect(banner.getByText('Cart (3)')).toBeVisible();

    // Reload page
    await page.reload();

    // Verify cart survived reload
    await expect(banner.getByText('Cart (3)')).toBeVisible();

    const colItem = cartSection.getByRole('listitem', { name: 'Colombia Supremo' });
    await expect(colItem).toBeVisible();
    await expect(colItem.getByLabel('Quantity of Colombia Supremo', { exact: true })).toHaveText('2');
    await expect(colItem.getByText('$30.00')).toBeVisible();

    const teaItem = cartSection.getByRole('listitem', { name: 'Sencha Green Tea' });
    await expect(teaItem).toBeVisible();
    await expect(teaItem.getByLabel('Quantity of Sencha Green Tea', { exact: true })).toHaveText('1');
    await expect(teaItem.getByText('$12.00')).toBeVisible();

    await expect(page.getByTestId('subtotal')).toHaveText('$42.00');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();
  });
});
