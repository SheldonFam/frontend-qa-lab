import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Browser, BrowserContext, Page } from "playwright";
import { createPage, launchBrowser } from "../../../browser/browser-manager.js";
import { inspectPageTool } from "./inspect-page.tool.js";

describe("inspectPageTool", () => {
  let browser: Browser;
  let context: BrowserContext;
  let page: Page;

  beforeAll(async () => {
    browser = await launchBrowser();
    context = await browser.newContext();
    page = await createPage(context);
  });

  afterAll(async () => {
    await browser.close();
  });

  it("should inspect the current webpage", async () => {
    await page.setContent(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Login Page</title>
        </head>
        <body>
          <h1>Welcome Back</h1>
          <h2>Sign in to your account</h2>

          <button type="submit">Login</button>

          <a href="/forgot-password" target="_blank">
            Forgot Password?
          </a>

          <input
            type="email"
            name="email"
            placeholder="Enter your email"
          />

          <textarea
            name="message"
            placeholder="Enter your message"
          ></textarea>

          <select name="country">
            <option value="my">Malaysia</option>
            <option value="sg">Singapore</option>
          </select>
        </body>
      </html>
    `);

    const result = await inspectPageTool.execute({}, { page });

    expect(result.success).toBe(true);

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.title).toBe("Login Page");

    expect(result.data.headings).toEqual([
      { level: 1, name: "Welcome Back" },
      { level: 2, name: "Sign in to your account" },
    ]);

    expect(result.data.buttons).toEqual([
      {
        name: "Login",
        disabled: false,
      },
    ]);

    expect(result.data.links).toEqual([
      {
        name: "Forgot Password?",
        href: "/forgot-password",
      },
    ]);

    expect(result.data.formElements).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tagName: "input",
          type: "email",
          name: "email",
          placeholder: "Enter your email",
          disabled: false,
        }),
        expect.objectContaining({
          tagName: "textarea",
          name: "message",
          placeholder: "Enter your message",
          disabled: false,
        }),
        expect.objectContaining({
          tagName: "select",
          name: "country",
          disabled: false,
          options: [
            { text: "Malaysia", value: "my" },
            { text: "Singapore", value: "sg" },
          ],
        }),
      ]),
    );
  });

  it("should list only visible links that have a name", async () => {
    await page.setContent(`
      <a href="/visible">Visible link</a>
      <a href="/hidden" style="display: none">Hidden link</a>
      <a href="/empty"></a>
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.links).toEqual([
      {
        name: "Visible link",
        href: "/visible",
      },
    ]);

    expect(result.data.metadata).toEqual({
      totalLinks: 3,
      collectedLinks: 1,
      truncated: false,
    });
  });

  it("should list at most 50 links and say when there are more", async () => {
    const manyLinks = Array.from(
      { length: 60 },
      (_, index) => `<a href="/page-${index}">Page ${index}</a>`,
    ).join(" ");

    await page.setContent(manyLinks);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.links).toHaveLength(50);

    expect(result.data.metadata).toEqual({
      totalLinks: 60,
      collectedLinks: 50,
      truncated: true,
    });
  });

  it("should use a short address for links on the same website", async () => {
    await page.route("https://shop.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `
          <a href="/cart">Cart</a>
          <a href="https://shop.test/help?topic=pay#fees">Help</a>
          <a href="https://other.test/partners">Partners</a>
        `,
      }),
    );

    await page.goto("https://shop.test/");

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.links).toEqual([
      {
        name: "Cart",
        href: "/cart",
      },
      {
        name: "Help",
        href: "/help?topic=pay#fees",
      },
      {
        name: "Partners",
        href: "https://other.test/partners",
      },
    ]);
  });

  it("should give buttons the same names that click_element uses", async () => {
    await page.setContent(`
      <button>Save</button>
      <button aria-label="Copy code to clipboard">
        <svg width="10" height="10"></svg>
      </button>
      <button>
        <img alt="Search" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      </button>
      <span id="cart-label">Open cart</span>
      <button aria-labelledby="cart-label">
        <svg width="10" height="10"></svg>
      </button>
      <button title="Settings"><svg width="10" height="10"></svg></button>
      <input type="submit" value="Send" />
      <div role="button">Menu</div>
      <button disabled>Continue</button>
      <button><svg width="10" height="10"></svg></button>
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.buttons).toEqual([
      { name: "Save", disabled: false },
      { name: "Copy code to clipboard", disabled: false },
      { name: "Search", disabled: false },
      { name: "Open cart", disabled: false },
      { name: "Settings", disabled: false },
      { name: "Send", disabled: false },
      { name: "Menu", disabled: false },
      { name: "Continue", disabled: true },
      { name: "", disabled: false },
    ]);

    for (const button of result.data.buttons) {
      if (button.name.length === 0) {
        continue;
      }

      const matchingButtons = page.getByRole("button", {
        name: button.name,
        exact: true,
      });

      expect(await matchingButtons.count()).toBe(1);
    }
  });

  it("should give headings the same names that assert_visible uses", async () => {
    await page.setContent(`
      <h1>Broken Images</h1>
      <h2 aria-label="Shop by category">Categories</h2>
      <div role="heading" aria-level="3">Latest news</div>
      <h4 style="display: none">Hidden heading</h4>
      <h5></h5>
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.headings).toEqual([
      { level: 1, name: "Broken Images" },
      { level: 2, name: "Shop by category" },
      { level: 3, name: "Latest news" },
    ]);

    for (const heading of result.data.headings) {
      const matchingHeadings = page.getByRole("heading", {
        name: heading.name,
        exact: true,
      });

      expect(await matchingHeadings.count()).toBe(1);
    }
  });

  it("should find buttons and links inside menus and lists", async () => {
    await page.setContent(`
      <nav aria-label="Main menu">
        <ul>
          <li><a href="/docs">Docs</a></li>
          <li><button>Open search</button></li>
        </ul>
      </nav>
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.buttons).toEqual([
      { name: "Open search", disabled: false },
    ]);
    expect(result.data.links).toEqual([{ name: "Docs", href: "/docs" }]);
  });

  it("should list images by their names, including images with no alt text", async () => {
    await page.setContent(`
      <img alt="Team photo" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      <img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      <img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      <img
        alt="Hidden banner"
        style="display: none"
        src="data:image/gif;base64,R0lGODlhAQABAAAAACw="
      />
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.images).toEqual([{ name: "Team photo" }, { name: "" }]);
  });

  it("should not list buttons that are hidden", async () => {
    await page.setContent(`
      <button>Visible</button>
      <button style="display: none">Display none</button>
      <button style="visibility: hidden">Visibility hidden</button>
      <button hidden>Hidden attribute</button>
      <details>
        <summary>More</summary>
        <button>Inside closed section</button>
      </details>
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.buttons).toEqual([{ name: "Visible", disabled: false }]);
  });

  it("should list icon links that have a hidden label", async () => {
    await page.setContent(`
      <a href="https://github.com/example" aria-label="GitHub repository">
        <svg width="10" height="10"></svg>
      </a>
      <a href="/no-name"><svg width="10" height="10"></svg></a>
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.links).toEqual([
      {
        name: "GitHub repository",
        href: "https://github.com/example",
      },
    ]);
  });

  it("should find buttons and links inside a shadow root", async () => {
    await page.setContent(`
      <div id="dialog-host"></div>
      <script>
        const shadowRoot = document
          .getElementById("dialog-host")
          .attachShadow({ mode: "open" });

        shadowRoot.innerHTML =
          '<button aria-label="Close dialog">x</button><a href="/terms">Terms</a>';
      </script>
    `);

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.buttons).toEqual([
      { name: "Close dialog", disabled: false },
    ]);
    expect(result.data.links).toEqual([{ name: "Terms", href: "/terms" }]);
  });

  it("should return empty lists when the page has no buttons or links", async () => {
    await page.setContent("<p>Nothing to click here</p>");

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.buttons).toEqual([]);
    expect(result.data.links).toEqual([]);
  });

  it("should work out link addresses from the page's base address", async () => {
    await page.route("https://docs.test/**", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: `
          <base href="https://docs.test/guide/" />
          <a href="intro">Intro</a>
        `,
      }),
    );

    await page.goto("https://docs.test/start");

    const result = await inspectPageTool.execute({}, { page });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.links).toEqual([
      {
        name: "Intro",
        href: "/guide/intro",
      },
    ]);
  });

  it("should not wait for a body on a page that is not HTML", async () => {
    const svgPage = await createPage(context);

    await svgPage.goto(
      "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'><text>Logo</text></svg>",
    );

    const result = await inspectPageTool.execute({}, { page: svgPage });

    if (!result.success) {
      throw new Error(result.error.message);
    }

    expect(result.data.headings).toEqual([]);
    expect(result.data.buttons).toEqual([]);
    expect(result.data.links).toEqual([]);

    await svgPage.close();
  });
});
