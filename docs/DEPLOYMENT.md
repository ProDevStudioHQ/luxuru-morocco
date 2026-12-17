# Deployment

> Hosting on **Dokploy** with the separate admin dashboard: follow [DOKPLOY.md](DOKPLOY.md) step by step.

## Requirements

- **Node.js** 20.9 or newer.
- **PostgreSQL** 14 or newer, with a managed backup policy.
- **Hosting** that runs Next.js with a Node server (Vercel, a VPS with `next start`, or a container). Server Actions and webhooks need a Node runtime, not a static export.
- **Object storage** compatible with S3 (AWS S3, Cloudflare R2, …) for product images, when running more than one instance or on ephemeral disks.
- An **HTTPS domain**. Session cookies are `Secure` in production.

## Environment

Copy `.env.example` and fill in every value you use. At minimum for production:

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Production database |
| `AUTH_SECRET` | 32+ random characters. Sign-in refuses to work in production without it. |
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain` (canonical URLs, emails, payment return URLs) |
| `BASE_CURRENCY` | Decide once. Changing it later requires re-pricing the catalog. |
| `CRON_SECRET` | Protects the scheduled jobs |
| `PAYMENT_PROVIDERS` + provider keys | See [PAYMENTS.md](PAYMENTS.md) |
| `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, `EMAIL_FROM` | Use a verified sending domain (SPF, DKIM, DMARC) |
| `STORAGE_DRIVER=s3` + `STORAGE_*` | `STORAGE_PUBLIC_URL` must be `https://` (also used for image optimisation) |
| `CURRENCY_PROVIDER` (+ `CURRENCY_API_KEY`) | `ecb` needs no key |

Never prefix a secret with `NEXT_PUBLIC_`.

## Database migrations

No migration has been generated in this repository yet, because no database was available while it was being built. On first setup:

```bash
npx prisma migrate dev --name init      # development: creates prisma/migrations/<ts>_init
```

Review the generated SQL, commit `prisma/migrations`, and test it on a staging copy of the database. Then deploy:

```bash
npm run db:deploy                       # prisma migrate deploy — production
```

Do not run `db:seed` against production unless you want the demo catalog. If you do, delete or replace the demo products and rates before launch. The Overview screen counts what remains.

## Build and run

```bash
npm ci
npm run build        # prisma generate && next build
npm start
```

Make `DATABASE_URL` available **at build time** too. The sitemap (revalidated hourly) and the 404 page are prerendered during the build. Without a database the build still succeeds, but those two start out without catalog data. The build log then shows `prisma:error … DATABASE_URL`, which is expected in that case.

Health check: `GET /api/health` returns 200 when the app and database are reachable.

## Scheduled jobs

Call these with the header `Authorization: Bearer $CRON_SECRET`:

| Endpoint | Frequency | Purpose |
|---|---|---|
| `GET /api/cron/expire-orders` | every 15 min | Cancels unpaid card orders after 2 h and unpaid bank transfers after 7 days, and releases their stock |
| `GET /api/cron/rates` | daily | Refreshes display-currency exchange rates |
| `GET /api/cron/abandoned-carts` | hourly | Sends **one** reminder, only to carts whose owner explicitly opted in at checkout |

On Vercel, use `vercel.json` crons. Vercel Cron sends `Authorization: Bearer $CRON_SECRET` automatically when the `CRON_SECRET` env var is set. Elsewhere, use any scheduler (system cron, GitHub Actions, Cloudflare Workers), for example:

```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/expire-orders
```

## Webhooks and callbacks

| Provider | URL |
|---|---|
| Stripe | `https://your-domain/api/webhooks/stripe` |
| PayPal | `https://your-domain/api/webhooks/paypal` |
| CMI | `https://your-domain/api/payments/cmi/callback` (sent automatically as `callbackUrl`) |

## Images

With `STORAGE_DRIVER=local`, uploads are written to `LOCAL_UPLOAD_DIR` (default `public/uploads/`) and served at `/uploads/…`. That works only on a single server with a persistent disk or volume (see DOKPLOY.md). With several servers, use `s3`. Uploads are checked by content (magic bytes: JPEG, PNG, WebP or AVIF only), limited to 10 MB each, and renamed with random keys.

## Security notes

- The admin lives at `/admin`. Every page and every Server Action calls `requireStaff()`. Destructive actions and refunds require the `ADMIN` role.
- Login is rate-limited per IP and per email. The rate limiter is **in-memory**: with several instances, put the app behind a WAF or replace `src/lib/security/rate-limit.ts` with a shared store (Redis or Upstash).
- Security headers are set in `next.config.ts`. Consider adding a Content-Security-Policy suited to your payment providers' hosted pages.
- Every admin mutation writes an `AuditLog` row.

## Product videos

- Migration `20261215230000_product_videos` adds the `ProductVideo` table and copies any legacy `Product.videoUrl` into it. It only adds; nothing is dropped. Run `prisma migrate deploy` as usual.
- Admins add videos on the product edit page, either as an uploaded MP4/WebM file (max 100 MB) or as a YouTube, Vimeo or direct HTTPS `.mp4`/`.webm` link.
- File uploads go to `POST /api/admin/products/{id}/videos`. This route is staff-only, checks the request's origin and is rate-limited to 20 uploads per hour per user. The Server Action body limit stays at 12 MB.
- If a reverse proxy or host sits in front of Next.js, allow request bodies of at least 101 MB on that path (nginx: `client_max_body_size 101m;`). Otherwise uploads fail with 413 before they reach the app. For large or long videos, prefer YouTube/Vimeo or a CDN link.
- With `STORAGE_DRIVER=s3`, videos are stored in the same bucket as images under `videos/`.
