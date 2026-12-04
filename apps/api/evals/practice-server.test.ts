import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser } from "playwright";

import { launchBrowser } from "../src/browser/browser-manager.js";

import { agentCases } from "./agent-cases.js";
import { startPracticeServer, type PracticeServer } from "./practice-server.js";

describe("practice server", () => {
  let browser: Browser;
  let practiceServer: PracticeServer;

  beforeAll(async () => {
    practiceServer = await startPracticeServer(agentCases);
    browser = await launchBrowser();
  });

  afterAll(async () => {
    await browser.close();
    await practiceServer.close();
  });

  it("should serve every practice page", async () => {
    const page = await browser.newPage();

    for (const agentCase of agentCases) {
      const response = await page.goto(
        `${practiceServer.url}${agentCase.route}`,
      );

      expect(response?.status()).toBe(200);
    }

    await page.close();
  });

  it("should answer 404 for a page that does not exist", async () => {
    const response = await fetch(`${practiceServer.url}/unknown`);

    expect(response.status).toBe(404);
  });

  it("should show the content each case expects", async () => {
    const page = await browser.newPage();
    const signInButton = page.getByRole("button", { name: "Sign in" });

    await page.goto(`${practiceServer.url}/good-page`);
    expect(await signInButton.count()).toBe(1);

    await page.goto(`${practiceServer.url}/missing-button`);
    expect(await signInButton.count()).toBe(0);

    await page.goto(`${practiceServer.url}/typo-in-heading`);
    expect(await page.getByRole("heading").textContent()).toBe("Welcom back");

    await page.close();
  });

  it("should hide the popup page content until Close is clicked", async () => {
    const page = await browser.newPage();
    const pricingLink = page.getByRole("link", { name: "Pricing" });

    await page.goto(`${practiceServer.url}/popup`);
    expect(await pricingLink.isVisible()).toBe(false);

    await page.getByRole("button", { name: "Close" }).click();
    expect(await pricingLink.isVisible()).toBe(true);

    await page.close();
  });
});
