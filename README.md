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
   - If you want, type a **Description**: size, material, how to use it. Customers see it when they tap the product.
   - Tap **Save product**.
4. Open **Shop** to check it. If the shop page was already open, refresh it.
5. To change a product, tap **Edit**, change what you need, and tap **Save changes**. Leave the photo empty to keep the current one.
6. To remove a product, tap **Delete** and confirm.
7. Categories are optional. Tap **Add category**, then choose it when you add or edit a product. Leave the choice on **Uncategorised** if you do not want one. **Up** and **Down** change the order of the chips on the shop. **Rename** keeps the same shop link. **Delete** removes the category and leaves the products in the shop.
8. To change a price fast, type the new price in the box under the product in **In the shop now** and tap **Change price**. You do not need to open Edit.
9. Tap **Orders** to see what customers sent. Each order shows the items, the total in naira, the customer's name, phone, delivery address, and any notes. A Flutterwave payment shows **Paid · Flutterwave** once it is confirmed. **Awaiting payment** means the customer has not finished paying. **Pay on delivery** means the shop still arranges payment. Tap **Open in Google Maps** to see where it goes. Tap **Call** or **WhatsApp** to reach the customer. Tap **Pending**, **Confirmed**, or **Done** to update it. The customer sees the same progress on their order page. Use the **Pending**, **Confirmed**, and **Done** tabs at the top to see one kind at a time.
10. Tap **Reviews** to read what customers wrote. New reviews wait under **Waiting**. Tap **Approve** to show one on the product, or **Delete** to remove it. Only approved reviews show in the shop. Anyone with the Products section can do this.
11. Tap **Helpers** to let someone else help. Type their Gmail address, a name if you want, and tick **Products**, **Orders**, or both. They sign in with **Continue with Google** on the same login page. They only see the sections you ticked. Tap **Save** after you change their sections. Tap **Pause** to stop them without deleting the row, or **Remove** to delete them. The change applies the next time they open a page.

The username and password sign-in is an owner too. It can open every section, including Helpers. Addresses in `ADMIN_GOOGLE_EMAILS` are owners as well. Do not put a helper in that list. Add helpers from the Helpers page.

Photos are resized before they are saved, and the original file name is not kept.

## For customers

Customers do not need an account.

1. Open **Shop**. Swipe the category chips, or stay on **All**. Tap **Add to cart** on a product. The photo flies to **Cart**, and the number goes up.
   Tap a product's photo to see its description and reviews. Tap **Write a review** to leave a name, 1 to 5 stars, and a few words. The review shows after the shop approves it.
2. Open **Cart**. Change the quantity, or tap **Remove**.
3. The total uses the prices currently in the shop, in Nigerian naira (₦).
4. Type a name, a phone number, the delivery address, the area or city, and any delivery notes, then tap **Review order**. The phone remembers these details for next time unless the box is unticked.
5. Check the address and items on **Check your order**. Tap **Change** to fix anything.
6. If the shop has Flutterwave turned on, type your email and tap **Pay with Flutterwave**. You pay on Flutterwave's page, then come back here. **Pay with Paystack** appears only when that option is turned on too. If online payment is not turned on, tap **Confirm and place order**. The shop will call about payment.
7. The next page shows an order code such as `CH-K4M9QX` and the order's progress: Received, Confirmed, Delivered. Keep the code, or bookmark the page. **Track my order** at the bottom of every page finds it again. **Message the shop on WhatsApp** sends the code to the shop.

The cart stays in that browser until the order is placed or the items are removed. Refreshing the page keeps the cart. Another phone has its own cart.

