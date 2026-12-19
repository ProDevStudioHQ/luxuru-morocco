# Production launch checklist

The platform is **not production-ready** until every item marked **Blocker** is done. Admin → Overview shows a live readiness panel for several of these items.

## Business and legal (Blocker)

- [ ] Company legal name, registered address, RC/ICE/tax IDs entered in Admin → Settings (they are blank by design: nothing is invented).
- [ ] All 7 legal pages reviewed by a qualified lawyer for Morocco **and** your main destination markets (EU GDPR, UK, US), then `needsReview` unticked.
- [ ] French and Arabic versions of the legal pages written (only English templates are seeded).
- [ ] About page and homepage copy reviewed: no unverified claims (founding date, artisan partnerships, certifications, sustainability, capacity).
- [ ] Returns policy decided (window, who pays return shipping, custom/made-to-order exclusions) and reflected in the Returns page.

## Catalog (Blocker)

- [ ] All 9 demo products deleted or replaced with real products, real photography and real alt text (Overview shows the remaining demo count).
- [ ] Every product has weight, packed dimensions, HS code, country of origin and customs description.
- [ ] Prices set in the base currency; stock levels correct; made-to-order items flagged.
- [ ] Demo images in `public/demo` no longer referenced.

## Payments (Blocker)

- [ ] At least one real provider contracted: CMI merchant agreement (or Stripe/PayPal with a confirmed eligible entity). See [PAYMENTS.md](PAYMENTS.md).
- [ ] Sandbox end-to-end test: successful payment, declined card, cancelled payment, duplicate webhook, refund.
- [ ] Webhook/callback URLs registered for the production domain; secrets set.
- [ ] `*_CURRENCIES` match what each contract actually settles.
- [ ] Bank transfer instructions (if enabled) contain the real IBAN/RIB and have been checked.

## Shipping, tax and customs (Blocker)

- [ ] Shipping zones reviewed; demo rates removed (`SEED_DEMO_SHIPPING` not used in production).
- [ ] Real rates entered, or DHL Express API credentials set and tested with a real origin address.
- [ ] Oversized/fragile items set to quote-only where carrier rates are unreliable.
- [ ] Incoterm chosen per zone (DAP is the default). For DDP, tax rules entered **with sources** after professional advice, and a duty payment arrangement with the carrier.
- [ ] Restricted destinations configured.

## Infrastructure

- [ ] Production PostgreSQL with automated backups; migration generated, reviewed, tested on staging, applied with `prisma migrate deploy`.
- [ ] `AUTH_SECRET`, `CRON_SECRET` generated (32+ random chars); no secret in a `NEXT_PUBLIC_` variable.
- [ ] `STORAGE_DRIVER=s3` with a public HTTPS CDN URL.
- [ ] Email domain verified (SPF/DKIM/DMARC); every transactional template sent once in each language and checked.
- [ ] Cron jobs scheduled (expire-orders, rates, abandoned-carts) and verified in logs.
- [ ] Admin account created with `npm run admin:create`, strong password; staff accounts use least privilege (STAFF vs ADMIN).
- [ ] Rate limiter: shared store or WAF if running more than one instance.
- [ ] Error monitoring and uptime check on `/api/health`.
- [ ] Optional: Turnstile keys for the contact form.

## Quality

- [ ] `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` all pass.
- [ ] Full customer journey tested on staging in a sandbox: home → tables → filter → product → cart → country → shipping → duties → address → payment → confirmation email → admin sees order → shipment + tracking → customer receives tracking email.
- [ ] Guest order tracking (order number + emailed code) tested.
- [ ] EN / FR / AR checked page by page, including RTL layout and Arabic typography.
- [ ] Responsive check: large desktop, laptop, tablet, iPhone Safari, Android Chrome.
- [ ] Accessibility pass: keyboard only, screen reader (VoiceOver/NVDA), contrast, focus order.
- [ ] Lighthouse/PageSpeed on home, listing, product, checkout (target LCP < 2.5 s, CLS < 0.1, INP < 200 ms).
- [ ] Search Console: domain verified, sitemap submitted, hreflang reviewed.
- [ ] Cookie banner: analytics only after consent; consent choice persists.
- [ ] Cookie policy page mentions page visits, time on pages, source and device (new installs have this text; edit an existing page in the dashboard under Pages).
