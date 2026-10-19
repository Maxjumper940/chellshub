# ChellsHub

ChellsHub is a small shop website. Visitors can browse products on a phone. The owner adds, edits, and deletes products from a private page. She does not need to change any code.

Prices are in Nigerian naira (₦).

The four products already on the shelf are **samples**. They are marked **Sample** in the owner page. Delete them when you do not want them. They will not come back.

## For the shop owner

1. Open the site and tap **Owner login** at the bottom of the page.
2. Sign in with **Continue with Google**, using the Google account that was set up for the shop. If a username and password were also set up, that form is still there under the Google button.
3. To add a product:
   - Tap **Take a photo** to use the camera, or **Choose a photo** to pick one from the gallery.
   - Type the product name.
   - Type the price in naira, for example `1500` or `1500.50`.
   - Tap **Save product**.
4. Open **Shop** to check it. If the shop page was already open, refresh it.
5. To change a product, tap **Edit**, change what you need, and tap **Save changes**. Leave the photo empty to keep the current one.
6. To remove a product, tap **Delete** and confirm.
7. Tap **Orders** to see what customers sent. Each order shows the items, the total in naira, the customer's name and phone, and any delivery notes. Tap **Pending**, **Confirmed**, or **Done** to update it.

Photos are resized before they are saved, and the original file name is not kept.

## For customers

Customers do not need an account.

1. Open **Shop** and tap **Add to cart** on a product. The number on **Cart** goes up.
2. Open **Cart**. Change the quantity, or tap **Remove**.
3. The total uses the prices currently in the shop, in Nigerian naira (₦).
4. Type a name, a phone number, and any delivery notes, then tap **Place order**.
5. The next page shows an order code such as `CH-K4M9QX`. Keep it. The shop will call about payment and delivery. The site does not take payment.

The cart stays in that browser until the order is placed or the items are removed. Refreshing the page keeps the cart. Another phone has its own cart.

The welcome sentence on the homepage is in `src/app/page.tsx`. Changing that sentence is a code change. Products are not.

## Run it on a computer

You need [Node.js 22](https://nodejs.org/) or newer.

```bash
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Put the long value that command prints into `.env` as `SESSION_SECRET`.

Then create the owner password. Skip this if the owner will sign in with Google only. Google setup is in the next section, and it still needs `SESSION_SECRET`.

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
| `SESSION_SECRET` | Yes, for login | Long random string, at least 32 characters |
| `ADMIN_PASSWORD_HASH` | For password login | Scrambled password from `npm run hash-password`. Leave blank if the owner uses Google only |
| `ADMIN_USERNAME` | No | Password-login name. Defaults to `admin` |
| `GOOGLE_CLIENT_ID` | For Google login | OAuth client ID from Google Cloud |
| `GOOGLE_CLIENT_SECRET` | For Google login | OAuth client secret from Google Cloud |
| `ADMIN_GOOGLE_EMAILS` | For Google login | Owner Gmail addresses, separated by commas. Anyone else is turned away |
| `GOOGLE_REDIRECT_URI` | No | Public callback URL, only if the host does not pass the real site address |
| `DATA_DIR` | No | Folder for the database and photos. Defaults to `./data` |
| `COOKIE_SECURE` | No | Set to `true` on a public HTTPS site. Leave unset for `npm run dev` |

Changing `ADMIN_PASSWORD_HASH` signs out password sessions. Removing an address from `ADMIN_GOOGLE_EMAILS` signs that Google account out on the next page load.

The Google button appears only when the client ID, the client secret, at least one owner email, and `SESSION_SECRET` are all set. If some of those are set and some are missing, the login page says Google is not finished, and the password form still works when a password hash is set.

## Google sign-in

This is done once by whoever is hosting the site. The shop owner only needs the Gmail address that will be on the allow list.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project, for example `ChellsHub`.
2. Go to **APIs & Services → OAuth consent screen**. Choose **External**. Set the app name to ChellsHub and use a support email you can check. The scopes you need are the default OpenID ones: `openid`, `email`, and `profile`.
3. While the app is in **Testing**, add the owner's Gmail under **Test users**. Google will only show the consent screen to test users until the app is published. The shop's own allow list is a second lock: even a published app only lets in addresses in `ADMIN_GOOGLE_EMAILS`.
4. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**. Choose **Web application**.
5. Under **Authorized JavaScript origins**, add `http://localhost:3000` and the public site, for example `https://chellshub.example`.
6. Under **Authorized redirect URIs**, add the callback exactly:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://chellshub.example/api/auth/google/callback` (use the real public address)
7. Copy the client ID and client secret into `.env`:

```bash
GOOGLE_CLIENT_ID=the-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=the-client-secret
ADMIN_GOOGLE_EMAILS=owner@gmail.com
```

More than one owner email is fine: `owner@gmail.com, helper@gmail.com`.

On Fly.io the app sees the public `https` address, so you usually do not set `GOOGLE_REDIRECT_URI`. Set it only when sign-in bounces to the wrong host. It must be the same callback you entered in Google Cloud.

Customers are not signed in with Google. Only the allow-listed owner accounts can open `/admin`. A Google account that is not on the list is sent back to the login page, and the page does not repeat that email address.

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
  SESSION_SECRET='paste-the-long-random-string-here' \
  GOOGLE_CLIENT_ID='paste-the-client-id' \
  GOOGLE_CLIENT_SECRET='paste-the-client-secret' \
  ADMIN_GOOGLE_EMAILS='owner@gmail.com'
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
- The owner pages are `/admin` (products) and `/admin/orders`. Visitors are sent to `/admin/login`.
- The owner can sign in with Google, if those env vars are set, or with the username and password. Both use the same signed cookie.
- Google sign-in checks the email against `ADMIN_GOOGLE_EMAILS` on every request. The password is checked against a bcrypt hash. Neither secret is in the code.
- The login cookie is httpOnly, signed, and lasts 7 days. A wrong password is rate limited.
- A customer's cart lives in the browser. Checkout writes an order into SQLite using the prices in the database at that moment, then the owner sees it under Orders.
- The public confirmation page shows the order code only. It does not show the phone number or delivery notes.
- Uploaded files must be real JPG, PNG, WEBP, or GIF images, and must be under 5 MB after the phone resizes them.
- Sample products are loaded once, from `seed/products.json`, the first time the database is created.

```text
src/app/page.tsx                 Homepage
src/app/shop/page.tsx            Shop grid
src/app/cart/page.tsx            Cart and checkout
src/app/order/[code]/page.tsx    Order code after checkout
src/app/admin/page.tsx           Owner products
src/app/admin/orders/page.tsx    Owner orders
src/app/admin/login/page.tsx     Owner sign-in
src/app/api/auth/google/         Google OAuth start and callback
src/lib/products.ts              Product list shared by the shop and the owner page
src/lib/orders.ts                Checkout and order status
src/lib/db.ts                    SQLite database and first-run samples
seed/                            Sample names, prices, and pictures
```
