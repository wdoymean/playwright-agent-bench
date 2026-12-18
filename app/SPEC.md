# Bean & Brew: web shop specification

A single-page shop for coffee, tea and brewing gear. The page is served at `/`.

## Catalog

The catalog lists these products, in this order by default ("Featured"):

| Product | Category | Price | In stock |
|---|---|---|---|
| Ethiopia Yirgacheffe | Coffee | $18.00 | 5 |
| Colombia Supremo | Coffee | $15.00 | 10 |
| House Espresso Blend | Coffee | $25.00 | 3 |
| Sencha Green Tea | Tea | $12.00 | 8 |
| Earl Grey | Tea | $9.50 | 0 |
| Chamomile | Tea | $8.00 | 6 |
| Pour-Over Kettle | Gear | $45.00 | 2 |
| Ceramic Dripper | Gear | $22.00 | 4 |

Each product card shows the name, category, price and an "Add to cart" button. Stock counts are not shown.

- **Search**: the "Search" field filters products by name. Matching is a case-insensitive substring match.
  When nothing matches, the page shows "No products found".
- **Category**: the "Category" select has All, Coffee, Tea and Gear. Choosing a category shows only its products.
- **Sort by**: Featured (the order above), "Price: low to high", "Price: high to low".
- Search, category and sort work together.
- **Out of stock**: a product with zero stock shows "Out of stock" and its "Add to cart" button is disabled.

## Cart

- "Add to cart" adds one unit. If the product is already in the cart, its quantity goes up by one.
- A customer cannot have more units of a product in the cart than are in stock. When the cart holds all units
  in stock, the product's "Add to cart" button and the cart's increase button for it are disabled.
- The header shows "Cart (N)", where N is the total number of units in the cart (not the number of products).
- Each cart line shows the product name, its quantity, the line total (price × quantity) and three buttons:
  "Decrease quantity of <product>", "Increase quantity of <product>" and "Remove <product>".
- Decreasing the quantity of a line with quantity 1 removes the line from the cart.
- "Remove <product>" removes that product's line only.
- With an empty cart, the cart shows "Your cart is empty" and the "Checkout" button is disabled.
- The cart contents survive a page reload. The promo code does not.

## Totals

The cart shows Subtotal, Discount (only when there is a discount), Shipping and Total. Money is shown as `$12.34`.

- **Subtotal**: the sum of the line totals.
- **Promo code**: the code `SAVE10` gives 10% off the subtotal. Codes are case-insensitive (`save10` works too).
  - It can only be applied when the subtotal is $30.00 or more. Otherwise the message is
    "SAVE10 requires a subtotal of $30.00 or more" and no discount is given.
  - On success the message is "SAVE10 applied: 10% off".
  - Any other code shows "Invalid promo code".
  - The discount is shown as a negative amount, for example `-$5.40`. If the subtotal later drops below $30.00,
    the discount is no longer given.
- **Shipping**: $5.00. Shipping is free ("Free") when the subtotal after the discount is $50.00 or more.
- **Total**: subtotal - discount + shipping.

Examples:

| Cart | Promo | Subtotal | Discount | Shipping | Total |
|---|---|---|---|---|---|
| 1 × Colombia Supremo | none | $15.00 | none | $5.00 | $20.00 |
| 2 × House Espresso Blend | none | $50.00 | none | Free | $50.00 |
| 3 × Ethiopia Yirgacheffe | SAVE10 | $54.00 | -$5.40 | $5.00 | $53.60 |

## Checkout

"Checkout" opens the Checkout page with the order total and a form: Name, Email, Address, and a "Place order" button.
"Back to cart" returns to the shop.

Validation happens when "Place order" is pressed. Each field shows its own error and the order is not placed:

- Name empty: "Name is required"
- Email empty: "Email is required"
- Email not in the form `name@domain.tld`: "Enter a valid email address"
- Address empty: "Address is required"

With valid data the order is placed and the confirmation page shows:

- the heading "Thank you, <name>!";
- "Order total: $X.XX" with the same total as the cart (discount and shipping included);
- an order number in the form `BB-12345`;
- a "Continue shopping" button that returns to the shop.

After an order is placed, the cart is empty.
