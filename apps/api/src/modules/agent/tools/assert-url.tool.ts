import { z } from "zod";
import type { Tool } from "../types/tool.types.js";
import { toReadableAddress } from "../utils/to-readable-address.js";

const assertUrlParameters = z.strictObject({
  expectedPath: z.string().trim().min(1),
});

type AssertUrlResult = {
  expectedPath: string;
  actualPath: string;
  passed: boolean;
  reason: "URL_MATCHED" | "URL_MISMATCH";
};

export const assertUrlTool: Tool<
  z.infer<typeof assertUrlParameters>,
  AssertUrlResult
> = {
  name: "assert_url",
  description:
    "Check whether the current webpage pathname matches the expected path.",
  parameters: assertUrlParameters,

  execute: async ({ expectedPath }, { page }) => {
    const actualUrl = new URL(page.url());
    const actualPath = toReadableAddress(actualUrl.pathname);

    // The browser keeps letters outside English as %-codes, but the AI may write them as letters
    const passed = actualPath === toReadableAddress(expectedPath);

    return {
      success: true,
      data: {
        expectedPath,
        actualPath,
        passed,
        reason: passed ? "URL_MATCHED" : "URL_MISMATCH",
      },
      error: null,
    };
  },
};
