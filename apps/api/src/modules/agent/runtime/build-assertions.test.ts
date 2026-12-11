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
