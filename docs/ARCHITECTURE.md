# Architecture

## Stack

- **Framework:** Next.js 16 (App Router, Server Components by default, Server Actions for mutations, `src/proxy.ts` for locale routing), React 19 and TypeScript.
- **Styling:** Tailwind CSS v4. Tokens live in `src/app/globals.css`; see [design system](../design-system/luxury-moroccan/MASTER.md).
- **Data:** PostgreSQL through Prisma 6 (41 models). Validation uses zod. Passwords are hashed with bcryptjs.
- **Third-party HTTP:** no payment, carrier or email SDKs are installed. Integrations call each provider's REST API with `fetch`, which keeps dependencies minimal.

## Layout

```
src/
  app/
    [locale]/            Storefront (en | fr | ar). Routes: shop, collection, product, search, cart, checkout,
                         account, wishlist, track-order, about, contact, journal, pages/[slug], newsletter
    admin/               Separate root layout; (panel)/ has 18 sections, all behind requireStaff()
    api/                 webhooks/{stripe,paypal}, payments/{cmi/callback,paypal/return},
                         cron/[job], analytics, health
    actions/             Storefront Server Actions (cart, checkout, auth, forms, product, ...)
    sitemap.ts robots.ts
  components/            UI grouped by feature (layout, home, catalog, product, cart, checkout, account, admin, ui)
  lib/
    services/            Business logic, kept apart from UI (see below)
    auth/session.ts      DB sessions, httpOnly cookie, requireUser / requireStaff
    i18n/                Dictionaries en/fr/ar plus DB overrides (Translation table, editable in admin)
    security/            Rate limiter, request helpers (IP, same-origin)
    money.ts countries.ts env.ts seo.tsx
prisma/schema.prisma seed.ts
tests/                   vitest unit tests for the money, tax, shipping, pricing, payment-signature and country logic
```

## Services (`src/lib/services`)

| Service | Responsibility |
|---|---|
| `catalog.ts`, `catalog-params.ts` | Listings, filters, sorting, search and product detail (published only; demo flag) |
| `cart.ts`, `wishlist.ts` | Cookie or user carts. Merged on login. Server-side re-pricing and availability. |
| `pricing.ts` | Discounts and coupons, applied on the server only |
| `currency.ts` | Display currencies, rates and their timestamps (ECB or API provider), conversion and formatting |
| `shipping/engine.ts`, `shipping/carriers.ts` | Zones lead to eligible rates: FLAT, WEIGHT_BASED, CARRIER_API (DHL Express) or QUOTE_ONLY. Restricted countries. Never invents a price: when no rate applies, the customer gets a quote request. |
| `tax/engine.ts` | Admin-entered tax rules (each with a source), DDP vs DAP. The result says whether a figure is **collected**, **estimated on delivery**, or **not calculable**, and checkout discloses this before payment. |
| `checkout.ts` | Six steps (contact, address, shipping, duties, payment, confirmation). Recalculates on the server and reserves stock in a transaction. |
| `payments/*` | Provider adapters (`cmi`, `stripe`, `paypal`, `bank_transfer`) behind one interface ([PAYMENTS.md](PAYMENTS.md)) |
| `orders.ts`, `reconcile.ts`, `webhooks.ts` | Order state machine. `markOrderPaid` and `markPaymentFailed` use conditional updates. Webhook dedupe. |
| `fulfillment.ts` | Shipments, tracking, status emails |
| `email/` | Provider adapter (Resend or log) and localized templates (en/fr/ar) |
| `analytics.ts`, `abandoned.ts` | First-party events (consent-gated): page views, visible time per page, traffic source, product and checkout steps; staff are not counted. Confirmed-purchase metrics, consented cart reminders |
| `cms.ts`, `settings.ts`, `snapshot.ts`, `storage.ts` | Content pages, homepage blocks, brand settings, image storage (local or S3) |

## Key invariants

1. **Money** is stored as integers in minor units of `BASE_CURRENCY`. Display conversions never go back into the database. Each order stores `chargeCurrency`, `chargeAmount` and `exchangeRate`.
2. **Prices come from the server.** Prices, discounts, shipping and taxes are computed on the server at every step. Client values are never trusted.
3. **"Paid" comes only from a verified provider event or a staff-confirmed bank transfer.** See PAYMENTS.md.
4. **Stock** is reserved when the order is created. The expire-orders cron releases it, and so does a cancellation.
5. **Demo content** (`isDemo` products and rates) is badged, noindexed, excluded from the sitemap, and cannot be bought in production unless `ALLOW_DEMO_PURCHASE=true`.
6. **Privacy:** analytics and abandoned-cart reminders require consent. Guest order lookup needs the order number plus a one-time code sent to the order email.

## Data model (summary)

- **Users and accounts:** User (role CUSTOMER, STAFF or ADMIN), Session, PasswordResetToken, Address.
- **Catalog:** Category and Collection (each with translations), Product (with translations, images, variants and customs fields: HS code, origin, customs description), InventoryMovement.
- **Shopping:** Cart, CartItem, Wishlist, WishlistItem.
- **Orders:** Order, OrderItem, Payment, Refund, Shipment, OrderLookupCode, ReturnRequest, QuoteRequest.
- **Commerce configuration:** ShippingZone, ShippingRate, TaxRule, Discount, Coupon, Currency.
- **Content:** Review, NewsletterSubscriber, ContentPage, Translation, Setting, ContactMessage.
- **System:** WebhookEvent, AnalyticsEvent, AuditLog.

## Internationalisation

Locales are in the URL (`/en`, `/fr`, `/ar`). `proxy.ts` picks one from the cookie or `Accept-Language` the first time. Arabic sets `dir="rtl"` and uses Arabic fonts. Product, category, collection and content translations are stored per locale and fall back to English. Currency is chosen independently (`lm_currency` cookie). Every page has hreflang and canonical tags.
