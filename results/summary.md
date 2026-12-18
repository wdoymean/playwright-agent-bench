# Results

Generated 2026-12-18T19:42. 32 bugs; a bug is caught when a test that passed 3 times on the correct app fails.

| Model | Runs | Finished | Green | Bugs caught, mean (min-max) | Tests | Cost, $ | Input tok, k | Output tok, k | Turns | Minutes | Test runs | Snapshots |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Reference suite (no model) | 3 | 3 | 3 | 32.0 (32-32) | 19.0 | 0.000 | 0 | 0 | 3.0 | 0.1 | 1.0 | 0.0 |
| Claude Opus 5.5 | 3 | 3 | 3 | 31.7 (31-32) | 31.3 | 0.838 | 217 | 26 | 9.0 | 3.4 | 2.7 | 4.3 |
| Claude Sonnet 5.5 | 3 | 3 | 3 | 31.3 (31-32) | 49.0 | 0.452 | 255 | 30 | 11.0 | 3.2 | 3.0 | 5.0 |
| Claude Haiku 5.5 | 3 | 3 | 3 | 31.0 (31-31) | 48.3 | 0.032 | 458 | 42 | 16.0 | 3.0 | 3.3 | 6.7 |
| Gemini 4 Carbon | 3 | 3 | 3 | 32.0 (32-32) | 22.7 | 0.975 | 348 | 30 | 15.7 | 5.9 | 3.7 | 10.0 |
| Gemini 4 Hydrogen | 3 | 3 | 3 | 31.3 (31-32) | 20.3 | 0.248 | 238 | 22 | 12.0 | 1.9 | 3.0 | 8.3 |
| Gemini 3.8 Flash | 3 | 3 | 3 | 31.3 (31-32) | 31.3 | 0.299 | 1076 | 32 | 44.0 | 5.5 | 10.0 | 20.7 |
| Kimi K3.1 Pro | 3 | 3 | 3 | 31.7 (31-32) | 22.7 | 1.052 | 398 | 26 | 18.7 | 3.2 | 5.0 | 7.3 |
| GLM 5.4 | 3 | 3 | 3 | 32.0 (32-32) | 45.7 | 1.708 | 1056 | 52 | 28.0 | 6.5 | 5.3 | 4.3 |
| DeepSeek V4.1 Flash | 3 | 2 | 3 | 31.3 (31-32) | 43.0 | 0.511 | 1522 | 45 | 45.3 | 4.1 | 6.7 | 17.0 |
| MiniMax M3.1 Flash | 3 | 3 | 3 | 32.0 (32-32) | 49.3 | 0.362 | 2215 | 50 | 48.7 | 12.2 | 10.7 | 12.0 |
| MiMo V2.6 Flash | 3 | 3 | 3 | 30.3 (30-31) | 34.3 | 0.104 | 666 | 39 | 20.7 | 6.3 | 3.0 | 18.0 |

## Code

| Model | Lines | expect | getByRole/Label/Text | getByTestId | locator()/CSS/XPath | waitForTimeout | Flaky tests | Failing tests |
|---|---|---|---|---|---|---|---|---|
| Reference suite (no model) | 152.0 | 47.0 | 61.0 | 18.0 | 0.0 | 0.0 | 0.0 | 0.0 |
| Claude Opus 5.5 | 360.7 | 147.3 | 90.3 | 1.7 | 2.0 | 0.0 | 0.0 | 0.0 |
| Claude Sonnet 5.5 | 460.7 | 177.3 | 118.7 | 2.7 | 2.0 | 0.0 | 0.0 | 0.0 |
| Claude Haiku 5.5 | 535.0 | 130.0 | 93.0 | 0.0 | 3.0 | 0.0 | 0.0 | 0.0 |
| Gemini 4 Carbon | 613.3 | 147.3 | 120.7 | 0.0 | 5.7 | 0.0 | 0.0 | 0.0 |
| Gemini 4 Hydrogen | 525.7 | 145.3 | 166.0 | 0.0 | 5.3 | 0.0 | 0.0 | 0.0 |
| Gemini 3.8 Flash | 609.3 | 192.7 | 264.3 | 35.7 | 19.0 | 0.0 | 0.0 | 0.0 |
| Kimi K3.1 Pro | 422.0 | 79.3 | 94.7 | 0.3 | 3.3 | 0.0 | 0.0 | 0.0 |
| GLM 5.4 | 812.0 | 232.0 | 56.7 | 7.7 | 2.7 | 0.0 | 0.0 | 0.0 |
| DeepSeek V4.1 Flash | 717.3 | 156.3 | 76.3 | 0.0 | 3.0 | 0.0 | 0.0 | 0.0 |
| MiniMax M3.1 Flash | 694.7 | 176.0 | 88.3 | 6.3 | 6.3 | 0.0 | 0.0 | 0.0 |
| MiMo V2.6 Flash | 697.0 | 139.3 | 71.0 | 2.7 | 6.7 | 0.0 | 0.0 | 0.0 |

