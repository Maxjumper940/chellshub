import { expect, test } from "@playwright/test";
import { SignJWT } from "jose";

const secret = "e2e-session-secret-must-be-at-least-32";

test("a visitor cannot open the dashboard", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/products");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/categories");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/helpers");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/import");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto("/admin/settings");
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("browse, add to cart, change the cart, and place an order", async ({ page }) => {
  await page.goto("/shop");
  await expect(page.getByRole("heading", { name: "Shop" })).toBeVisible();
  await expect(page.getByRole("link", { name: "All", exact: true })).toBeVisible();
  const card = page.locator(".product-card", { hasText: "Ankara tote bag" });
  const add = card.locator(".product-actions button");
  await expect(add).toBeVisible();
  await Promise.all([page.waitForSelector(".fly-photo"), add.click()]);
  await expect(page.getByRole("status")).toContainText("Ankara tote bag added to cart");
  await expect(page.locator("#cart-target")).toContainText("1");
  await expect(add).toContainText("Added");

  await page.goto("/cart");
  await page.getByRole("button", { name: "Increase Ankara tote bag" }).click();
  await expect(page.getByLabel("Quantity for Ankara tote bag")).toContainText("2");
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("heading", { name: "Your cart is empty" })).toBeVisible();

  await page.goto("/shop");
  await page.getByRole("button", { name: "Add Raw shea butter to cart" }).click();
  await page.goto("/cart");
  await page.getByLabel("Your name").fill("Ada Buyer");
  await page.getByLabel("Phone", { exact: true }).fill("08031234567");
  await page.getByLabel("Delivery address").fill("12 Admiralty Way");
  await page.getByLabel("Area or city").fill("Lekki, Lagos");
  await page.getByLabel("Delivery notes").fill("Blue gate");
  await page.getByRole("button", { name: "Review order" }).click();
  await expect(page.getByRole("heading", { name: "Check your order" })).toBeVisible();
  await expect(page.locator(".review-card")).toContainText("12 Admiralty Way");
  await page.getByRole("button", { name: "Confirm and place order" }).click();
  await expect(page.getByText(/Order code/)).toBeVisible();
  await expect(page.getByLabel("Order progress")).toContainText("Received");
  await expect(page.locator("main")).toContainText(/CH-[A-Z0-9]{6}/);
  await expect(page.locator("main")).not.toContainText("08031234567");
  await expect(page.locator("main")).not.toContainText("Blue gate");
});

test("the owner adds, edits, and deletes a product, and categories filter the shop", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill("shop-e2e-pass");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back, admin" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Revenue this week" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add a helper" })).toBeVisible();

  await page.goto("/admin/categories");
  await page.getByLabel("Category name").fill("Bags");
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByText("/shop?category=bags")).toBeVisible();

  await page.goto("/admin/products");
  await page.locator("input[type=file]").last().setInputFiles({
    name: "tote.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await page.getByLabel("Product name").fill("Market tote");
  await page.locator("#product-form").getByLabel("Price in naira").fill("2500");
  await page.getByRole("combobox", { name: "Category", exact: true }).selectOption({ label: "Bags" });
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.locator(".shelf-item", { hasText: "Market tote" })).toBeVisible();

  await page.locator(".shelf-item", { hasText: "Market tote" }).getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Product name").fill("Market tote, large");
  await page.locator("#product-form").getByLabel("Price in naira").fill("3000");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".shelf-item", { hasText: "Market tote, large" })).toBeVisible();

  await page.goto("/shop?category=bags");
  await expect(page.getByRole("link", { name: "Bags" })).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".product-card", { hasText: "Market tote, large" })).toBeVisible();
  await expect(page.locator(".product-card", { hasText: "Ankara tote bag" })).toHaveCount(0);

  await page.goto("/shop?category=missing");
  await expect(page.getByRole("heading", { name: "That category is not in the shop" })).toBeVisible();

  await page.goto("/admin/products");
  const product = page.locator(".shelf-item", { hasText: "Market tote, large" });
  page.once("dialog", (dialog) => dialog.accept());
  await product.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deleted. It has been removed from the shop.")).toBeVisible();

  await page.goto("/shop?category=bags");
  await expect(page.getByRole("heading", { name: "Nothing in Bags" })).toBeVisible();
});

test("a helper with products access cannot open orders or helpers", async ({ page, context }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill("shop-e2e-pass");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back, admin" })).toBeVisible();
  await page.goto("/admin/helpers");
  await page.getByLabel("Gmail address").fill("ada.helper@gmail.com");
  await page.getByLabel("Name", { exact: true }).fill("Ada");
  await page.getByRole("checkbox", { name: /^Products/ }).check();
  await page.getByRole("button", { name: "Add helper" }).click();
  await expect(page.getByText("ada.helper@gmail.com")).toBeVisible();

  const token = await new SignJWT({
    role: "admin",
    username: "ada.helper@gmail.com",
    provider: "google",
    email: "ada.helper@gmail.com",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(new TextEncoder().encode(secret));

  await context.clearCookies();
  await context.addCookies([
    {
      name: "chellshub_session",
      value: token,
      url: "http://127.0.0.1:3100",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Welcome back, Ada" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Needs price" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Import" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Settings" })).toHaveCount(0);
  await page.goto("/admin/import");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/settings");
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.locator(".console-tabs").getByRole("link", { name: "Products" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Orders" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Helpers" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Revenue this week" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Add a helper" })).toHaveCount(0);
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin$/);
  await page.goto("/admin/helpers");
  await expect(page).toHaveURL(/\/admin$/);
});

