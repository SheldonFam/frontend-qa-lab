import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, Page } from "playwright";

import { createPage, launchBrowser } from "../../../browser/browser-manager.js";
import { assertImagesLoadedTool } from "./assert-images-loaded.tool.js";

const SITE = "https://images.test";

const ONE_PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

const SVG_WITHOUT_SIZE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';

describe("assertImagesLoadedTool", () => {
  let browser: Browser;
  let page: Page;
  let pageBody = "";

  beforeAll(async () => {
    browser = await launchBrowser();
    const context = await browser.newContext();
    page = await createPage(context);

    await page.route(`${SITE}/**`, (route) => {
      const path = new URL(route.request().url()).pathname;

      if (path === "/") {
        return route.fulfill({ contentType: "text/html", body: pageBody });
      }

      if (path === "/ok.png" || path === "/lazy.png") {
        return route.fulfill({ contentType: "image/png", body: ONE_PIXEL_PNG });
      }

      if (path === "/icon.svg") {
        return route.fulfill({
          contentType: "image/svg+xml",
          body: SVG_WITHOUT_SIZE,
        });
      }

      if (path === "/corrupt.png") {
        return route.fulfill({
          contentType: "image/png",
          body: "not an image",
        });
      }

      return route.fulfill({ status: 404, body: "Not found" });
    });
  });

  afterAll(async () => {
    await browser.close();
  });

  async function checkImages(body: string) {
    pageBody = body;
    await page.goto(`${SITE}/`);

    const result = await assertImagesLoadedTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    return result.data;
  }

  it("should pass when every image has loaded", async () => {
    const data = await checkImages(`
      <img src="/ok.png" alt="Logo" />
      <img src="/icon.svg" alt="Icon without a set size" />
    `);

    expect(data).toEqual({
      passed: true,
      reason: "ALL_IMAGES_LOADED",
      checkedImages: 2,
      brokenImages: [],
      imagesStillLoading: 0,
    });
  });

  it("should fail and list missing and unreadable images", async () => {
    const data = await checkImages(`
      <img src="/ok.png" />
      <img src="/asdf.jpg" />
      <img src="/corrupt.png" />
    `);

    expect(data).toEqual({
      passed: false,
      reason: "BROKEN_IMAGES_FOUND",
      checkedImages: 3,
      brokenImages: [`${SITE}/asdf.jpg`, `${SITE}/corrupt.png`],
      imagesStillLoading: 0,
    });
  });

  it("should also find a broken image that is hidden", async () => {
    const data = await checkImages(`
      <div style="display: none"><img src="/hidden-missing.png" /></div>
    `);

    expect(data.passed).toBe(false);
    expect(data.brokenImages).toEqual([`${SITE}/hidden-missing.png`]);
  });

  it("should not treat a lazy image below the screen as broken", async () => {
    const data = await checkImages(`
      <img src="/ok.png" />
      <div style="height: 5000px"></div>
      <img src="/lazy.png" loading="lazy" />
    `);

    expect(data).toEqual({
      passed: true,
      reason: "ALL_IMAGES_LOADED",
      checkedImages: 1,
      brokenImages: [],
      imagesStillLoading: 1,
    });
  });

  it("should skip images that have no address to load", async () => {
    const data = await checkImages(`
      <img src="" />
      <img />
      <img src="/ok.png" />
    `);

    expect(data.passed).toBe(true);
    expect(data.checkedImages).toBe(1);
  });

  it("should pass and say so when the page has no images", async () => {
    const data = await checkImages("<p>No pictures here</p>");

    expect(data).toEqual({
      passed: true,
      reason: "NO_IMAGES_TO_CHECK",
      checkedImages: 0,
      brokenImages: [],
      imagesStillLoading: 0,
    });
  });
});
