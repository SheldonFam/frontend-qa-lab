import { describe, expect, it, vi } from "vitest";
import type { Browser } from "playwright";

import { createBrowserContext, getBrowserName } from "./browser-manager.js";

describe("createBrowserContext", () => {
  it("should start the browser context with the viewport, the language and no service workers", async () => {
    const newContext = vi.fn().mockResolvedValue({});
    const browser = { newContext } as unknown as Browser;

    await createBrowserContext(browser, { width: 390, height: 844 }, "ms");

    expect(newContext).toHaveBeenCalledWith({
      viewport: {
        width: 390,
        height: 844,
      },
      locale: "ms",
      serviceWorkers: "block",
    });
  });
});

describe("getBrowserName", () => {
  it("should give the browser name and version", () => {
    const browser = {
      browserType: () => ({ name: () => "chromium" }),
      version: () => "145.0.7632.6",
    } as unknown as Browser;

    expect(getBrowserName(browser)).toBe("chromium 145.0.7632.6");
  });
});
