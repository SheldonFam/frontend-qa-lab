import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";
import { launchBrowser } from "../../../browser/browser-manager.js";
import { assertUrlTool } from "./assert-url.tool.js";

describe("assertUrlTool", () => {
  let browser: Browser;
  let page: Page;

  beforeAll(async () => {
    browser = await launchBrowser();

    const context = await browser.newContext();
    page = await context.newPage();

    // Intercept requests so tests don't need a real website.
    await page.route("https://example.com/**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<h1>Test Page</h1>",
      });
    });
  });

  afterAll(async () => {
    await browser.close();
  });

  it("should pass when pathname matches exactly", async () => {
    await page.goto("https://example.com/dashboard");

    const result = await assertUrlTool.execute(
      { expectedPath: "/dashboard" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/dashboard",
        actualPath: "/dashboard",
        passed: true,
        reason: "URL_MATCHED",
      },
      error: null,
    });
  });

  it("should pass when URL contains query parameters", async () => {
    await page.goto("https://example.com/dashboard?tab=overview");

    const result = await assertUrlTool.execute(
      { expectedPath: "/dashboard" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/dashboard",
        actualPath: "/dashboard",
        passed: true,
        reason: "URL_MATCHED",
      },
      error: null,
    });
  });

  it("should fail when pathname does not match", async () => {
    await page.goto("https://example.com/login");

    const result = await assertUrlTool.execute(
      { expectedPath: "/dashboard" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/dashboard",
        actualPath: "/login",
        passed: false,
        reason: "URL_MISMATCH",
      },
      error: null,
    });
  });

  it("should pass when the expected path has the letters and the address has %-codes", async () => {
    await page.goto("https://example.com/wiki/吉隆坡");

    expect(page.url()).toBe(
      "https://example.com/wiki/%E5%90%89%E9%9A%86%E5%9D%A1",
    );

    const result = await assertUrlTool.execute(
      { expectedPath: "/wiki/吉隆坡" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/wiki/吉隆坡",
        actualPath: "/wiki/吉隆坡",
        passed: true,
        reason: "URL_MATCHED",
      },
      error: null,
    });
  });

  it("should pass when the expected path has the same %-codes as the address", async () => {
    await page.goto("https://example.com/wiki/吉隆坡");

    const result = await assertUrlTool.execute(
      { expectedPath: "/wiki/%E5%90%89%E9%9A%86%E5%9D%A1" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/wiki/%E5%90%89%E9%9A%86%E5%9D%A1",
        actualPath: "/wiki/吉隆坡",
        passed: true,
        reason: "URL_MATCHED",
      },
      error: null,
    });
  });

  it("should fail when a %-coded slash is compared with a real slash, because they are different paths", async () => {
    await page.goto("https://example.com/files/a%2Fb");

    const result = await assertUrlTool.execute(
      { expectedPath: "/files/a/b" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/files/a/b",
        actualPath: "/files/a%2Fb",
        passed: false,
        reason: "URL_MISMATCH",
      },
      error: null,
    });
  });

  it("should compare a broken %-code as it is instead of crashing", async () => {
    await page.goto("https://example.com/report");

    const result = await assertUrlTool.execute(
      { expectedPath: "/report%E0%A4%A" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/report%E0%A4%A",
        actualPath: "/report",
        passed: false,
        reason: "URL_MISMATCH",
      },
      error: null,
    });
  });

  it("should fail when expected path is different", async () => {
    await page.goto("https://example.com/dashboard");

    const result = await assertUrlTool.execute(
      { expectedPath: "/profile" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        expectedPath: "/profile",
        actualPath: "/dashboard",
        passed: false,
        reason: "URL_MISMATCH",
      },
      error: null,
    });
  });
});
