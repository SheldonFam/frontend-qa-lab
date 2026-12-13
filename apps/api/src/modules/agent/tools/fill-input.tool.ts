import { z } from "zod";
import type { Tool } from "../types/tool.types.js";
import { findByRole } from "../utils/find-by-role.js";

const fillInputParameters = z.strictObject({
  role: z.enum(["textbox", "searchbox", "spinbutton"]),
  name: z.string().trim().min(1),
  value: z.string(),
});

type FillInputResult = {
  name: string;
  filled: boolean;
};

export const fillInputTool: Tool<
  z.infer<typeof fillInputParameters>,
  FillInputResult
> = {
  name: "fill_input",
  description:
    "Fill a webpage input or textarea using its accessible role and name, as listed in the inspect_page form elements. Capital letters in the name do not matter.",
  parameters: fillInputParameters,

  execute: async ({ role, name, value }, { page }) => {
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

    if (!(await element.isEditable())) {
      return {
        success: false,
        data: null,
        error: {
          code: "ELEMENT_NOT_EDITABLE",
          message: `${role} "${name}" is not editable`,
        },
      };
    }

    await element.fill(value);

    return {
      success: true,
      data: {
        name,
        filled: true,
      },
      error: null,
    };
  },
};