## Bugs

Share of model runs that caught each bug.

| Bug | Area | Caught |
|---|---|---|
| search is case-sensitive | catalog | 33/33 |
| category filter shows every product | catalog | 33/33 |
| 'Price: high to low' sorts low to high | catalog | 33/33 |
| an out-of-stock product can be added to the cart | catalog | 33/33 |
| with a search term the category filter is ignored | catalog | 33/33 |
| 'No products found' is never shown | catalog | 33/33 |
| header counts cart lines instead of units | cart | 33/33 |
| decreasing quantity 1 leaves a line with quantity 0 | cart | 33/33 |
| more units than in stock can be added | cart | 33/33 |
| cart is lost on reload | cart | 33/33 |
| Checkout is enabled with an empty cart | cart | 33/33 |
| line total shows the unit price instead of price x quantity | cart | 33/33 |
| decrease removes the whole line at any quantity | cart | 33/33 |
| the cart's increase button ignores stock (Add to cart still stops) | cart | 33/33 |
| after reload every quantity becomes 1 | cart | 33/33 |
| SAVE10 gives 15% instead of 10% | totals | 33/33 |
| SAVE10 applies below $30.00 | totals | 33/33 |
| promo code is case-sensitive | totals | 33/33 |
| shipping is free only above $50.00, not at $50.00 | totals | 33/33 |
| free shipping is checked before the discount | totals | 33/33 |
| total leaves out shipping | totals | 33/33 |
| discount stays when the subtotal drops below $30.00 | totals | 33/33 |
| the promo code survives a reload | totals | 33/33 |
| SAVE10 below $30.00 says 'Invalid promo code' | totals | 33/33 |
| empty name is accepted | checkout | 33/33 |
| confirmation shows the subtotal instead of the total | checkout | 33/33 |
| cart is not emptied after an order | checkout | 33/33 |
| Checkout page shows the subtotal instead of the total | checkout | 33/33 |
| empty email says 'Enter a valid email address' | checkout | 33/33 |
| empty address is accepted | checkout | 33/33 |
| email without a domain is accepted | checkout | 31/33 |
| Remove deletes the first line instead of the chosen one | cart | 17/33 |

## Per run

