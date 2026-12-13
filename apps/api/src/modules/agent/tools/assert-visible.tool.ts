import { z } from "zod";
import type { Tool } from "../types/tool.types.js";
import { findByRole } from "../utils/find-by-role.js";

const assertVisibleParameters = z.strictObject({
  role: z.enum([
    "button",
    "link",
    "heading",
    "textbox",
    "searchbox",
    "spinbutton",
    "checkbox",
    "radio",
    "combobox",
    "img",
  ]),
  name: z.string().trim().min(1),
});

type AssertVisibleResult = {
  role: string;
  name: string;
  passed: boolean;
  reason: "VISIBLE" | "ELEMENT_NOT_FOUND" | "ELEMENT_NOT_VISIBLE";
};

export const assertVisibleTool: Tool<
  z.infer<typeof assertVisibleParameters>,
  AssertVisibleResult
> = {
  name: "assert_visible",
  description:
    "Check whether a webpage element with the specified role and accessible name is visible. Capital letters in the name do not matter. It passes when at least one matching element is visible.",
  parameters: assertVisibleParameters,

  execute: async ({ role, name }, { page }) => {
    const search = await findByRole(page, role, name);

    if (search.status === "not_found") {
      return {
        success: true,
        data: {
          role,
          name,
          passed: false,
          reason: "ELEMENT_NOT_FOUND",
        },
        error: null,
      };
    }

    if (search.status === "hidden") {
      return {
        success: true,
        data: {
          role,
          name,
          passed: false,
          reason: "ELEMENT_NOT_VISIBLE",
        },
        error: null,
      };
    }

    return {
      success: true,
      data: {
        role,
        name,
        passed: true,
        reason: "VISIBLE",
      },
      error: null,
    };
  },
};
