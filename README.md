# Luxury Moroccan — international e-commerce

Storefront and back office for handmade Moroccan tables and fine art, sold worldwide from Morocco.

- **Stack:** Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript, Tailwind CSS v4, Prisma 6 with PostgreSQL.
- **Languages:** EN, FR and AR (RTL), with localized URLs (`/en`, `/fr`, `/ar`) and hreflang.
- **Currencies:** display currencies are separate from the charge currency. All prices are stored in `BASE_CURRENCY`.
- **Payments:** provider-independent adapters for CMI, Stripe, PayPal and bank transfer. An order is marked paid only by a verified provider event, or by a staff member confirming a bank transfer.
- **Shipping:** zone engine (flat, weight-based, manual quotation, live DHL rates). Shipping prices are never guessed.
- **Tax & customs:** rules you enter yourself, with DDP/DAP handling. No built-in tax rates. When charges cannot be calculated, checkout says so.
- **Admin:** `/admin` (18 sections).

> **Status:** feature-complete codebase, **not production-ready**. Payment, carrier and email credentials, legal review and real content are still required. See [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md).

## Quick start (development)

```bash
npm install
cp .env.example .env          # then set DATABASE_URL and AUTH_SECRET
npx prisma migrate dev        # creates the schema (first run creates the initial migration)
npm run db:seed               # catalog structure, DEMO products, currencies, zones, page templates
npm run admin:create -- --email you@example.com
npm run dev                   # http://localhost:3000  ·  admin: http://localhost:3000/admin
```

Optional: `SEED_DEMO_SHIPPING=true npm run db:seed` adds **flagged demo** shipping prices, so you can test checkout end to end locally.

### This machine's local setup

A private PostgreSQL 18 cluster for this project lives in `.local/pgdata` (ignored by git) and listens on `localhost:5433`. The local `.env` points at it, and the local admin's test login is in `.local/dev-admin.txt`. Start or stop the cluster with:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D .local\pgdata -l .local\pg.log -o "-p 5433 -c listen_addresses=localhost" start
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D .local\pgdata stop
```

If server-side HTTPS calls fail with `UNABLE_TO_VERIFY_LEAF_SIGNATURE` (a network that inserts its own certificate), start Node with `NODE_OPTIONS=--use-system-ca` so it trusts the Windows certificate store. Never turn TLS verification off.

Display-currency rates come from the configured provider. Refresh them through the cron endpoint (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)) or with the **Refresh rates** button in Admin → Currencies.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Unit tests (Vitest): money, tax, shipping, discounts, payment signatures, addresses |
| `npm run db:migrate` / `db:deploy` | Prisma migrate (dev) / deploy (production) |
| `npm run db:seed` | Idempotent development seed |
| `npm run admin:create -- --email … [--role STAFF]` | Create or promote a staff account (password prompted, or from `ADMIN_PASSWORD`) |
| `node scripts/demo-art.mjs` | Regenerate the DEMO illustrations in `public/demo` |

## Project layout

```
prisma/schema.prisma        data model (catalog, carts, orders, payments, shipping, tax, CMS, analytics, audit)
prisma/seed.ts              development seed (demo content is flagged isDemo)
src/proxy.ts                locale routing (Next 16 "proxy", formerly middleware)
src/app/[locale]/…          storefront (home, shop, product, cart, checkout, account, content)
src/app/admin/…             control center (own root layout, staff-only)
src/app/api/…               webhooks, payment callbacks, cron, analytics beacon, health
src/app/actions/…           storefront Server Actions (validated with zod)
src/lib/services/…          business logic: catalog, cart, pricing, orders, payments/*, shipping/*, tax/*, email/*, storage, settings
src/components/…            UI (layout, catalog, product, cart, checkout, account, admin)
docs/                       deployment, payments evaluation, architecture, launch checklist
design-system/              design tokens and rules (MASTER.md)
```

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): money model, order and payment state machine, security
- [docs/PAYMENTS.md](docs/PAYMENTS.md): provider evaluation for a Moroccan merchant, setup and webhooks
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md): environment, database migrations, cron jobs, storage
- [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md): everything that must be done before taking real orders
- [design-system/luxury-moroccan/MASTER.md](design-system/luxury-moroccan/MASTER.md): visual system
