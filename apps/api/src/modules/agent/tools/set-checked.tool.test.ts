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
import { inspectPageTool } from "./inspect-page.tool.js";
import { setCheckedTool } from "./set-checked.tool.js";

describe("setCheckedTool", () => {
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

  it("should tick a checkbox", async () => {
    await page.setContent(`
      <label><input id="newsletter" type="checkbox" /> Newsletter</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Newsletter", checked: true },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: { role: "checkbox", name: "Newsletter", checked: true },
      error: null,
    });
    expect(await page.locator("#newsletter").isChecked()).toBe(true);
  });

  it("should keep a ticked checkbox ticked when asked to tick it again", async () => {
    await page.setContent(`
      <label><input id="newsletter" type="checkbox" checked /> Newsletter</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Newsletter", checked: true },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#newsletter").isChecked()).toBe(true);
  });

  it("should untick a checkbox", async () => {
    await page.setContent(`
      <label><input id="newsletter" type="checkbox" checked /> Newsletter</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Newsletter", checked: false },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#newsletter").isChecked()).toBe(false);
  });

  it("should choose a radio button and turn off the other one in its group", async () => {
    await page.setContent(`
      <label><input id="basic" type="radio" name="plan" checked /> Basic</label>
      <label><input id="pro" type="radio" name="plan" /> Pro</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "radio", name: "Pro", checked: true },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#pro").isChecked()).toBe(true);
    expect(await page.locator("#basic").isChecked()).toBe(false);
  });

  it("should return RADIO_CANNOT_BE_UNCHECKED and leave the radio button chosen", async () => {
    await page.setContent(`
      <label><input id="pro" type="radio" name="plan" checked /> Pro</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "radio", name: "Pro", checked: false },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("RADIO_CANNOT_BE_UNCHECKED");
    }

    expect(await page.locator("#pro").isChecked()).toBe(true);
  });

  it("should tick a custom checkbox made with role=checkbox", async () => {
    await page.setContent(`
      <div
        id="terms"
        role="checkbox"
        aria-checked="false"
        tabindex="0"
        onclick="this.setAttribute('aria-checked', String(this.getAttribute('aria-checked') !== 'true'))"
      >Accept terms</div>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Accept terms", checked: true },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#terms").getAttribute("aria-checked")).toBe(
      "true",
    );
  });

  it("should tick a checkbox by the role and name inspect_page gives", async () => {
    await page.setContent(`
      <label class="form-check-label">
        <input class="form-check-input" type="checkbox" name="my-check" id="my-check" />
        Default checkbox
      </label>
    `);

    const inspection = await inspectPageTool.execute({}, { page });

    if (!inspection.success) {
      throw new Error("inspect_page failed");
    }

    const formElement = inspection.data.formElements[0];

    if (formElement === undefined || formElement.name === null) {
      throw new Error("inspect_page did not list the checkbox");
    }

    expect(formElement.role).toBe("checkbox");

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: formElement.name, checked: true },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#my-check").isChecked()).toBe(true);
  });

  it("should return ELEMENT_NOT_FOUND when the checkbox does not exist", async () => {
    await page.setContent(`
      <label><input type="checkbox" /> Newsletter</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Remember me", checked: true },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_FOUND");
      expect(result.error.message).toBe(
        'No checkbox named "Remember me" was found',
      );
    }
  });

  it("should return ELEMENT_NOT_VISIBLE when the checkbox is hidden", async () => {
    await page.setContent(`
      <label style="display: none"><input type="checkbox" /> Newsletter</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Newsletter", checked: true },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_VISIBLE");
    }
  });

  it("should return AMBIGUOUS_ELEMENT when two checkboxes share the name", async () => {
    await page.setContent(`
      <label><input type="checkbox" /> Newsletter</label>
      <label><input type="checkbox" /> Newsletter</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Newsletter", checked: true },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("AMBIGUOUS_ELEMENT");
    }
  });

  it("should return ELEMENT_DISABLED and leave a disabled checkbox unticked", async () => {
    await page.setContent(`
      <label><input id="newsletter" type="checkbox" disabled /> Newsletter</label>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Newsletter", checked: true },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_DISABLED");
    }

    expect(await page.locator("#newsletter").isChecked()).toBe(false);
  });

  it("should return SET_CHECKED_FAILED when another element covers the checkbox", async () => {
    await page.setContent(`
      <label><input id="newsletter" type="checkbox" /> Newsletter</label>
      <div style="position: fixed; inset: 0; background: rgba(0, 0, 0, 0.5)"></div>
    `);

    const result = await setCheckedTool.execute(
      { role: "checkbox", name: "Newsletter", checked: true },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("SET_CHECKED_FAILED");
    }

    expect(await page.locator("#newsletter").isChecked()).toBe(false);
  }, 20_000);
});
