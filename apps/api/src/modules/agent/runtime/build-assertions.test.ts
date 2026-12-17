import { describe, expect, it } from "vitest";

import type { ToolCallResult } from "../types/tool.types.js";

import { buildAssertions } from "./build-assertions.js";

function createSuccess(toolName: string, data: unknown): ToolCallResult {
  return {
    toolName,
    result: { success: true, data, error: null },
  };
}

describe("buildAssertions", () => {
  it("should turn assertion tool results into passed and failed checks", () => {
    const result = buildAssertions([
      createSuccess("assert_visible", { name: "Login", passed: true }),
      createSuccess("assert_text", { text: "Welcome", passed: false }),
    ]);

    expect(result).toEqual({
      assertions: [
        {
          name: "assert_visible",
          passed: true,
          message: JSON.stringify({ name: "Login", passed: true }),
        },
        {
          name: "assert_text",
          passed: false,
          message: JSON.stringify({ text: "Welcome", passed: false }),
        },
      ],
      error: null,
    });
  });

  it("should count the image check as a check", () => {
    const result = buildAssertions([
      createSuccess("assert_images_loaded", {
        passed: false,
        brokenImages: ["https://example.com/missing.png"],
      }),
    ]);

    expect(result.assertions).toEqual([
      {
        name: "assert_images_loaded",
        passed: false,
        message: JSON.stringify({
          passed: false,
          brokenImages: ["https://example.com/missing.png"],
        }),
      },
    ]);
  });

  it("should ignore tools that are not assertions", () => {
    const result = buildAssertions([
      createSuccess("inspect_page", { title: "Home" }),
      createSuccess("click_element", { clicked: true }),
    ]);

    expect(result).toEqual({ assertions: [], error: null });
  });

  it("should list the errors of assertion tools that could not run", () => {
    const result = buildAssertions([
      {
        toolName: "assert_visible",
        result: {
          success: false,
          data: null,
          error: { code: "ELEMENT_NOT_FOUND", message: "No button found" },
        },
      },
      createSuccess("assert_url", { actualPath: "/" }),
    ]);

    expect(result).toEqual({
      assertions: [],
      error:
        "assert_visible: No button found; assert_url: Invalid assertion result",
    });
  });
});

describe("buildAssertions when the robot checks a short name before the listed name", () => {
  type Reason = "VISIBLE" | "ELEMENT_NOT_FOUND" | "ELEMENT_NOT_VISIBLE";

  function visibleCheck(
    role: string,
    name: string,
    reason: Reason,
  ): ToolCallResult {
    return createSuccess("assert_visible", {
      role,
      name,
      passed: reason === "VISIBLE",
      reason,
    });
  }

  function checkedNames(toolCallResults: ToolCallResult[]): string[] {
    return buildAssertions(toolCallResults).assertions.map((assertion) => {
      const data = JSON.parse(assertion.message);

      if (assertion.passed) {
        return `${data.role} "${data.name}" passed`;
      }

      return `${data.role} "${data.name}" failed`;
    });
  }

  it("should not count the short name in the real Chinese Wikipedia run, so the scenario can pass", () => {
    const names = checkedNames([
      createSuccess("inspect_page", { title: "吉隆坡" }),
      visibleCheck("heading", "吉隆坡", "ELEMENT_NOT_FOUND"),
      visibleCheck("heading", "吉隆坡 编辑", "VISIBLE"),
      createSuccess("click_element", { clicked: true }),
      visibleCheck("heading", "历史", "VISIBLE"),
      visibleCheck("heading", "吉隆坡 编辑", "VISIBLE"),
      createSuccess("take_screenshot", { saved: true }),
    ]);

    expect(names).toEqual([
      'heading "吉隆坡 编辑" passed',
      'heading "历史" passed',
      'heading "吉隆坡 编辑" passed',
    ]);
  });

  it("should still count the made-up name in the real phone run, because nothing links it to the later check", () => {
    const names = checkedNames([
      visibleCheck("heading", "Test Sites", "VISIBLE"),
      createSuccess("click_element", { clicked: true }),
      visibleCheck("heading", "product list", "ELEMENT_NOT_FOUND"),
      visibleCheck("heading", "$488.64", "VISIBLE"),
    ]);

    expect(names).toEqual([
      'heading "Test Sites" passed',
      'heading "product list" failed',
      'heading "$488.64" passed',
    ]);
  });

  it.each([
    { shortName: "Cart", laterName: "Cart (3 items)" },
    { shortName: "Cart", laterName: "Cart: 3" },
    { shortName: "cart", laterName: "My  CART" },
    { shortName: "Sign in", laterName: "Sign in with email" },
  ])(
    'should not count "$shortName" when "$laterName" is checked later',
    ({ shortName, laterName }) => {
      const names = checkedNames([
        visibleCheck("link", shortName, "ELEMENT_NOT_FOUND"),
        visibleCheck("link", laterName, "VISIBLE"),
      ]);

      expect(names).toEqual([`link "${laterName}" passed`]);
    },
  );

  it.each([
    { shortName: "吉隆坡", laterName: "吉隆坡塔" },
    { shortName: "Log", laterName: "Blog" },
    { shortName: "Cart", laterName: "Carts" },
    { shortName: "Welcome", laterName: "Welcome" },
  ])(
    'should still count "$shortName" when "$laterName" is checked later, because it is another word or the same name',
    ({ shortName, laterName }) => {
      const names = checkedNames([
        visibleCheck("heading", shortName, "ELEMENT_NOT_FOUND"),
        visibleCheck("heading", laterName, "VISIBLE"),
      ]);

      expect(names).toEqual([
        `heading "${shortName}" failed`,
        `heading "${laterName}" passed`,
      ]);
    },
  );

  it("should still count a hidden element, because it was found and is really not visible", () => {
    const names = checkedNames([
      visibleCheck("link", "Cart", "ELEMENT_NOT_VISIBLE"),
      visibleCheck("link", "Cart (3 items)", "VISIBLE"),
    ]);

    expect(names).toEqual([
      'link "Cart" failed',
      'link "Cart (3 items)" passed',
    ]);
  });

  it("should still count the short name when the later check is for another kind of element", () => {
    const names = checkedNames([
      visibleCheck("heading", "Cart", "ELEMENT_NOT_FOUND"),
      visibleCheck("link", "Cart (3 items)", "VISIBLE"),
    ]);

    expect(names).toEqual([
      'heading "Cart" failed',
      'link "Cart (3 items)" passed',
    ]);
  });

  it("should still count the short name when it is checked after the full name", () => {
    const names = checkedNames([
      visibleCheck("link", "Cart (3 items)", "VISIBLE"),
      visibleCheck("link", "Cart", "ELEMENT_NOT_FOUND"),
    ]);

    expect(names).toEqual([
      'link "Cart (3 items)" passed',
      'link "Cart" failed',
    ]);
  });

  it("should count the later full-name check on its own, so the scenario still fails when it fails too", () => {
    const names = checkedNames([
      visibleCheck("link", "Cart", "ELEMENT_NOT_FOUND"),
      visibleCheck("link", "Cart (3 items)", "ELEMENT_NOT_VISIBLE"),
    ]);

    expect(names).toEqual(['link "Cart (3 items)" failed']);
  });

  it("should not change other kinds of checks", () => {
    const result = buildAssertions([
      createSuccess("assert_text", { text: "Cart", passed: false }),
      createSuccess("assert_text", { text: "Cart (3 items)", passed: true }),
    ]);

    expect(result.assertions.map((assertion) => assertion.passed)).toEqual([
      false,
      true,
    ]);
  });
});
