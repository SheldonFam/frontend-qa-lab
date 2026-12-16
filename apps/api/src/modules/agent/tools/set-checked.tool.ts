import { z } from "zod";
import type { Tool } from "../types/tool.types.js";
import { findByRole } from "../utils/find-by-role.js";

const SET_CHECKED_TIMEOUT_MS = 5000;

const setCheckedParameters = z.strictObject({
  role: z.enum(["checkbox", "radio"]),
  name: z.string().trim().min(1),
  checked: z.boolean(),
});

type SetCheckedResult = {
  role: "checkbox" | "radio";
  name: string;
  checked: boolean;
};

export const setCheckedTool: Tool<
  z.infer<typeof setCheckedParameters>,
  SetCheckedResult
> = {
  name: "set_checked",
  description:
    'Tick or untick a webpage checkbox, or choose a radio button, using its accessible role and name, as listed in the inspect_page form elements. Set "checked" to true to tick or choose it, and to false to untick a checkbox. Capital letters in the name do not matter.',
  parameters: setCheckedParameters,

  execute: async ({ role, name, checked }, { page }) => {
    // A radio button only turns off when another one in its group is chosen
    if (role === "radio" && !checked) {
      return {
        success: false,
        data: null,
        error: {
          code: "RADIO_CANNOT_BE_UNCHECKED",
          message: `radio "${name}" cannot be unticked. Choose another option in the same group instead`,
        },
      };
    }

    const search = await findByRole(page, role, name);

    if (search.status === "not_found") {
      return {
        success: false,
        data: null,
        error: {
          code: "ELEMENT_NOT_FOUND",
          message: `No ${role} named "${name}" was found`,
        },
      };
    }

    if (search.status === "hidden") {
      return {
        success: false,
        data: null,
        error: {
          code: "ELEMENT_NOT_VISIBLE",
          message: `${role} "${name}" is not visible`,
        },
      };
    }

    if (search.visibleCount > 1) {
      return {
        success: false,
        data: null,
        error: {
          code: "AMBIGUOUS_ELEMENT",
          message: `${search.visibleCount} visible ${role} elements named "${name}" were found`,
        },
      };
    }

    const element = search.visibleMatches;

    if (!(await element.isEnabled())) {
      return {
        success: false,
        data: null,
        error: {
          code: "ELEMENT_DISABLED",
          message: `${role} "${name}" is disabled`,
        },
      };
    }

    try {
      await element.setChecked(checked, { timeout: SET_CHECKED_TIMEOUT_MS });
    } catch {
      return {
        success: false,
        data: null,
        error: {
          code: "SET_CHECKED_FAILED",
          message: `${role} "${name}" could not be changed. Another element may be covering it`,
        },
      };
    }

    return {
      success: true,
      data: {
        role,
        name,
        checked,
      },
      error: null,
    };
  },
};