| Model | Run | Outcome | Caught | Tests | Cost, $ | Turns | Minutes | Missed |
|---|---|---|---|---|---|---|---|---|
| Reference suite (no model) | 1 | finished | 32 | 19 | 0.000 | 3 | 0.1 |  |
| Reference suite (no model) | 2 | finished | 32 | 19 | 0.000 | 3 | 0.1 |  |
| Reference suite (no model) | 3 | finished | 32 | 19 | 0.000 | 3 | 0.1 |  |
| Claude Opus 5.5 | 1 | finished | 32 | 27 | 0.535 | 7 | 2.1 |  |
| Claude Opus 5.5 | 2 | finished | 32 | 26 | 0.968 | 11 | 4.0 |  |
| Claude Opus 5.5 | 3 | finished | 31 | 41 | 1.012 | 9 | 4.2 | remove-wrong |
| Claude Sonnet 5.5 | 1 | finished | 32 | 51 | 0.400 | 11 | 2.8 |  |
| Claude Sonnet 5.5 | 2 | finished | 31 | 49 | 0.419 | 10 | 2.8 | remove-wrong |
| Claude Sonnet 5.5 | 3 | finished | 31 | 47 | 0.538 | 12 | 3.8 | remove-wrong |
| Claude Haiku 5.5 | 1 | finished | 31 | 53 | 0.037 | 12 | 3.4 | remove-wrong |
| Claude Haiku 5.5 | 2 | finished | 31 | 31 | 0.026 | 10 | 2.6 | remove-wrong |
| Claude Haiku 5.5 | 3 | finished | 31 | 61 | 0.033 | 26 | 3.1 | remove-wrong |
| Gemini 4 Carbon | 1 | finished | 32 | 26 | 0.913 | 15 | 7.0 |  |
| Gemini 4 Carbon | 2 | finished | 32 | 22 | 0.860 | 17 | 5.0 |  |
| Gemini 4 Carbon | 3 | finished | 32 | 20 | 1.152 | 15 | 5.7 |  |
| Gemini 4 Hydrogen | 1 | finished | 32 | 20 | 0.250 | 10 | 1.8 |  |
| Gemini 4 Hydrogen | 2 | finished | 31 | 20 | 0.296 | 14 | 2.6 | remove-wrong |
| Gemini 4 Hydrogen | 3 | finished | 31 | 21 | 0.199 | 12 | 1.5 | remove-wrong |
| Gemini 3.8 Flash | 1 | finished | 31 | 34 | 0.264 | 46 | 5.5 | remove-wrong |
| Gemini 3.8 Flash | 2 | finished | 31 | 29 | 0.248 | 41 | 5.0 | remove-wrong |
| Gemini 3.8 Flash | 3 | finished | 32 | 31 | 0.385 | 45 | 6.2 |  |
| Kimi K3.1 Pro | 1 | finished | 32 | 14 | 1.399 | 25 | 3.2 |  |
| Kimi K3.1 Pro | 2 | finished | 32 | 29 | 0.850 | 18 | 2.6 |  |
| Kimi K3.1 Pro | 3 | finished | 31 | 25 | 0.908 | 13 | 3.7 | remove-wrong |
| GLM 5.4 | 1 | finished | 32 | 46 | 1.942 | 30 | 7.7 |  |
| GLM 5.4 | 2 | finished | 32 | 45 | 1.289 | 24 | 6.2 |  |
| GLM 5.4 | 3 | finished | 32 | 46 | 1.893 | 30 | 5.5 |  |
| DeepSeek V4.1 Flash | 1 | finished | 32 | 35 | 0.308 | 33 | 3.2 |  |
| DeepSeek V4.1 Flash | 2 | max_turns | 31 | 41 | 0.758 | 60 | 5.4 | remove-wrong |
| DeepSeek V4.1 Flash | 3 | finished | 31 | 53 | 0.466 | 43 | 3.8 | remove-wrong |
| MiniMax M3.1 Flash | 1 | finished | 32 | 46 | 0.450 | 54 | 11.6 |  |
| MiniMax M3.1 Flash | 2 | finished | 32 | 51 | 0.400 | 55 | 13.7 |  |
| MiniMax M3.1 Flash | 3 | finished | 32 | 51 | 0.237 | 37 | 11.2 |  |
| MiMo V2.6 Flash | 1 | finished | 31 | 39 | 0.132 | 23 | 8.5 | remove-wrong |
| MiMo V2.6 Flash | 2 | finished | 30 | 31 | 0.057 | 14 | 3.4 | remove-wrong, email-weak |
| MiMo V2.6 Flash | 3 | finished | 30 | 33 | 0.123 | 25 | 6.9 | remove-wrong, email-weak |
