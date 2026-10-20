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
7. Tap **Orders** to see what customers sent. Each order shows the items, the total in naira, the customer's name, email, and phone, any delivery notes, and whether it is awaiting payment or paid. Paid orders also show Paystack or Flutterwave and the payment reference. Tap **Pending**, **Confirmed**, or **Done** only after the payment is in.
8. Tap **Helpers** to let someone else help. Type their Gmail address, a name if you want, and tick **Products**, **Orders**, or both. They sign in with **Continue with Google** on the same login page. They only see the sections you ticked. Tap **Save** after you change their sections. Tap **Pause** to stop them without deleting the row, or **Remove** to delete them. The change applies the next time they open a page.

The username and password sign-in is an owner too. It can open every section, including Helpers. Addresses in `ADMIN_GOOGLE_EMAILS` are owners as well. Do not put a helper in that list. Add helpers from the Helpers page.

Photos are resized before they are saved, and the original file name is not kept.

## For customers

Sign in before you pay. Customer sign-in is separate from the owner and helper login. A customer account cannot open the admin pages.

1. Open **Shop** and tap **Add to cart** on a product. The number on **Cart** goes up.
2. Open **Cart**. Change the quantity, or tap **Remove**.
3. The total uses the prices currently in the shop, in Nigerian naira (₦).
4. Tap **Continue with Google**. Your name and email fill in from that account. There is no email magic link.
5. Type a phone number and any delivery notes.
6. Tap **Pay with Paystack** or **Pay with Flutterwave**. Only the ones the host has set up are shown. You finish payment on that provider’s page.
7. When the payment is confirmed, the next page shows an order code such as `CH-K4M9QX`. A receipt email goes to you, and the owner gets a new-order email, when email is set up. Open **My orders** to see the status.

The cart stays in that browser until the payment is confirmed or the items are removed. Refreshing the page keeps the cart. Another phone has its own cart.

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
| `ADMIN_GOOGLE_EMAILS` | For Google login | Owner Gmail addresses, separated by commas. These people can open every section. Helpers are not listed here |
| `GOOGLE_REDIRECT_URI` | On Vercel | Production callback, for example `https://chellshub.vercel.app/api/auth/google/callback` |
| `SUPABASE_URL` | On Vercel | Project URL from Supabase. Looks like `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | On Vercel | Service role key. The server uses it. Never put it in the browser |
| `SUPABASE_DB_URL` | For setup only | Postgres connection string. Used by `npm run db:setup`, not by the website |
| `DATA_DIR` | Local only | SQLite folder when Supabase is not set. Defaults to `./data`. Ignored on Vercel |
| `COOKIE_SECURE` | No | Set to `true` on a public HTTPS site. Leave unset for `npm run dev`. Vercel production already uses secure cookies |
| `PAYSTACK_SECRET_KEY` | For Paystack | Secret key from the Paystack dashboard. Test keys start with `sk_test_`. The **Pay with Paystack** button is hidden when this is blank |
| `PAYSTACK_PUBLIC_KEY` | No | Public key, if the dashboard gives you one. Hosted checkout does not send it to the browser |
| `FLUTTERWAVE_SECRET_KEY` | For Flutterwave | Secret key from the Flutterwave dashboard. Test keys look like `FLWSECK_TEST-...`. The **Pay with Flutterwave** button is hidden when this is blank |
| `FLUTTERWAVE_PUBLIC_KEY` | No | Public key. Hosted checkout does not send it to the browser |
| `FLUTTERWAVE_WEBHOOK_HASH` | For Flutterwave webhooks | The secret hash you type in the Flutterwave webhook settings. Flutterwave sends it back as `verif-hash` |
| `RESEND_API_KEY` | For receipts | API key from [Resend](https://resend.com). Leave blank and the shop still takes payment, but it only writes a log instead of sending email |
| `EMAIL_FROM` | For receipts | Sender address Resend has verified, for example `ChellsHub <receipts@yourdomain.com>` |
| `OWNER_NOTIFY_EMAIL` | For the owner email | Where to send “new paid order”. The customer receipt still sends if this is blank |

Changing `ADMIN_PASSWORD_HASH` signs out password sessions. Removing an address from `ADMIN_GOOGLE_EMAILS` signs that owner out on the next page load. Pausing a helper, removing a helper, or unticking a section does the same: it applies the next time they open a page.

The owner Google button appears only when the client ID, the client secret, at least one owner email, and `SESSION_SECRET` are all set. If some of those are set and some are missing, the owner login page says Google is not finished, and the password form still works when a password hash is set.

The customer **Continue with Google** button needs the client ID, the client secret, and `SESSION_SECRET`. It does not need `ADMIN_GOOGLE_EMAILS`. Any verified Google account can check out. That sign-in is stored in a different cookie from the admin cookie, so it does not grant owner or helper access.

## Google sign-in

This is done once by whoever is hosting the site. The shop owner only needs the Gmail address that will be on the allow list.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project, for example `ChellsHub`.
2. Go to **APIs & Services → OAuth consent screen**. Choose **External**. Set the app name to ChellsHub and use a support email you can check. The scopes you need are the default OpenID ones: `openid`, `email`, and `profile`.
3. While the app is in **Testing**, add the owner's Gmail under **Test users**. Add each helper's Gmail there too, or Google will not show them the consent screen. The shop's own list is a second lock: `ADMIN_GOOGLE_EMAILS` is only the owners. Helpers are added later on the Helpers page.
4. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**. Choose **Web application**.
5. Under **Authorized JavaScript origins**, add `http://localhost:3000` and the public site, for example `https://chellshub.vercel.app`.
6. Under **Authorized redirect URIs**, add the owner callback and the customer callback exactly:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://chellshub.vercel.app/api/auth/google/callback` (use the real Vercel address)
   - `http://localhost:3000/api/auth/customer/google/callback`
   - `https://chellshub.vercel.app/api/auth/customer/google/callback`