The welcome sentence on the homepage is in `src/app/(store)/page.tsx`. Changing that sentence is a code change. Products are not.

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
| `GOOGLE_REDIRECT_URI` | On the live site | Production callback, `https://www.chellshub.com.ng/api/auth/google/callback` |
| `PUBLIC_SITE_URL` | For online payment | `https://www.chellshub.com.ng`, so Flutterwave returns the customer to the live shop |
| `FLUTTERWAVE_SECRET_KEY` | To take Flutterwave | Secret key from the Flutterwave dashboard. Leave blank to keep pay-on-delivery |
| `FLUTTERWAVE_PUBLIC_KEY` | No | Public key. Hosted checkout does not send it to the browser |
| `FLUTTERWAVE_WEBHOOK_HASH` | With Flutterwave | Secret hash you choose. Flutterwave sends it in the `verif-hash` header |
| `PAYSTACK_SECRET_KEY` | No | Optional. Paystack appears only when this is set |
| `PAYSTACK_PUBLIC_KEY` | No | Optional. Hosted checkout does not send it to the browser |
| `RESEND_API_KEY` | No | Sends the receipt. Leave blank to skip email |
| `EMAIL_FROM` | With Resend | A sender Resend has verified |
| `OWNER_NOTIFY_EMAIL` | No | Inbox for the new-paid-order email |
| `SUPABASE_URL` | On Vercel | Project URL from Supabase. Looks like `https://xxxx.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | On Vercel | Service role key. The server uses it. Never put it in the browser |
| `SUPABASE_DB_URL` | For setup only | Postgres connection string. Used by `npm run db:setup`, not by the website |
| `DATA_DIR` | Local only | SQLite folder when Supabase is not set. Defaults to `./data`. Ignored on Vercel |
| `COOKIE_SECURE` | No | Set to `true` on a public HTTPS site. Leave unset for `npm run dev`. Vercel production already uses secure cookies |

Changing `ADMIN_PASSWORD_HASH` signs out password sessions. Removing an address from `ADMIN_GOOGLE_EMAILS` signs that owner out on the next page load. Pausing a helper, removing a helper, or unticking a section does the same: it applies the next time they open a page.

The Google button appears only when the client ID, the client secret, at least one owner email, and `SESSION_SECRET` are all set. If some of those are set and some are missing, the login page says Google is not finished, and the password form still works when a password hash is set.

## Google sign-in

This is done once by whoever is hosting the site. The shop owner only needs the Gmail address that will be on the allow list.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create a project, for example `ChellsHub`.
2. Go to **APIs & Services → OAuth consent screen**. Choose **External**. Set the app name to ChellsHub and use a support email you can check. The scopes you need are the default OpenID ones: `openid`, `email`, and `profile`.
3. While the app is in **Testing**, add the owner's Gmail under **Test users**. Add each helper's Gmail there too, or Google will not show them the consent screen. The shop's own list is a second lock: `ADMIN_GOOGLE_EMAILS` is only the owners. Helpers are added later on the Helpers page.
4. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**. Choose **Web application**.
5. Under **Authorized JavaScript origins**, add `http://localhost:3000` and the live shop, `https://www.chellshub.com.ng`. Add `https://chellshub.com.ng` as well if customers open the site without www.
6. Under **Authorized redirect URIs**, add the callback exactly:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://www.chellshub.com.ng/api/auth/google/callback`
7. Copy the client ID and client secret into `.env`:

```bash
GOOGLE_CLIENT_ID=the-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=the-client-secret
ADMIN_GOOGLE_EMAILS=owner@gmail.com
```

More than one owner email is fine: `owner@gmail.com, partner@gmail.com`. A helper does not go in this list.

On the live shop, set `GOOGLE_REDIRECT_URI` to `https://www.chellshub.com.ng/api/auth/google/callback`. That must be the same address you entered in Google Cloud. Vercel sends the public `https` host, so sign-in still works if you leave `GOOGLE_REDIRECT_URI` blank and the owner opens www.chellshub.com.ng. Set it when you want Google to return to that one address even if someone opened a preview link.

Customers are not signed in with Google. Owners in `ADMIN_GOOGLE_EMAILS`, and the password login, can open every admin page. A helper signs in with the same **Continue with Google** button and only opens the sections the owner ticked. Anyone else is sent back to the login page, and the page does not repeat that email address.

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

That runs every file in `supabase/migrations`, in order. The first file creates the product, order, and login-attempt tables, turns on row security so the public cannot query them, and creates a public bucket named `product-photos`. `supabase/migrations/20261020000000_helpers.sql` creates the helpers table the same way. `supabase/migrations/20261020140000_categories.sql` adds categories and an optional category on each product. Deleting a category does not delete its products. `supabase/migrations/20261106120000_payments.sql` adds Flutterwave and Paystack columns and `create_customer_order`. The website uploads photos, reads helpers, and writes categories with the service role key. Visitors only receive the public photo address.

