import { createServer, type Server } from "node:http";
import {
  afterAll,
  beforeAll,
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
} from "vitest";
import type { Browser, BrowserContext, Page } from "playwright";

import { launchBrowser } from "../../../browser/browser-manager.js";
import {
  attachBrowserDiagnostics,
  createBrowserDiagnostics,
} from "./browser-diagnostics.js";

function createTestServer(): Server {
  return createServer((request, response) => {
    if (request.url === "/") {
      response.setHeader("content-type", "text/html");
      response.end("<p>Working page</p>");
      return;
    }

    if (request.url === "/page-with-missing-image") {
      response.setHeader("content-type", "text/html");
      response.end('<img src="/missing.png" alt="">');
      return;
    }

    if (request.url === "/ok.png") {
      response.end("image");
      return;
    }

    if (request.url === "/api/broken") {
      response.statusCode = 500;
      response.end("Server error");
      return;
    }

    if (request.url === "/api/no-status-text") {
      response.writeHead(404, "");
      response.end("Not found");
      return;
    }

    response.statusCode = 404;
    response.end("Not found");
  });
}

describe("browser diagnostics", () => {
  let server: Server;
  let baseUrl: string;
  let browser: Browser;
  let context: BrowserContext;
  let page: Page;

  beforeAll(async () => {
    server = createTestServer();

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Unable to get the test server address");
    }

    baseUrl = `http://127.0.0.1:${address.port}`;
    browser = await launchBrowser();
  });

  beforeEach(async () => {
    context = await browser.newContext();
    page = await context.newPage();
  });

  afterEach(async () => {
    await context.close();
  });

  afterAll(async () => {
    await browser.close();
    server.close();
  });

  it("should create empty diagnostics", () => {
    const diagnostics = createBrowserDiagnostics();

    expect(diagnostics).toEqual({
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
    });
  });

  it("should collect console errors", async () => {
    const diagnostics = createBrowserDiagnostics();

    attachBrowserDiagnostics(page, diagnostics);

    await page.evaluate(() => {
      console.error("Something went wrong");
    });

    expect(diagnostics.consoleErrors).toContain("Something went wrong");
  });

  it("should collect JavaScript runtime errors", async () => {
    const diagnostics = createBrowserDiagnostics();

    attachBrowserDiagnostics(page, diagnostics);

    const pageErrorPromise = page.waitForEvent("pageerror");

    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error("Runtime error");
      }, 0);
    });

    await pageErrorPromise;

    expect(diagnostics.pageErrors).toContain("Runtime error");
  });

  it("should collect requests that got no response", async () => {
    const diagnostics = createBrowserDiagnostics();

    attachBrowserDiagnostics(page, diagnostics);

    await page.route(`${baseUrl}/failed-resource`, (route) => route.abort());

    await page.goto(`${baseUrl}/`);

    const failedRequestPromise = page.waitForEvent("requestfailed");

    await page.evaluate(async () => {
      await fetch("/failed-resource").catch(() => undefined);
    });

    await failedRequestPromise;

    expect(diagnostics.failedRequests).toEqual([
      `GET ${baseUrl}/failed-resource - net::ERR_FAILED`,
    ]);
  });

  it("should collect responses with an error status", async () => {
    const diagnostics = createBrowserDiagnostics();

    attachBrowserDiagnostics(page, diagnostics);

    await page.goto(`${baseUrl}/page-with-missing-image`);

    const brokenApiResponse = page.waitForResponse(`${baseUrl}/api/broken`);
    const workingImageResponse = page.waitForResponse(`${baseUrl}/ok.png`);

    await page.evaluate(async () => {
      await fetch("/api/broken");
      await fetch("/ok.png");
    });

    await brokenApiResponse;
    await workingImageResponse;

    expect(diagnostics.failedRequests).toEqual([
      `GET ${baseUrl}/missing.png - 404 Not Found`,
      `GET ${baseUrl}/api/broken - 500 Internal Server Error`,
    ]);
  });

  it("should not add a trailing space when a response has no status text", async () => {
    const diagnostics = createBrowserDiagnostics();

    attachBrowserDiagnostics(page, diagnostics);

    await page.goto(`${baseUrl}/`);

    const noStatusTextResponse = page.waitForResponse(
      `${baseUrl}/api/no-status-text`,
    );

    await page.evaluate(async () => {
      await fetch("/api/no-status-text");
    });

    await noStatusTextResponse;

    expect(diagnostics.failedRequests).toEqual([
      `GET ${baseUrl}/api/no-status-text - 404`,
    ]);
  });

  it("should collect nothing for a page that loads without errors", async () => {
    const diagnostics = createBrowserDiagnostics();

    attachBrowserDiagnostics(page, diagnostics);

    await page.goto(`${baseUrl}/`);
    await page.waitForLoadState("networkidle");

    expect(diagnostics.failedRequests).toEqual([]);
  });
});
