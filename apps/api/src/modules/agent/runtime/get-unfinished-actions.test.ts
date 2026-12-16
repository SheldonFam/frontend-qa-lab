import { describe, expect, it } from "vitest";

import type { AgentStep } from "../../runs/types/scenario.types.js";

import { getUnfinishedActions } from "./get-unfinished-actions.js";

function createWorkedStep(tool: string, toolArguments: unknown): AgentStep {
  return {
    tool,
    arguments: toolArguments,
    success: true,
    passed: null,
    error: null,
  };
}

function createFailedStep(
  tool: string,
  toolArguments: unknown,
  error: string,
): AgentStep {
  return {
    tool,
    arguments: toolArguments,
    success: false,
    passed: null,
    error,
  };
}

describe("getUnfinishedActions", () => {
  it("should return nothing when every click and fill worked", () => {
    const result = getUnfinishedActions([
      createWorkedStep("inspect_page", {}),
      createWorkedStep("fill_input", {
        role: "textbox",
        name: "Text input",
        value: "Hello",
      }),
      createWorkedStep("click_element", { role: "button", name: "Submit" }),
    ]);

    expect(result).toEqual([]);
  });

  it("should return a fill that never worked, even when the checks after it passed", () => {
    const result = getUnfinishedActions([
      createWorkedStep("click_element", { role: "button", name: "Submit" }),
      createFailedStep(
        "fill_input",
        { role: "textbox", name: "Text input", value: "Hello" },
        'No textbox named "Text input" was found',
      ),
      {
        tool: "assert_visible",
        arguments: { role: "heading", name: "Form submitted" },
        success: true,
        passed: true,
        error: null,
      },
    ]);

    expect(result).toEqual([
      'fill_input: No textbox named "Text input" was found',
    ]);
  });

  it("should not return a click that worked when it was tried again on the same element", () => {
    const result = getUnfinishedActions([
      createFailedStep(
        "click_element",
        { role: "button", name: "Close" },
        '2 visible button elements named "Close" were found. Set "occurrence" from 1 to 2 to choose one',
      ),
      createWorkedStep("click_element", {
        role: "button",
        name: "Close",
        occurrence: 2,
      }),
    ]);

    expect(result).toEqual([]);
  });

  it("should return a click when only a different element worked after it", () => {
    const result = getUnfinishedActions([
      createFailedStep(
        "click_element",
        { role: "button", name: "Login" },
        'No button named "Login" was found',
      ),
      createWorkedStep("click_element", { role: "link", name: "Home" }),
    ]);

    expect(result).toEqual([
      'click_element: No button named "Login" was found',
    ]);
  });

  it("should return a click when the same element only worked before it", () => {
    const result = getUnfinishedActions([
      createWorkedStep("click_element", { role: "button", name: "Next" }),
      createFailedStep(
        "click_element",
        { role: "button", name: "Next" },
        'No button named "Next" was found',
      ),
    ]);

    expect(result).toEqual(['click_element: No button named "Next" was found']);
  });

  it("should return a fill when only a click on an element with the same name worked after it", () => {
    const result = getUnfinishedActions([
      createFailedStep(
        "fill_input",
        { role: "textbox", name: "Search", value: "Boston" },
        'No textbox named "Search" was found',
      ),
      createWorkedStep("click_element", { role: "button", name: "Search" }),
    ]);

    expect(result).toEqual(['fill_input: No textbox named "Search" was found']);
  });

  it("should not count failed checks, because the checks decide the result on their own", () => {
    const result = getUnfinishedActions([
      createFailedStep(
        "assert_visible",
        { role: "heading", name: "Welcome" },
        "Invalid tool arguments",
      ),
    ]);

    expect(result).toEqual([]);
  });

  it("should return every failed try on the same element when none of them worked", () => {
    const result = getUnfinishedActions([
      createFailedStep(
        "click_element",
        { role: "button", name: "Close" },
        '2 visible button elements named "Close" were found',
      ),
      createFailedStep(
        "click_element",
        { role: "button", name: "Close", occurrence: 2 },
        'The button named "Close" is hidden',
      ),
    ]);

    expect(result).toEqual([
      'click_element: 2 visible button elements named "Close" were found',
      'click_element: The button named "Close" is hidden',
    ]);
  });

  it("should return a tick or a dropdown choice that never worked", () => {
    const result = getUnfinishedActions([
      createFailedStep(
        "set_checked",
        { role: "checkbox", name: "Newsletter", checked: true },
        'No checkbox named "Newsletter" was found',
      ),
      createFailedStep(
        "select_option",
        { name: "Plan", option: "Gold" },
        'Dropdown "Plan" has no option "Gold". Its options are: Basic, Pro',
      ),
    ]);

    expect(result).toEqual([
      'set_checked: No checkbox named "Newsletter" was found',
      'select_option: Dropdown "Plan" has no option "Gold". Its options are: Basic, Pro',
    ]);
  });

  it("should not return a dropdown choice that worked when it was tried again", () => {
    const result = getUnfinishedActions([
      createFailedStep(
        "select_option",
        { name: "Plan", option: "pro" },
        'Dropdown "Plan" has no option "pro". Its options are: Basic, Pro',
      ),
      createWorkedStep("select_option", { name: "Plan", option: "Pro" }),
    ]);

    expect(result).toEqual([]);
  });

  it("should return the same failure only once", () => {
    const failedClick = createFailedStep(
      "click_element",
      { role: "button", name: "Tutup" },
      'Multiple button elements named "Tutup" were found',
    );

    const result = getUnfinishedActions([failedClick, failedClick]);

    expect(result).toEqual([
      'click_element: Multiple button elements named "Tutup" were found',
    ]);
  });
});