You can do the same thing without the script. Open the Supabase **SQL Editor**, paste each migration file, and run it. If the shop is already online, paste only the files that have not been run yet. Run the helpers file before the categories file. Run the payments file after the address file (`20261022120000_order_address.sql`). It is safe to run again. Existing orders stay pay-on-delivery. New Flutterwave checkouts start as awaiting payment.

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
| `GOOGLE_REDIRECT_URI` | `https://www.chellshub.com.ng/api/auth/google/callback` |
| `PUBLIC_SITE_URL` | `https://www.chellshub.com.ng` |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave secret key, to show **Pay with Flutterwave** |
| `FLUTTERWAVE_PUBLIC_KEY` | Flutterwave public key. Optional for hosted checkout |
| `FLUTTERWAVE_WEBHOOK_HASH` | The secret hash from the Flutterwave webhook settings |
| `COOKIE_SECURE` | `true` |

3. Deploy. The live shop is [https://www.chellshub.com.ng](https://www.chellshub.com.ng). Point that domain, and `chellshub.com.ng`, at this Vercel project. Use www in Google Cloud and in `GOOGLE_REDIRECT_URI`.
4. In Google Cloud, set the JavaScript origin to `https://www.chellshub.com.ng` and the redirect URI to `https://www.chellshub.com.ng/api/auth/google/callback`.
5. Open the site, sign in, and check **Orders** after a test checkout.

Photos the owner uploads are resized in the browser, then the server checks they are a real JPG, PNG, WEBP, or GIF under 4 MB. That stays inside Vercel's upload limit. The shop shows them from the public Supabase address. `next/image` is not used, so you do not add an image host in the Next config.

## Take payment with Flutterwave

Checkout shows **Pay with Flutterwave** when `FLUTTERWAVE_SECRET_KEY` is set. Paystack is optional and shows **Pay with Paystack** only when `PAYSTACK_SECRET_KEY` is set. With neither key, the customer still places the order and the shop arranges payment.

The amount is the database price in naira at that moment. Both providers use a hosted page. The server accepts the payment only when the verified reference, provider, currency (NGN), and amount match the order. A receipt is sent once.

Do this on the live shop before turning the keys on:

1. Paste `supabase/migrations/20261106120000_payments.sql` into the Supabase SQL editor and run it, after the address migration. Until it runs, **Pay with Flutterwave** cannot save the order.
2. In Flutterwave, open **Settings → Webhooks**. Set the URL to `https://www.chellshub.com.ng/api/payments/flutterwave/webhook`. Set the secret hash to the same value as `FLUTTERWAVE_WEBHOOK_HASH`. Flutterwave sends that value in the `verif-hash` header. The server checks the hash, then calls Flutterwave verify. It does not trust the webhook body for the amount.
3. Set `PUBLIC_SITE_URL` to `https://www.chellshub.com.ng`. After payment, Flutterwave sends the customer to `https://www.chellshub.com.ng/api/payments/flutterwave/callback`, and the shop verifies the charge again.
4. Put `FLUTTERWAVE_SECRET_KEY` in the Vercel production environment. `FLUTTERWAVE_PUBLIC_KEY` is optional. Hosted checkout does not send it to the browser. Test keys work. Do not commit a real key.
5. Optional receipts: set `RESEND_API_KEY`, `EMAIL_FROM` (a sender Resend has verified), and `OWNER_NOTIFY_EMAIL`. Leave the Resend key blank to skip email. The payment is still marked paid.

Paystack, if you want it as a second button:

- Webhook URL: `https://www.chellshub.com.ng/api/payments/paystack/webhook`
- Paystack signs the body with `PAYSTACK_SECRET_KEY`. The header is `x-paystack-signature`.
- The customer returns to `https://www.chellshub.com.ng/api/payments/paystack/callback`.

`www.chellshub.com.ng` is the address to give Flutterwave, Paystack, and Google. `chellshub.com.ng` can point at the same Vercel project. A preview on `chellshub.vercel.app` is not the webhook URL.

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
npm run lint
npm run typecheck
npm run build
npm run e2e
```

`npm run e2e` needs the build from the line above. It opens the shop in a phone-sized browser, adds to the cart, places an order, and checks the owner and helper pages.

## How the pieces fit

- The homepage and the shop page read the same product list as the owner page.
- The owner opens `/admin`, a dashboard with the numbers for the shop. Products are at `/admin/products`, categories at `/admin/categories`, orders at `/admin/orders`, helpers at `/admin/helpers`, import at `/admin/import`, and the WhatsApp number at `/admin/settings`. Visitors are sent to `/admin/login`. A helper only sees the sections they were given. Import and settings are for the owner. The console has a light and dark theme stored in the browser.
- A product can be saved with no price. The shop shows Ask for price and a WhatsApp button instead of Add to cart. The dashboard counts those products under Needs price. The default WhatsApp number is +2349067998885 until the owner changes it. An item with no price cannot be checked out.
- Import reads a CSV whose first row is `name,price,category,image`. A blank price means Ask for price. The image column is the photo file name. Photos are chosen in the browser and uploaded one at a time. Running the same CSV again skips a row whose name and photo are already saved. Update existing products replaces the photo when the name matches, and changes the category or price only when that cell is filled in and different.
- The owner can sign in with Google, if those env vars are set, or with the username and password. Both use the same signed cookie. A helper uses the Google button and the same kind of cookie.
- Google owner sign-in checks the email against `ADMIN_GOOGLE_EMAILS` on every request. Helper sign-in checks the helpers table on every request, so a pause, a removal, or an unticked section applies on the next page. Sections are not stored in the cookie. The password is checked against a bcrypt hash. Neither secret is in the code.
- A helper who opens a section they were not given is turned away by the server, even if they type the address themselves. Only an owner sees the Helpers page.
- The login cookie is httpOnly, signed, and lasts 7 days. A wrong password is rate limited.
- A customer's cart lives in the browser. Checkout writes an order into Supabase (or the local SQLite file) using the prices in the database at that moment, then the owner sees it under Orders. With Flutterwave or Paystack configured, that order stays awaiting payment until the server verifies the charge. The cart is cleared when the hosted payment page opens.
- Categories are optional. The shop address `/shop?category=bags` can be shared. Deleting a category leaves the products in the shop as Uncategorised.
- The public order page shows the order code and its progress only. It does not show the name, phone number, address, or delivery notes.
- `supabase/migrations/20261022120000_order_address.sql` adds the delivery address to orders. Run it in the Supabase SQL editor. Until it runs, orders still save, and the address is written at the top of the delivery notes.
- `supabase/migrations/20261106120000_payments.sql` adds customer email, payment status, and `create_customer_order`. Run it after the address migration. Existing orders stay pay-on-delivery. Pay-on-delivery still works before this file is run. Online payment does not.
- Uploaded files must be real JPG, PNG, WEBP, or GIF images, and must be under 4 MB after the phone resizes them.
- On Vercel, wrong password attempts are counted in Supabase so the limit still works when the server wakes up cold. On your computer, without Supabase, that count stays in memory.
- Sample products are loaded once, from `seed/products.json`. `npm run seed` loads them into Supabase. They do not come back after the owner deletes them.

```text
src/app/(store)/page.tsx            Homepage
src/app/(store)/shop/page.tsx       Shop grid
src/app/(store)/cart/page.tsx       Cart and checkout
src/app/(store)/order/[code]/page.tsx  Order code after checkout
src/app/admin/page.tsx              Dashboard
src/app/admin/products/page.tsx     Products
src/app/admin/categories/page.tsx   Categories
src/app/admin/orders/page.tsx       Orders
src/app/admin/helpers/page.tsx      Helpers, owners only
src/app/admin/import/page.tsx       CSV import, owners only
src/app/admin/settings/page.tsx     WhatsApp number, owners only
src/app/admin/login/page.tsx        Owner and helper sign-in
src/app/api/auth/google/         Google OAuth start and callback
src/lib/products.ts              Product list shared by the shop and the owner page
src/lib/orders.ts                Checkout and order status
src/lib/payments/                Flutterwave and Paystack checkout, verify, and webhooks
src/app/api/payments/            Payment return URLs and webhooks
src/lib/helpers.ts               Helper list and the sections they may open
src/lib/supabase/                Supabase products, orders, photos, and seed
src/lib/db.ts                    Local SQLite, used when Supabase is not configured
supabase/migrations/             SQL to paste or run with npm run db:setup
seed/                            Sample names, prices, and pictures
```
