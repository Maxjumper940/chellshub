# ChellsHub

ChellsHub is a small shop website. Visitors can browse products on a phone. The owner adds, edits, and deletes products from a private page. She does not need to change any code.

Prices are in Nigerian naira (₦).

The four products already on the shelf are **samples**. They are marked **Sample** in the owner page. Delete them when you do not want them. They will not come back.

## For the shop owner

1. Open the site and tap **Owner login** at the bottom of the page.
2. Sign in with the username and password that were set up for you. The username is `admin` unless someone changed it.
3. To add a product:
   - Tap **Take a photo** to use the camera, or **Choose a photo** to pick one from the gallery.
   - Type the product name.
   - Type the price in naira, for example `1500` or `1500.50`.
   - Tap **Save product**.
4. Open **Shop** to check it. If the shop page was already open, refresh it.
5. To change a product, tap **Edit**, change what you need, and tap **Save changes**. Leave the photo empty to keep the current one.
6. To remove a product, tap **Delete** and confirm.

Photos are resized before they are saved, and the original file name is not kept.

The welcome sentence on the homepage is in `src/app/page.tsx`. Changing that sentence is a code change. Products are not.

## Run it on a computer

You need [Node.js 22](https://nodejs.org/) or newer.

```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Put the long value that command prints into `.env` as `SESSION_SECRET`.

Then create the owner password:

```bash
npm install
npm run hash-password
```

Type a password when asked (at least 8 characters), then type it again. The command prints a line like:

```bash
ADMIN_PASSWORD_HASH=...
```

Paste that whole line into `.env`. It is a scrambled password, not the password itself. Do not put the real password in the project, and do not commit `.env`.

```bash
npm run dev
```

Open http://localhost:3000

| Variable | Required | What it does |
| --- | --- | --- |
| `ADMIN_PASSWORD_HASH` | Yes, for login | Scrambled password from `npm run hash-password` |
| `SESSION_SECRET` | Yes, for login | Long random string, at least 32 characters |
| `ADMIN_USERNAME` | No | Login name. Defaults to `admin` |
| `DATA_DIR` | No | Folder for the database and photos. Defaults to `./data` |
| `COOKIE_SECURE` | No | Set to `true` on a public HTTPS site. Leave unset for `npm run dev` |

Changing `ADMIN_PASSWORD_HASH` signs the owner out.

## Deploy it

Products and photos live in one folder (`DATA_DIR`): a SQLite database file and an `uploads` folder. The host must keep that folder on a real disk. A host that wipes the disk on restart, such as a typical serverless host, will forget the products.

### On a computer you already have

This can stay online for free if a computer stays on:

```bash
npm install
npm run build
npm start
```

The site listens on port 3000. Put it behind HTTPS before anyone uses it on the public internet. A free [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) can do that. Set `COOKIE_SECURE=true` when the public address is HTTPS.

Back up the `data` folder (`chellshub.sqlite` and `uploads`). That folder is the whole shop.

### Docker

```bash
cp .env.example .env
# Fill in SESSION_SECRET and ADMIN_PASSWORD_HASH first.
docker compose up --build
```

Photos and the database stay in the `chellshub-data` volume. The compose file sets `COOKIE_SECURE=false` so login works on local HTTP. On a public server, serve HTTPS and set `COOKIE_SECURE=true`.

### Fly.io

[Fly.io](https://fly.io/) can run the app and attach a small disk, so products survive restarts. New accounts often get trial credit. A shop this small fits on the smallest machine. After the credit, keeping it online is usually a few US dollars a month, not a big hosting plan. Check Fly's current prices before you rely on it, because allowances change.

Install the `flyctl` command, then from this folder:

```bash
# Edit fly.toml and change app = "chellshub" if that name is taken.
fly launch --no-deploy --copy-config
fly volumes create chellshub_data --region lhr --size 1
fly secrets set \
  ADMIN_USERNAME=admin \
  ADMIN_PASSWORD_HASH='paste-the-value-here' \
  SESSION_SECRET='paste-the-long-random-string-here'
fly deploy
fly open
```

The volume name `chellshub_data` must match `source` in `fly.toml`, and its region must match `primary_region`. Only one machine can use that disk. The app sleeps when nobody is visiting and wakes on the next visit, which can take a few seconds.

`fly.toml` turns on HTTPS and `COOKIE_SECURE=true`. Do not put the password or `SESSION_SECRET` in `fly.toml`. Those belong in `fly secrets`.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

## How the pieces fit

- The homepage and the shop page read the same product list as the owner page.
- The owner page is at `/admin`. Visitors are sent to `/admin/login`.
- The password is checked against a bcrypt hash. The hash is only in the environment, never in the code.
- The login cookie is httpOnly, signed, and lasts 7 days. A wrong password is rate limited.
- Uploaded files must be real JPG, PNG, WEBP, or GIF images, and must be under 5 MB after the phone resizes them.
- Sample products are loaded once, from `seed/products.json`, the first time the database is created.

```text
src/app/page.tsx            Homepage
src/app/shop/page.tsx       Shop grid
src/app/admin/page.tsx      Owner page
src/app/admin/login/page.tsx
src/lib/products.ts         Product list shared by the shop and the owner page
src/lib/db.ts               SQLite database and first-run samples
seed/                       Sample names, prices, and pictures
```