7. Copy the client ID and client secret into `.env`:

```bash
GOOGLE_CLIENT_ID=the-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=the-client-secret
ADMIN_GOOGLE_EMAILS=owner@gmail.com
```

More than one owner email is fine: `owner@gmail.com, partner@gmail.com`. A helper does not go in this list.

On Vercel, set `GOOGLE_REDIRECT_URI` to the production callback, such as `https://chellshub.vercel.app/api/auth/google/callback`. That must be the same address you entered in Google Cloud. Vercel sends the public `https` host, so sign-in still works if you leave `GOOGLE_REDIRECT_URI` blank and the owner opens the production site. Set it when you want Google to return to that one address even if someone opened a preview link.

Owners in `ADMIN_GOOGLE_EMAILS`, and the password login, can open every admin page. A helper signs in with the same **Continue with Google** button on the owner login page and only opens the sections the owner ticked. Anyone else is sent back to that login page, and the page does not repeat that email address.

Customers use a different button, on the cart and on `/account/login`. Their callback is `/api/auth/customer/google/callback`. A customer session cannot open `/admin`.

## Payments and receipts

Checkout asks the customer to pay with **Paystack** or **Flutterwave**. The button is shown only when that provider’s secret key is set. The amount is read from the product prices in the database at that moment, in naira (stored as kobo). The browser total is only a preview.

Both providers use their hosted payment page:

- Paystack: initialize a transaction, then the customer returns to `/api/payments/paystack/callback`.
- Flutterwave Standard: create a payment, then the customer returns to `/api/payments/flutterwave/callback`.

The server checks the payment again on that return, and again when the provider calls the webhook. It accepts the payment only when the reference, the provider, the currency (NGN), and the amount all match the saved order. A second notice for the same payment does not send a second receipt.

Test-mode keys work with the same URLs. Use a Paystack test secret (`sk_test_...`) and a Flutterwave test secret. Do not put live keys in git.

In each dashboard, paste the webhook for the live site:

| Provider | Webhook URL | What to set |
| --- | --- | --- |
| Paystack | `https://chellshub.vercel.app/api/payments/paystack/webhook` | Paystack signs the body with `PAYSTACK_SECRET_KEY`. The shop checks the `x-paystack-signature` header |
| Flutterwave | `https://chellshub.vercel.app/api/payments/flutterwave/webhook` | Set the secret hash to the same value as `FLUTTERWAVE_WEBHOOK_HASH`. Flutterwave sends it as `verif-hash` |

