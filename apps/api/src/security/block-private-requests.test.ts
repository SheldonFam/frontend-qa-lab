import { createServer, type Server } from "node:http";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Browser } from "playwright";

import { launchBrowser } from "../browser/browser-manager.js";

import { blockPrivateRequests } from "./block-private-requests.js";
import { isPublicUrl } from "./is-public-url.js";

vi.mock("./is-public-url.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./is-public-url.js")>()),
  isPublicUrl: vi.fn(),
}));

describe("blockPrivateRequests", () => {
  let browser: Browser;
  let server: Server;
  let serverUrl: string;
  const receivedPaths: string[] = [];
  const receivedWebSocketPaths: string[] = [];

  beforeAll(async () => {
    server = createServer((request, response) => {
      receivedPaths.push(request.url ?? "");
      response.writeHead(200, { "Content-Type": "image/svg+xml" });
      response.end('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    });

    // Every WebSocket starts with an upgrade request, so this records each WebSocket that reached the server
    server.on("upgrade", (request, socket) => {
      receivedWebSocketPaths.push(request.url ?? "");
      socket.destroy();
    });

    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Unable to get the test server address");
    }

    serverUrl = `http://127.0.0.1:${address.port}`;
    browser = await launchBrowser();
  });

  afterAll(async () => {
    await browser.close();

    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  });

  it("should let public requests through and block private ones", async () => {
    vi.mocked(isPublicUrl).mockImplementation(
      async (urlText) => !urlText.includes("private-image"),
    );

    const context = await browser.newContext();

    await blockPrivateRequests(context);

    const page = await context.newPage();

    await page.setContent(`
      <img src="${serverUrl}/public-image.svg">
      <img src="${serverUrl}/private-image.svg">
    `);

    await context.close();

    expect(receivedPaths).toContain("/public-image.svg");
    expect(receivedPaths).not.toContain("/private-image.svg");
  });

  it("should let public WebSockets through and block private ones", async () => {
    vi.mocked(isPublicUrl).mockImplementation(
      async (urlText) => !urlText.includes("private-socket"),
    );

    const context = await browser.newContext();

    await blockPrivateRequests(context);

    const page = await context.newPage();
    const webSocketServerUrl = serverUrl.replace("http:", "ws:");

    const closeCodes = await page.evaluate((baseUrl) => {
      const openSocket = (path: string) =>
        new Promise<number>((resolve) => {
          const webSocket = new WebSocket(`${baseUrl}${path}`);

          webSocket.onclose = (event) => {
            resolve(event.code);
          };
        });

      return Promise.all([
        openSocket("/public-socket"),
        openSocket("/private-socket"),
      ]);
    }, webSocketServerUrl);

    await context.close();

    expect(receivedWebSocketPaths).toContain("/public-socket");
    expect(receivedWebSocketPaths).not.toContain("/private-socket");
    expect(closeCodes[1]).toBe(1008);
    expect(isPublicUrl).toHaveBeenCalledWith(`${serverUrl}/private-socket`);
  });
});
