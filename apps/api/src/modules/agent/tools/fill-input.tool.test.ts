import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import type { Browser, BrowserContext, Page } from "playwright";
import { createPage, launchBrowser } from "../../../browser/browser-manager.js";
import { fillInputTool } from "./fill-input.tool.js";
import { inspectPageTool } from "./inspect-page.tool.js";

describe("fillInputTool", () => {
  let browser: Browser;
  let context: BrowserContext;
  let page: Page;

  beforeAll(async () => {
    browser = await launchBrowser();
  });

  beforeEach(async () => {
    context = await browser.newContext();
    page = await createPage(context);
  });

  afterEach(async () => {
    await context.close();
  });

  afterAll(async () => {
    await browser.close();
  });

  it("should fill an input successfully", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="email">Email</label>
          <input id="email" type="email" />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Email", value: "test@example.com" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: {
        name: "Email",
        filled: true,
      },
      error: null,
    });

    const actualValue = await page.locator("#email").inputValue();

    expect(actualValue).toBe("test@example.com");
  });

  it("should ignore capital letters in the label", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="email">Email</label>
          <input id="email" type="email" />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(true);

    const actualValue = await page.locator("#email").inputValue();

    expect(actualValue).toBe("test@example.com");
  });

  it("should match the whole label, not part of a longer label", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="email">Email</label>
          <input id="email" type="email" />

          <label for="confirm-email">Confirm email</label>
          <input id="confirm-email" type="email" />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(true);

    const emailValue = await page.locator("#email").inputValue();
    const confirmEmailValue = await page.locator("#confirm-email").inputValue();

    expect(emailValue).toBe("test@example.com");
    expect(confirmEmailValue).toBe("");
  });

  it("should fill a password input successfully", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="password">Password</label>
          <input id="password" type="password" />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Password", value: "Password123!" },
      { page },
    );

    expect(result.success).toBe(true);

    const actualValue = await page.locator("#password").inputValue();

    expect(actualValue).toBe("Password123!");
  });

  it("should fill a textarea successfully", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="message">Message</label>
          <textarea id="message"></textarea>
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Message", value: "Hello World" },
      { page },
    );

    expect(result.success).toBe(true);

    const actualValue = await page.locator("#message").inputValue();

    expect(actualValue).toBe("Hello World");
  });

  it("should return ELEMENT_NOT_FOUND when the input does not exist", async () => {
    await page.setContent("<html><body></body></html>");

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_FOUND");
    }
  });

  it("should return AMBIGUOUS_ELEMENT when multiple inputs match", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="email-1">Email</label>
          <input id="email-1" type="email" />

          <label for="email-2">Email</label>
          <input id="email-2" type="email" />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("AMBIGUOUS_ELEMENT");
    }
  });

  it("should return ELEMENT_NOT_VISIBLE when the input is hidden", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="email">Email</label>
          <input id="email" type="email" style="display: none" />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_VISIBLE");
    }
  });

  it("should return ELEMENT_DISABLED when the input is disabled", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="email">Email</label>
          <input id="email" type="email" disabled />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_DISABLED");
    }
  });

  it("should return ELEMENT_NOT_EDITABLE when the input is readonly", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="email">Email</label>
          <input id="email" type="email" readonly />
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_EDITABLE");
    }
  });

  it("should fill a box that only has a placeholder, using the role and name inspect_page gives", async () => {
    await page.setContent(`
      <html>
        <body>
          <input class="new-todo" placeholder="What needs to be done?">
        </body>
      </html>
    `);

    const inspection = await inspectPageTool.execute({}, { page });

    if (!inspection.success) {
      throw new Error("inspect_page failed");
    }

    const formElement = inspection.data.formElements[0];

    expect(formElement?.role).toBe("textbox");
    expect(formElement?.name).toBe("What needs to be done?");

    const result = await fillInputTool.execute(
      {
        role: "textbox",
        name: formElement?.name ?? "",
        value: "Buy milk",
      },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator(".new-todo").inputValue()).toBe("Buy milk");
  });

  it("should fill a search box", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="search-input">Search Wikipedia</label>
          <input id="search-input" type="search" name="search">
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "searchbox", name: "Search Wikipedia", value: "Playwright" },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#search-input").inputValue()).toBe("Playwright");
  });

  it("should fill a number box", async () => {
    await page.setContent(`
      <html>
        <body>
          <label>Quantity <input id="quantity" type="number"></label>
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "spinbutton", name: "Quantity", value: "3" },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#quantity").inputValue()).toBe("3");
  });

  it("should not find a search box when asked for a textbox", async () => {
    await page.setContent(`
      <html>
        <body>
          <label for="search-input">Search Wikipedia</label>
          <input id="search-input" type="search">
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Search Wikipedia", value: "Playwright" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_FOUND");
    }
  });

  it("should ignore a hidden input with the same name", async () => {
    await page.setContent(`
      <html>
        <body>
          <label>Email <input id="hidden-email" style="display: none"></label>
          <label>Email <input id="visible-email"></label>
        </body>
      </html>
    `);

    const result = await fillInputTool.execute(
      { role: "textbox", name: "Email", value: "test@example.com" },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#visible-email").inputValue()).toBe(
      "test@example.com",
    );
  });
});