Receipts use [Resend](https://resend.com) on the free tier. Set `RESEND_API_KEY` and `EMAIL_FROM`. Set `OWNER_NOTIFY_EMAIL` to the address that should hear about a new paid order. If Resend is not configured, payment still completes and the server logs that the receipt was skipped.

`PAYSTACK_PUBLIC_KEY` and `FLUTTERWAVE_PUBLIC_KEY` are optional. This shop uses hosted checkout, so those public keys are not required in the browser.

## Deploy on Vercel + Supabase

This is the free way to put the shop online. [Vercel Hobby](https://vercel.com/pricing) runs the website. [Supabase](https://supabase.com/pricing) keeps the products, orders, and photos. Neither asks for a card on the free plan. Vercel does not keep a disk, so the shop does not store its database on the server.

You need a Supabase account and a Vercel account. Use the same GitHub account you used for this project if you can.

### 1. Create the Supabase project

1. In Supabase, create a new project. Wait until it finishes starting.
2. Open **Project Settings → API**.
3. Copy **Project URL**. That is `SUPABASE_URL`.
4. Copy the **service_role** key. That is `SUPABASE_SERVICE_ROLE_KEY`. It can read and write everything. Do not put it in a web page, a screenshot, or git.
5. Open **Project Settings → Database → Connection string → URI**. Copy it. That is `SUPABASE_DB_URL`. It contains the database password.

### 2. Create the tables and the photo bucket

On your computer, from this folder, with those three values in `.env`:

```bash
npm install
npm run db:setup
```

That runs every file in `supabase/migrations`, in order. The first file creates the product, order, and login-attempt tables, turns on row security so the public cannot query them, and creates a public bucket named `product-photos`. `supabase/migrations/20261020000000_helpers.sql` creates the helpers table the same way. `supabase/migrations/20261020120000_payments.sql` adds payment columns and the customer checkout function. The website uploads photos, reads helpers, and writes orders with the service role key. Visitors only receive the public photo address.

You can do the same thing without the script. Open the Supabase **SQL Editor**, paste each migration file, and run it. If the shop is already online, paste only the files that have not been run yet. Run the helpers file before the payments file. Existing orders stay marked paid, because they were accepted before online payment.

### 3. Load the sample products

```bash
npm run seed
```

That uploads the four sample photos and inserts the sample products. Run it again and it does nothing. After the owner deletes the samples, they stay deleted.

The website also loads those samples the first time someone opens the shop, if the seed files are present and the shop is still empty. `npm run seed` is the step to rely on.

### 4. Deploy on Vercel

1. In Vercel, import this GitHub repository. Framework preset: Next.js. Node.js version: **22**.
2. Add these environment variables for Production (and Preview if you want previews to work):

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key |
| `SESSION_SECRET` | Long random string, at least 32 characters |
| `ADMIN_PASSWORD_HASH` | From `npm run hash-password`, or leave blank for Google only |
| `ADMIN_USERNAME` | `admin`, unless you want another name |
| `GOOGLE_CLIENT_ID` | From Google Cloud, if you use Google sign-in |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud |
| `ADMIN_GOOGLE_EMAILS` | The owner's Gmail address |
| `GOOGLE_REDIRECT_URI` | `https://chellshub.vercel.app/api/auth/google/callback` |
| `PAYSTACK_SECRET_KEY` | Paystack secret key. Test or live |
| `PAYSTACK_PUBLIC_KEY` | Optional |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave secret key. Test or live |
| `FLUTTERWAVE_PUBLIC_KEY` | Optional |
| `FLUTTERWAVE_WEBHOOK_HASH` | Same secret hash you save in the Flutterwave webhook settings |
| `RESEND_API_KEY` | Resend API key, or leave blank to skip email |
| `EMAIL_FROM` | Verified sender, for example `ChellsHub <receipts@yourdomain.com>` |
| `OWNER_NOTIFY_EMAIL` | Owner inbox for new paid orders |
| `COOKIE_SECURE` | `true` |

3. Deploy. Vercel prints the site address. If it is not `chellshub.vercel.app`, use the real address in Google Cloud and in `GOOGLE_REDIRECT_URI`.
4. In Google Cloud, set the JavaScript origin to `https://your-site.vercel.app` and add both redirect URIs: `https://your-site.vercel.app/api/auth/google/callback` and `https://your-site.vercel.app/api/auth/customer/google/callback`.
5. In Paystack and Flutterwave, paste the webhook URLs from the payments section above.
6. Open the site, sign in as a customer, pay with a test card, and check **Orders**.

Photos the owner uploads are resized in the browser, then the server checks they are a real JPG, PNG, WEBP, or GIF under 4 MB. That stays inside Vercel's upload limit. The shop shows them from the public Supabase address. `next/image` is not used, so you do not add an image host in the Next config.

### Try it on your computer

Leave `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` blank and the site uses a SQLite file in `data/`. That is only for your computer. `npm run dev` then works without Supabase.

To use the same Supabase project from your computer, put the Supabase values in `.env` and run `npm run db:setup` and `npm run seed` first. `npm run dev` then reads and writes Supabase.

Docker still runs the SQLite copy for a local trial:

```bash
cp .env.example .env
# Fill in SESSION_SECRET and ADMIN_PASSWORD_HASH. Leave the Supabase lines blank.
docker compose up --build
```

## Checks

```bash
npm test
npm run typecheck
npm run build
```

## How the pieces fit

- The homepage and the shop page read the same product list as the owner page.
- The owner pages are `/admin` (products), `/admin/orders`, and `/admin/helpers`. Visitors are sent to `/admin/login`.
- The owner can sign in with Google, if those env vars are set, or with the username and password. Both use the same signed cookie. A helper uses the Google button and the same kind of cookie.
- Customers sign in with Google on a separate cookie. That cookie has the customer role only. It is not an owner session and it is not a helper session.
- Google owner sign-in checks the email against `ADMIN_GOOGLE_EMAILS` on every request. Helper sign-in checks the helpers table on every request, so a pause, a removal, or an unticked section applies on the next page. Sections are not stored in the cookie. The password is checked against a bcrypt hash. Neither secret is in the code.
- A helper who opens a section they were not given is turned away by the server, even if they type the address themselves. Only an owner sees the Helpers page.
- The login cookie is httpOnly, signed, and lasts 7 days. A wrong password is rate limited.
- A customer's cart lives in the browser. Checkout writes an order into Supabase (or the local SQLite file) using the prices in the database at that moment. The order waits as awaiting payment until Paystack or Flutterwave is verified. Then the owner can mark it pending, confirmed, or done.
- The public confirmation page shows the order code and whether it is paid. It does not show the phone number or delivery notes.
- A verified payment emails the customer a receipt and emails the owner, once. The callback and the webhook can both arrive. The second one does not send another receipt.
- Uploaded files must be real JPG, PNG, WEBP, or GIF images, and must be under 4 MB after the phone resizes them.
- On Vercel, wrong password attempts are counted in Supabase so the limit still works when the server wakes up cold. On your computer, without Supabase, that count stays in memory.
- Sample products are loaded once, from `seed/products.json`. `npm run seed` loads them into Supabase. They do not come back after the owner deletes them.

```text
src/app/page.tsx                 Homepage
src/app/shop/page.tsx            Shop grid
src/app/cart/page.tsx            Cart and checkout
src/app/order/[code]/page.tsx    Order code after payment
src/app/account/login/page.tsx   Customer Google sign-in
src/app/account/orders/page.tsx  My orders
src/app/api/payments/            Paystack and Flutterwave callbacks and webhooks
src/app/admin/page.tsx           Products
src/app/admin/orders/page.tsx    Orders
src/app/admin/helpers/page.tsx   Helpers, owners only
src/app/admin/login/page.tsx     Owner and helper sign-in
src/app/api/auth/google/         Google OAuth start and callback
src/lib/products.ts              Product list shared by the shop and the owner page
src/lib/orders.ts                Checkout and order status
src/lib/helpers.ts               Helper list and the sections they may open
src/lib/supabase/                Supabase products, orders, photos, and seed
src/lib/db.ts                    Local SQLite, used when Supabase is not configured
supabase/migrations/             SQL to paste or run with npm run db:setup
seed/                            Sample names, prices, and pictures
```