test("a product with no price asks on WhatsApp, then shows Add to cart after a price is saved", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill("shop-e2e-pass");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back, admin" })).toBeVisible();
  await page.goto("/admin/products");
  await page.locator("input[type=file]").last().setInputFiles({
    name: "bowl.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await page.getByLabel("Product name").fill("Quiet bowl");
  await page.getByRole("checkbox", { name: "No price yet (Ask for price)" }).check();
  await page.getByRole("button", { name: "Save product" }).click();
  await expect(page.locator(".shelf-item", { hasText: "Quiet bowl" })).toContainText("No price");

  await page.goto("/shop");
  const card = page.locator(".product-card", { hasText: "Quiet bowl" });
  await expect(card).toContainText("Ask for price");
  await expect(card.locator(".product-actions button")).toHaveCount(0);
  const ask = card.getByRole("link", { name: "Ask for price" });
  await expect(ask).toHaveAttribute("href", /wa\.me\/2349067998885/);
  await expect(ask).toHaveAttribute("href", /Quiet%20bowl/);

  await page.goto("/admin");
  await expect(page.getByRole("link", { name: "Needs price" })).toBeVisible();
  await page.goto("/admin/products?price=missing");
  const row = page.locator(".shelf-item", { hasText: "Quiet bowl" });
  await row.getByLabel("Price in naira for Quiet bowl").fill("1200");
  await row.getByRole("button", { name: "Save price" }).click();
  await expect(page.getByText("Quiet bowl now shows its price")).toBeVisible();

  await page.goto("/shop");
  const priced = page.locator(".product-card", { hasText: "Quiet bowl" });
  await expect(priced).toContainText("₦1,200");
  await expect(priced.getByRole("button", { name: "Add Quiet bowl to cart" })).toBeVisible();

  await page.goto("/admin/import");
  await page.getByLabel("Choose the CSV").setInputFiles({
    name: "products.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("name,price,category,image\nImported cup,,Cups,cup.png\n"),
  });
  await page.getByLabel("Choose photos").setInputFiles({
    name: "cup.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await expect(page.getByRole("cell", { name: "Create" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm 1 product" }).click();
  await expect(page.getByText("Created 1.")).toBeVisible();
  await page.getByRole("button", { name: "Confirm 1 product" }).click();
  await expect(page.getByText("Already imported 1.")).toBeVisible();
});

test("a customer reviews a product, and it shows after the owner approves it", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Username").fill("admin");
  await page.getByLabel("Password").fill("shop-e2e-pass");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back, admin" })).toBeVisible();

  await page.goto("/admin/products");
  await page.locator(".shelf-item", { hasText: "Woven market basket" }).getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Description (optional)").fill("Hand woven in Oyo.\nHolds a week of shopping.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved. The shop page shows this change now.")).toBeVisible();

  await page.goto("/shop");
  await page.getByRole("button", { name: "View Woven market basket" }).click();
  const details = page.getByRole("dialog", { name: "Woven market basket" });
  await expect(details.getByRole("heading", { name: "Description" })).toBeVisible();
  await expect(details).toContainText("Hand woven in Oyo.");
  await expect(details.getByRole("heading", { name: "Reviews" })).toBeVisible();
  await expect(details).toContainText("No reviews yet.");

  await details.getByRole("button", { name: "Write a review" }).click();
  await details.getByLabel("Your name").fill("Ngozi");
  await details.getByRole("radio", { name: "4 stars" }).check();
  await details.getByLabel("Your review").fill("Strong and roomy. Worth it.");
  await details.getByRole("button", { name: "Send review" }).click();
  await expect(details.getByRole("status")).toContainText("Your review will show here once the shop has read it.");

  await page.goto("/shop");
  await page.getByRole("button", { name: "View Woven market basket" }).click();
  await expect(page.getByRole("dialog", { name: "Woven market basket" })).not.toContainText("Strong and roomy.");

  await page.goto("/admin/reviews");
  const waiting = page.locator(".review-item", { hasText: "Strong and roomy." });
  await expect(waiting).toContainText("On Woven market basket");
  await waiting.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Approved. The review shows on the product now.")).toBeVisible();

  await page.goto("/shop");
  await page.getByRole("button", { name: "View Woven market basket" }).click();
  const approved = page.getByRole("dialog", { name: "Woven market basket" });
  await expect(approved).toContainText("Strong and roomy. Worth it.");
  await expect(approved).toContainText("4 out of 5 · 1 review");
  await expect(approved).toContainText("Ngozi");
});
