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
import { selectOptionTool } from "./select-option.tool.js";

const SIZE_DROPDOWN = `
  <label>Size
    <select id="size">
      <option value="s">Small</option>
      <option value="m">Medium</option>
    </select>
  </label>
`;

describe("selectOptionTool", () => {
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

  it("should choose an option by its text", async () => {
    await page.setContent(SIZE_DROPDOWN);

    const result = await selectOptionTool.execute(
      { name: "Size", option: "Medium" },
      { page },
    );

    expect(result).toEqual({
      success: true,
      data: { name: "Size", option: "Medium", selected: true },
      error: null,
    });
    expect(await page.locator("#size").inputValue()).toBe("m");
  });

  it("should choose an option by its value", async () => {
    await page.setContent(SIZE_DROPDOWN);

    const result = await selectOptionTool.execute(
      { name: "Size", option: "m" },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#size").inputValue()).toBe("m");
  });

  it("should ignore capital letters in the dropdown name", async () => {
    await page.setContent(SIZE_DROPDOWN);

    const result = await selectOptionTool.execute(
      { name: "size", option: "Medium" },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("#size").inputValue()).toBe("m");
  });

  it("should return OPTION_NOT_FOUND with the options at once, instead of waiting for the option", async () => {
    await page.setContent(SIZE_DROPDOWN);

    const startedAt = Date.now();
    const result = await selectOptionTool.execute(
      { name: "Size", option: "Large" },
      { page },
    );

    expect(Date.now() - startedAt).toBeLessThan(2000);
    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("OPTION_NOT_FOUND");
      expect(result.error.message).toBe(
        'Dropdown "Size" has no option "Large". Its options are: Small, Medium',
      );
    }

    expect(await page.locator("#size").inputValue()).toBe("s");
  });

  it("should return NOT_A_SELECT for a custom dropdown", async () => {
    await page.setContent(`
      <div role="combobox" aria-label="Country" aria-expanded="false" tabindex="0">Choose</div>
    `);

    const result = await selectOptionTool.execute(
      { name: "Country", option: "Malaysia" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("NOT_A_SELECT");
    }
  });

  it("should choose an option by the names inspect_page gives", async () => {
    await page.setContent(`
      <label class="form-label w-100">Dropdown (select)
        <select class="form-select" name="my-select">
          <option selected>Open this select menu</option>
          <option value="1">One</option>
          <option value="2">Two</option>
        </select>
      </label>
    `);

    const inspection = await inspectPageTool.execute({}, { page });

    if (!inspection.success) {
      throw new Error("inspect_page failed");
    }

    const formElement = inspection.data.formElements[0];

    if (
      formElement === undefined ||
      formElement.name === null ||
      formElement.options === undefined
    ) {
      throw new Error("inspect_page did not list the dropdown");
    }

    const twoOption = formElement.options.find(
      (option) => option.text === "Two",
    );

    if (twoOption === undefined) {
      throw new Error('inspect_page did not list the option "Two"');
    }

    expect(formElement.role).toBe("combobox");

    const result = await selectOptionTool.execute(
      { name: formElement.name, option: twoOption.text },
      { page },
    );

    expect(result.success).toBe(true);
    expect(await page.locator("select").inputValue()).toBe("2");
  });

  it("should return ELEMENT_NOT_FOUND when the dropdown does not exist", async () => {
    await page.setContent(SIZE_DROPDOWN);

    const result = await selectOptionTool.execute(
      { name: "Colour", option: "Red" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_FOUND");
      expect(result.error.message).toBe('No dropdown named "Colour" was found');
    }
  });

  it("should return ELEMENT_NOT_VISIBLE when the dropdown is hidden", async () => {
    await page.setContent(`<div style="display: none">${SIZE_DROPDOWN}</div>`);

    const result = await selectOptionTool.execute(
      { name: "Size", option: "Medium" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_NOT_VISIBLE");
    }
  });

  it("should return AMBIGUOUS_ELEMENT when two dropdowns share the name", async () => {
    await page.setContent(`${SIZE_DROPDOWN}${SIZE_DROPDOWN}`);

    const result = await selectOptionTool.execute(
      { name: "Size", option: "Medium" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("AMBIGUOUS_ELEMENT");
    }
  });

  it("should return ELEMENT_DISABLED and keep the first option of a disabled dropdown", async () => {
    await page.setContent(`
      <label>Size
        <select id="size" disabled>
          <option value="s">Small</option>
          <option value="m">Medium</option>
        </select>
      </label>
    `);

    const result = await selectOptionTool.execute(
      { name: "Size", option: "Medium" },
      { page },
    );

    expect(result.success).toBe(false);

    if (!result.success) {
      expect(result.error.code).toBe("ELEMENT_DISABLED");
    }

    expect(await page.locator("#size").inputValue()).toBe("s");
  });
});
