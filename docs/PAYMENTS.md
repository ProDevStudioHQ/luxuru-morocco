# Payments

## Principles (enforced in code)

- Payments are created **on the server**, after the server has recalculated the totals. Checkout refuses to continue if the amount the customer saw differs from the server amount (`totals_changed`).
- An order is marked paid only from:
  - a **verified** provider event: Stripe webhook signature, PayPal webhook verification API plus server-side capture, or a CMI callback hash; or
  - a staff member confirming a **bank transfer** in Admin → Orders, with the bank statement reference.
- A browser redirect never marks an order as paid. The return page asks the server; for Stripe it retrieves the Checkout Session server to server.
- **Idempotency:**
  - Webhook events are stored once per `(provider, eventId)`.
  - The order moves to `PAID` with a conditional update, so concurrent events cannot process it twice.
  - The purchase analytics event is unique per order.
- **Amount and currency check:** the captured amount and currency must equal the order's `chargeAmount` and `chargeCurrency`. A mismatch is logged (`PAYMENT_AMOUNT_MISMATCH`) and is not accepted.
- **Refunds** go through the original provider's API. CMI has no refund API here, so refunds are made in the CMI back office and recorded on the order with their reference.
- No card data ever touches this server: every card flow uses a hosted payment page.

## Display currency vs charge currency

Customers browse in any enabled display currency. At the payment step, each provider shows the exact currency and amount that will be charged, together with the exchange rate and its timestamp. The charge currency is chosen as follows:

1. The customer's display currency, if that provider can charge it (`*_CURRENCIES`).
2. Otherwise the base currency, if the provider can charge it.
3. Otherwise the provider's first configured currency.

The provider is hidden if no rate is available for any of these.

## Provider evaluation for a Morocco-based merchant

Research date: December 2026. The sources below are secondary (vendor and industry articles). **Confirm current eligibility and terms directly with each provider and your bank before you sign anything.**

| Provider | Fit | Notes |
|---|---|---|
| **CMI** (Centre Monétique Interbancaire) | **Primary for a Moroccan entity** | Morocco's interbank card acquirer, set up through a Moroccan bank. Accepts international Visa and Mastercard. Settles in MAD. Onboarding is reported to take several weeks and requires a registered business (RC/ICE) and a merchant agreement. Integration: 3D Pay Hosting with a SHA-512 "ver3" hash (implemented). |
| **Stripe** | Only with an eligible foreign entity | Stripe does not onboard Morocco-domiciled businesses directly. Some merchants use an entity in a supported country (for example a US LLC). That route has its own legal, tax and banking implications. |
| **PayPal** | Verify account capabilities | Receiving payments with a Moroccan PayPal account has historically been restricted. Check that your business account can actually **receive** payments before enabling it. |
| **Bank transfer** | Useful for high-value pieces | Implemented with staff confirmation. Expect slower conversion. |

Sources:
- kolonell.com, "Payment gateway Morocco: CMI vs Stripe for SMEs (2026)": https://kolonell.com/en/blog/payment-gateway-morocco-cmi-vs-stripe-sme-2026
- Dodo Payments, "Merchant of record in Morocco": https://dodopayments.com/blogs/mor-morocco
- WorldFirst, marketplace payment solutions: https://www.worldfirst.com/af/blog/online-sellers/marketplace-payment-solutions/
- Wise, payment methods in Morocco: https://wise.com/gb/hub/payment-methods/morocco
- US International Trade Administration, Morocco country commercial guide (e-commerce): https://www.trade.gov/country-commercial-guides/morocco-ecommerce

## Setup per provider

### CMI
1. Sign the merchant agreement through your bank. Request **3D Pay Hosting** and the test credentials.
2. Set `CMI_CLIENT_ID` and `CMI_STORE_KEY`. Set `CMI_GATEWAY_URL` to the test gateway first, then the production URL CMI provides. Set `CMI_CURRENCIES` (MAD unless your contract allows more).
3. CMI calls `POST {SITE_URL}/api/payments/cmi/callback` server to server. The hash is verified. On approval the app replies `ACTION=POSTAUTH`.
4. Test with CMI's test cards. Confirm that a declined card leaves the order unpaid.

### Stripe (only if eligible)
1. Set `STRIPE_SECRET_KEY` (`sk_test_…` in development) and `STRIPE_CURRENCIES`.
2. Create a webhook endpoint `{SITE_URL}/api/webhooks/stripe` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`. Then set `STRIPE_WEBHOOK_SECRET`.
3. Local testing: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

### PayPal
1. Create a REST app (sandbox first) and set `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` and `PAYPAL_MODE=sandbox`.
2. Add the webhook `{SITE_URL}/api/webhooks/paypal` (events `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.DENIED` and `PAYMENT.CAPTURE.DECLINED`). Set `PAYPAL_WEBHOOK_ID`.
3. The customer returns to `/api/payments/paypal/return`. The server captures the order there and verifies the capture amount.

### Bank transfer
Set `BANK_TRANSFER_INSTRUCTIONS` (use `{reference}` for the order number) and `BANK_TRANSFER_CURRENCY`. Unpaid transfer orders are cancelled after 7 days, which releases their stock.

Enable providers with `PAYMENT_PROVIDERS=cmi,bank_transfer` (in display order). Admin → Payments shows each provider's status and any missing keys. It never shows the keys themselves.

> Refunds issued from Admin → Orders update the order immediately from the provider's API response. Refunds made directly in a provider dashboard are **not** synced back automatically: record them on the order with their reference.
