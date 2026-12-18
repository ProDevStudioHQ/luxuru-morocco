# Hosting on Dokploy — website + dashboard on separate domains

Two separate apps, one database:

```
  prestigemajesticdesign.com ───────▶ Website app    (repo luxuru-morocco,            port 3000) ─┐
  admin.prestigemajesticdesign.com ─▶ Dashboard app  (repo luxuru-morocco-dashboiard, port 3001) ─┤
                                                                                        ├──▶ PostgreSQL (one database)
                                     shared Docker volume "luxury-uploads" (/app/uploads)┘     product photos
```

* The **website** owns the design, categories and database structure. Nothing changes on it until you save something in the dashboard.
* The **dashboard** edits the same database and tells the website to refresh after every save.
* Photos uploaded in either app go to one shared folder, so both see them.

Examples below use the live domains, `prestigemajesticdesign.com` and `admin.prestigemajesticdesign.com`. Both apps use them by default in production.

---

## 1. Point the domains at the server

At your domain registrar, add two **A records** pointing to your Dokploy server's IP address:

| Name | Type | Value |
|---|---|---|
| `@` (and `www` if you want it) | A | your server IP |
| `admin` | A | your server IP |

The dashboard can also use a completely different domain. Point that one at the same IP.

## 2. Create the project and the database

1. Dokploy → **Projects → Create project** → name it `luxury-moroccan`.
2. In the project: **Create Service → Database → PostgreSQL** (version 16 or newer). Name it `luxury-db`, then **Deploy**.
3. Open it and copy the **Internal Connection URL** (`postgresql://…@luxury-db-xxxx:5432/…`). Both apps use this same value as `DATABASE_URL`.
4. Under **Backups**, set up a daily backup.

## 3. Create the website app

1. In the project: **Create Service → Application** → name `website`.
2. **Provider:** GitHub → repository `ProDevStudioHQ/luxuru-morocco`, branch `main`.
3. **Build type:** `Dockerfile` (path `Dockerfile`).
4. **Environment:** paste these and fill in the values (see `docs/DEPLOYMENT.md` for payments, email and the rest):

   ```env
   DATABASE_URL=<Internal Connection URL from step 2>
   AUTH_SECRET=<48 random characters>
   NEXT_PUBLIC_SITE_URL=https://prestigemajesticdesign.com
   BASE_CURRENCY=EUR
   CRON_SECRET=<random>
   STORAGE_DRIVER=local
   LOCAL_UPLOAD_DIR=/app/uploads
   CURRENCY_PROVIDER=ecb
   ```

   Make random values with: `node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"`
5. **Build-time arguments:** add `NEXT_PUBLIC_SITE_URL=https://prestigemajesticdesign.com`. It is baked into the site when it is built.
6. **Advanced → Volumes → Add Volume → Volume mount:** volume name `luxury-uploads`, mount path `/app/uploads`.
7. **Domains → Add domain:** host `prestigemajesticdesign.com`, container port `3000`, HTTPS on, certificate `Let's Encrypt`. Add `www.prestigemajesticdesign.com` too if you want it.
8. **Deploy.** On start the app runs the database migrations automatically, which creates all tables, then adds the About page, policy templates and currencies if there are none.

### First start only: categories and admin account

Open the website app → **Docker Terminal**, then run:

```bash
npm run db:seed:categories
npm run admin:create -- --email you@example.com --role ADMIN
```

The first command adds the same categories and subcategories as on your computer. The second asks for a password; this account signs in to both `/admin` and the dashboard.

The build cannot reach the database, so the home page and sitemap start empty. They fill in on their own within 5 minutes (home) and 1 hour (sitemap), or right away when you save anything in the dashboard.

The design (colours, top bar, menu) needs no setup: it uses the website's built-in defaults until you change something in the dashboard.

> **Optional — copy everything from your computer instead** (products, photos, settings, accounts): restore a `pg_dump` of the local database into `luxury-db`, then copy the files in `public/uploads` into the `luxury-uploads` volume. Do this before adding real orders.

## 4. Create the dashboard app

1. In the same project: **Create Service → Application** → name `dashboard`.
2. **Provider:** GitHub → `ProDevStudioHQ/luxuru-morocco-dashboiard`, branch `main`.
3. **Build type:** `Dockerfile`.
4. **Environment:**

   ```env
   DATABASE_URL=<the same Internal Connection URL>
   WEBSITE_URL=https://prestigemajesticdesign.com
   BASE_CURRENCY=EUR
   STORAGE_DRIVER=local
   LOCAL_UPLOAD_DIR=/app/uploads
   ```
5. **Volumes:** the same volume mount, `luxury-uploads` → `/app/uploads`.
6. **Domains:** host `admin.prestigemajesticdesign.com`, container port `3001`, HTTPS on, `Let's Encrypt`.
7. **Deploy**, then open `https://admin.prestigemajesticdesign.com` and sign in with the account from step 3.

Never run database migrations from the dashboard. The website runs them when it starts.

## 5. Check it works together

1. In the dashboard, change the top bar message, then **Save**. Reload `https://prestigemajesticdesign.com`: the new message is there.
2. Upload a photo to a product in the dashboard. It appears on the product page of the website.
3. Change it back, or use **Reset to original** on the Colours page.

If changes appear only after about 5 minutes, the refresh call is failing. Open the dashboard's `/api/health` (below). The two apps share a secret through the database by themselves; `DASHBOARD_REVALIDATE_SECRET` is optional, and if you set it, it must be the same in both apps.

## If dashboard sign-in fails

Open `https://admin.prestigemajesticdesign.com/api/health`. It checks the setup and shows no secrets:

| It shows | Fix |
|---|---|
| `"database":"not-configured"` | Add `DATABASE_URL` to the dashboard's Environment, then Deploy again. |
| `"database":"unreachable"` | `DATABASE_URL` is wrong, or the database is stopped. Copy the **Internal Connection URL** from the Dokploy PostgreSQL service (the same value as the website). |
| `"database":"no-tables"` | The database is empty. Deploy the **website** first (it creates the tables on start), with the same `DATABASE_URL`. |
| `"staffAccount":false` | No admin yet. In the website's terminal: `npm run admin:create -- --email you@example.com --role ADMIN`. |
| `"website":"not-answering"` | The website is stopped, or `WEBSITE_URL` in the dashboard is wrong. |

The sign-in form also says which of these is wrong, and full details are in Dokploy → dashboard → **Logs**.
After changing Environment values, press **Deploy** again so the app restarts with them.

## Updating later

Push to `main` on GitHub, then press **Deploy** in Dokploy (or turn on **Autodeploy**). Each app deploys on its own.

When the website gets a database change, deploy the **website first**. If the dashboard needs the new fields, copy `prisma/schema.prisma` into the dashboard repo and deploy it after.

## Notes

* The shared volume works because both apps run on the same Dokploy server. With several servers, use S3-compatible storage instead: `STORAGE_DRIVER=s3` and the same `STORAGE_*` values in both apps.
* `/admin` on the website keeps working: it handles orders, payments, shipping, taxes, discounts and reviews.
* Keep the dashboard's domain private. It is not indexed by search engines and needs a staff account to open.
