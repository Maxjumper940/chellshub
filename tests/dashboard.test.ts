import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  consoleItems,
  dashboardActions,
  dashboardCards,
  dashboardPanels,
  summarizeDashboard,
  welcomeName,
} from "../src/lib/dashboard.ts";

describe("admin dashboard", () => {
  test("names the person from a helper name, then an email, then a username", () => {
    assert.equal(welcomeName({ name: "Ada", email: "ada@gmail.com", username: "ada@gmail.com" }), "Ada");
    assert.equal(welcomeName({ name: "  ", email: "owner@gmail.com", username: "owner@gmail.com" }), "owner");
    assert.equal(welcomeName({ name: "", username: "admin" }), "admin");
  });

  test("shows an owner every card, action, panel, and menu", () => {
    const owner = { kind: "owner" as const, sections: ["products", "orders"] as const };
    assert.deepEqual(dashboardCards(owner), [
      "products",
      "needsPrice",
      "categories",
      "ordersToday",
      "pending",
      "completed",
      "revenue",
      "helpers",
    ]);
    assert.deepEqual(dashboardActions(owner), ["addProduct", "setPrices", "viewOrders", "addCategory", "addHelper"]);
    assert.deepEqual(dashboardPanels(owner), ["orders", "products"]);
    assert.deepEqual(
      consoleItems(owner).map((item) => item.label),
      ["Dashboard", "Products", "Categories", "Reviews", "Import", "Orders", "Helpers", "Settings"],
    );
  });

  test("hides orders and helpers from a products helper", () => {
    const helper = { kind: "helper" as const, sections: ["products"] as const };
    assert.deepEqual(dashboardCards(helper), ["products", "needsPrice", "categories"]);
    assert.deepEqual(dashboardActions(helper), ["addProduct", "setPrices", "addCategory"]);
    assert.deepEqual(dashboardPanels(helper), ["products"]);
    assert.deepEqual(
      consoleItems(helper).map((item) => item.id),
      ["dashboard", "products", "categories", "reviews"],
    );
  });

  test("hides products from an orders helper", () => {
    const helper = { kind: "helper" as const, sections: ["orders"] as const };
    assert.deepEqual(dashboardCards(helper), ["ordersToday", "pending", "completed", "revenue"]);
    assert.deepEqual(dashboardActions(helper), ["viewOrders"]);
    assert.deepEqual(dashboardPanels(helper), ["orders"]);
    assert.deepEqual(
      consoleItems(helper).map((item) => item.id),
      ["dashboard", "orders"],
    );
  });

  test("counts today, this week, and pending orders in Lagos time", () => {
    const now = new Date("2026-10-20T12:00:00.000Z");
    const summary = summarizeDashboard({
      now,
      productCount: 4,
      categoryCount: 2,
      helperCount: 1,
      orders: [
        { status: "pending", totalKobo: 100000, createdAt: "2026-10-20T08:00:00.000Z" },
        { status: "done", totalKobo: 250000, createdAt: "2026-10-19T23:30:00.000Z" },
        { status: "confirmed", totalKobo: 50000, createdAt: "2026-10-18T23:30:00.000Z" },
        { status: "done", totalKobo: 900000, createdAt: "2026-10-18T20:00:00.000Z" },
      ],
    });
    assert.equal(summary.products, 4);
    assert.equal(summary.categories, 2);
    assert.equal(summary.helpers, 1);
    assert.equal(summary.ordersToday, 2);
    assert.equal(summary.pending, 1);
    assert.equal(summary.completed, 2);
    assert.equal(summary.revenueKobo, 400000);
  });

  test("leaves an unpaid online checkout out of the shop totals", () => {
    const now = new Date("2026-10-20T12:00:00.000Z");
    const summary = summarizeDashboard({
      now,
      productCount: 1,
      categoryCount: 0,
      helperCount: 0,
      orders: [
        { status: "pending", totalKobo: 100000, createdAt: "2026-10-20T08:00:00.000Z", paymentStatus: "offline" },
        {
          status: "pending",
          totalKobo: 900000,
          createdAt: "2026-10-20T09:00:00.000Z",
          paymentStatus: "awaiting_payment",
        },
      ],
    });
    assert.equal(summary.ordersToday, 1);
    assert.equal(summary.pending, 1);
    assert.equal(summary.revenueKobo, 100000);
  });
});
