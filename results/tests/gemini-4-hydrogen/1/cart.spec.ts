import { test, expect, type Page } from '@playwright/test';

function getProductCard(page: Page, name: string) {
  return page.getByRole('list', { name: 'Products' }).getByRole('listitem', { name });
}

function getCartRegion(page: Page) {
  return page.getByRole('complementary', { name: 'Cart' });
}

function getCartLine(page: Page, name: string) {
  return page.getByRole('list', { name: 'Cart items' }).getByRole('listitem', { name });
}

test.describe('Cart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('starts empty with Cart (0) in header and Checkout disabled', async ({ page }) => {
    await expect(page.getByRole('banner')).toContainText('Cart (0)');
    const cart = getCartRegion(page);
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('adding products updates quantity, line total, header unit count, and cart controls', async ({
    page,
  }) => {
    const cart = getCartRegion(page);
    const banner = page.getByRole('banner');

    await getProductCard(page, 'Ethiopia Yirgacheffe')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    await expect(banner).toContainText('Cart (1)');
    await expect(cart.getByText('Your cart is empty')).toBeHidden();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeEnabled();

    const ethiopiaLine = getCartLine(page, 'Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('Ethiopia Yirgacheffe');
    await expect(ethiopiaLine).toContainText('$18.00');
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Decrease quantity of Ethiopia Yirgacheffe' })
    ).toBeVisible();
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Increase quantity of Ethiopia Yirgacheffe' })
    ).toBeVisible();
    await expect(
      ethiopiaLine.getByRole('button', { name: 'Remove Ethiopia Yirgacheffe' })
    ).toBeVisible();

    // Add same product again -> quantity 2, line total $36.00
    await getProductCard(page, 'Ethiopia Yirgacheffe')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    await expect(banner).toContainText('Cart (2)');
    await expect(ethiopiaLine).toContainText('$36.00');
    await expect(ethiopiaLine).toContainText('2');

    // Add a second distinct product -> header counts total units (3), not number of products (2)
    await getProductCard(page, 'Chamomile')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    await expect(banner).toContainText('Cart (3)');
    const chamomileLine = getCartLine(page, 'Chamomile');
    await expect(chamomileLine).toContainText('$8.00');
  });

  test('enforces stock limit by disabling Add to cart and Increase buttons when max stock is reached', async ({
    page,
  }) => {
    // Pour-Over Kettle has stock 2
    const kettleCard = getProductCard(page, 'Pour-Over Kettle');
    const kettleAdd = kettleCard.getByRole('button', { name: 'Add to cart' });

    await kettleAdd.click();
    await expect(kettleAdd).toBeEnabled();
    const kettleLine = getCartLine(page, 'Pour-Over Kettle');
    const kettleInc = kettleLine.getByRole('button', {
      name: 'Increase quantity of Pour-Over Kettle',
    });
    const kettleDec = kettleLine.getByRole('button', {
      name: 'Decrease quantity of Pour-Over Kettle',
    });
    await expect(kettleInc).toBeEnabled();

    await kettleInc.click();
    await expect(kettleLine).toContainText('$90.00');
    await expect(kettleAdd).toBeDisabled();
    await expect(kettleInc).toBeDisabled();

    // Decreasing re-enables both buttons
    await kettleDec.click();
    await expect(kettleAdd).toBeEnabled();
    await expect(kettleInc).toBeEnabled();

    // Re-add via catalog button up to stock 2
    await kettleAdd.click();
    await expect(kettleAdd).toBeDisabled();
    await expect(kettleInc).toBeDisabled();
  });

  test('enforces stock limits across other products', async ({ page }) => {
    const stockLimits: Array<{ name: string; stock: number }> = [
      { name: 'House Espresso Blend', stock: 3 },
      { name: 'Ceramic Dripper', stock: 4 },
      { name: 'Ethiopia Yirgacheffe', stock: 5 },
      { name: 'Chamomile', stock: 6 },
      { name: 'Sencha Green Tea', stock: 8 },
      { name: 'Colombia Supremo', stock: 10 },
    ];

    for (const item of stockLimits) {
      const addButton = getProductCard(page, item.name).getByRole('button', {
        name: 'Add to cart',
      });
      await addButton.click();
      const line = getCartLine(page, item.name);
      const incButton = line.getByRole('button', { name: `Increase quantity of ${item.name}` });

      for (let i = 1; i < item.stock; i++) {
        await expect(addButton).toBeEnabled();
        await expect(incButton).toBeEnabled();
        await incButton.click();
      }

      await expect(addButton).toBeDisabled();
      await expect(incButton).toBeDisabled();

      await line.getByRole('button', { name: `Remove ${item.name}` }).click();
      await expect(addButton).toBeEnabled();
    }
  });

  test('decreasing quantity at 1 removes the line and Remove button removes only that line', async ({
    page,
  }) => {
    const cart = getCartRegion(page);
    const banner = page.getByRole('banner');

    await getProductCard(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    await getProductCard(page, 'Chamomile')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    await getProductCard(page, 'Chamomile')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    await expect(banner).toContainText('Cart (3)');

    // Remove Chamomile only -> Colombia Supremo stays
    await getCartLine(page, 'Chamomile')
      .getByRole('button', { name: 'Remove Chamomile' })
      .click();
    await expect(getCartLine(page, 'Chamomile')).toHaveCount(0);
    await expect(getCartLine(page, 'Colombia Supremo')).toBeVisible();
    await expect(banner).toContainText('Cart (1)');

    // Decrease Colombia Supremo from 1 -> removes line, cart becomes empty
    await getCartLine(page, 'Colombia Supremo')
      .getByRole('button', { name: 'Decrease quantity of Colombia Supremo' })
      .click();
    await expect(getCartLine(page, 'Colombia Supremo')).toHaveCount(0);
    await expect(banner).toContainText('Cart (0)');
    await expect(cart.getByText('Your cart is empty')).toBeVisible();
    await expect(cart.getByRole('button', { name: 'Checkout' })).toBeDisabled();
  });

  test('cart contents survive page reload but promo code does not', async ({ page }) => {
    const cart = getCartRegion(page);

    await getProductCard(page, 'Ethiopia Yirgacheffe')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    await getProductCard(page, 'Ethiopia Yirgacheffe')
      .getByRole('button', { name: 'Add to cart' })
      .click();
    await getProductCard(page, 'Chamomile')
      .getByRole('button', { name: 'Add to cart' })
      .click();

    await cart.getByRole('textbox', { name: 'Promo code' }).fill('SAVE10');
    await cart.getByRole('button', { name: 'Apply' }).click();
    await expect(cart.getByRole('status')).toHaveText('SAVE10 applied: 10% off');
    await expect(cart).toContainText('-$4.40');

    await page.reload();

    await expect(page.getByRole('banner')).toContainText('Cart (3)');
    await expect(getCartLine(page, 'Ethiopia Yirgacheffe')).toContainText('$36.00');
    await expect(getCartLine(page, 'Chamomile')).toContainText('$8.00');
    await expect(cart.getByRole('status')).toHaveText('');
    await expect(cart.getByRole('term').filter({ hasText: /^Discount$/ })).toHaveCount(0);
    await expect(cart.getByRole('textbox', { name: 'Promo code' })).toHaveValue('');
  });
});
