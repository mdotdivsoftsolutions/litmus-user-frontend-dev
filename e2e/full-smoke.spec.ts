import { test, expect, type Page } from "@playwright/test";

const PUBLIC_ROUTES = [
  "/", "/home", "/about", "/blogs", "/careers", "/cart", "/consultation", "/contact",
  "/faqs", "/forgot-password", "/help", "/labs", "/nabl", "/packages", "/privacy",
  "/register", "/support", "/terms", "/tests", "/orders", "/profile", "/reports", "/bookings/new",
];

/** Collect uncaught page errors and API responses >= 500 while a page is in use. */
function watch(page: Page) {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/api/") && r.status() >= 500) serverErrors.push(`${r.status()} ${r.url()}`);
  });
  return { pageErrors, serverErrors };
}

test.describe("user app — every route renders", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`route ${route}`, async ({ page }) => {
      const w = watch(page);
      const res = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `HTTP status for ${route}`).toBeLessThan(400);
      await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
      await expect(page.locator("main, body").first()).toBeVisible();
      await expect(page.getByText(/Application error|Unhandled Runtime Error|Something went wrong/i)).toHaveCount(0);
      expect(w.pageErrors, `JS errors on ${route}`).toEqual([]);
      expect(w.serverErrors, `API 5xx on ${route}`).toEqual([]);
    });
  }
});

test.describe("user app — detail pages and flows", () => {
  for (const [list, pattern] of [["/tests", /\/tests\/[^/?#]+/], ["/packages", /\/packages\/[^/?#]+/], ["/labs", /\/labs\/[^/?#]+/], ["/blogs", /\/blogs\/[^/?#]+/]] as const) {
    test(`first item on ${list} opens a working detail page`, async ({ page }) => {
      const w = watch(page);
      await page.goto(list);
      await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
      const links = page.locator(`main a[href^="${list}/"]`);
      const count = await links.count();
      test.skip(count === 0, `no items listed on ${list}`);
      const href = await links.first().getAttribute("href");
      const res = await page.goto(href!);
      expect(res?.status()).toBeLessThan(400);
      await expect(page).toHaveURL(pattern);
      await expect(page.locator("h1").first()).toBeVisible({ timeout: 20_000 });
      expect(w.pageErrors).toEqual([]);
      expect(w.serverErrors).toEqual([]);
    });
  }

  test("header search returns results", async ({ page }) => {
    await page.goto("/");
    const box = page.getByPlaceholder(/Search for tests, products/i);
    await box.fill("water");
    await page.waitForTimeout(1500);
    await box.press("Enter");
    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
    await expect(page.getByText(/water/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test("unknown route shows 404 page", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist-xyz");
    expect(res?.status()).toBe(404);
  });

  test("cart button opens cart", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Shopping Cart/i }).click();
    await expect(page.getByText(/cart/i).first()).toBeVisible();
  });

  test("mobile viewport renders home without horizontal overflow", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => {});
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
