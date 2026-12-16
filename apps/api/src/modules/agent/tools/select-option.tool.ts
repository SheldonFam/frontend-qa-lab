import { z } from "zod";
import type { Tool } from "../types/tool.types.js";
import { findByRole } from "../utils/find-by-role.js";

const SELECT_OPTION_TIMEOUT_MS = 5000;

const selectOptionParameters = z.strictObject({
  name: z.string().trim().min(1),
  option: z.string().trim().min(1),
});

type SelectOptionResult = {
  name: string;
  option: string;
  selected: boolean;
};

type DropdownOption = {
  text: string;
  value: string;
};

export const selectOptionTool: Tool<
  z.infer<typeof selectOptionParameters>,
  SelectOptionResult
> = {
  name: "select_option",
  description:
    "Choose an option in a webpage dropdown, using the dropdown's accessible name and the option's text or value, as listed in the inspect_page form elements (role \"combobox\" with options). Capital letters in the dropdown name do not matter.",
  parameters: selectOptionParameters,

  execute: async ({ name, option }, { page }) => {
    const search = await findByRole(page, "combobox", name);

    if (search.status === "not_found") {
      return {
        success: false,
        data: null,
        error: {
          code: "ELEMENT_NOT_FOUND",
          message: `No dropdown named "${name}" was found`,
        },
      };
    }

    if (search.status === "hidden") {
      return {
        success: false,
        data: null,
        error: {
          code: "ELEMENT_NOT_VISIBLE",
          message: `Dropdown "${name}" is not visible`,
        },
      };
    }

    if (search.visibleCount > 1) {
      return {
        success: false,
        data: null,
        error: {
          code: "AMBIGUOUS_ELEMENT",
          message: `${search.visibleCount} visible dropdowns named "${name}" were found`,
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
          message: `Dropdown "${name}" is disabled`,
        },
      };
    }

    let dropdownOptions: DropdownOption[] | null;

    try {
      // selectOption only works on a real <select>, and it waits forever for an option that does not exist
      dropdownOptions = await element.evaluate(
        (dropdown): DropdownOption[] | null => {
          if (dropdown.tagName.toLowerCase() !== "select") {
            return null;
          }

          const select = dropdown as HTMLSelectElement;

          return Array.from(select.options).map((selectOption) => {
            let text = "";

            if (selectOption.textContent !== null) {
              text = selectOption.textContent.trim();
            }

            return { text, value: selectOption.value };
          });
        },
        undefined,
        { timeout: SELECT_OPTION_TIMEOUT_MS },
      );
    } catch {
      return {
        success: false,
        data: null,
        error: {
          code: "ELEMENT_NOT_READABLE",
          message: `Dropdown "${name}" could not be read. It may have disappeared`,
        },
      };
    }

    if (dropdownOptions === null) {
      return {
        success: false,
        data: null,
        error: {
          code: "NOT_A_SELECT",
          message: `Dropdown "${name}" is not a standard dropdown, so the robot cannot choose from it yet`,
        },
      };
    }

    const matchingOption = dropdownOptions.find(
      (dropdownOption) =>
        dropdownOption.text === option || dropdownOption.value === option,
    );

    if (matchingOption === undefined) {
      const optionTexts = dropdownOptions
        .map((dropdownOption) => dropdownOption.text)
        .join(", ");

      return {
        success: false,
        data: null,
        error: {
          code: "OPTION_NOT_FOUND",
          message: `Dropdown "${name}" has no option "${option}". Its options are: ${optionTexts}`,
        },
      };
    }

    try {
      await element.selectOption(
        { value: matchingOption.value },
        { timeout: SELECT_OPTION_TIMEOUT_MS },
      );
    } catch {
      return {
        success: false,
        data: null,
        error: {
          code: "SELECT_OPTION_FAILED",
          message: `Option "${option}" could not be chosen in dropdown "${name}"`,
        },
      };
    }

    return {
      success: true,
      data: {
        name,
        option,
        selected: true,
      },
      error: null,
    };
  },
};
