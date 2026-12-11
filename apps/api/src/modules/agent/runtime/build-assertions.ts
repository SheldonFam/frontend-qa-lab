import { isRecord } from "../utils/is-record.js";

import type { ToolCallResult } from "../types/tool.types.js";
import type { ScenarioResult } from "../../runs/types/scenario.types.js";

const ASSERTION_TOOLS = [
  "assert_visible",
  "assert_text",
  "assert_url",
  "assert_images_loaded",
];

export function buildAssertions(toolCallResults: ToolCallResult[]): {
  assertions: ScenarioResult["assertions"];
  error: string | null;
} {
  const assertions: ScenarioResult["assertions"] = [];
  const errors: string[] = [];

  for (const { toolName, result } of toolCallResults) {
    if (!ASSERTION_TOOLS.includes(toolName)) {
      continue;
    }

    if (!result.success) {
      errors.push(`${toolName}: ${result.error.message}`);
      continue;
    }

    const data = result.data;

    if (!isRecord(data) || typeof data.passed !== "boolean") {
      errors.push(`${toolName}: Invalid assertion result`);
      continue;
    }

    assertions.push({
      name: toolName,
      passed: data.passed,
      message: JSON.stringify(data),
    });
  }

  return {
    assertions,
    error: errors.length > 0 ? errors.join("; ") : null,
  };
}
