import { isRecord } from "../utils/is-record.js";

import type { ToolCallResult } from "../types/tool.types.js";
import type { ScenarioResult } from "../../runs/types/scenario.types.js";

const ASSERTION_TOOLS = [
  "assert_visible",
  "assert_text",
  "assert_url",
  "assert_images_loaded",
];

const VISIBLE_CHECK_TOOL = "assert_visible";
const NOT_FOUND_REASON = "ELEMENT_NOT_FOUND";
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

type VisibleCheck = {
  role: string;
  name: string;
  reason: unknown;
};

function getVisibleCheck(toolCallResult: ToolCallResult): VisibleCheck | null {
  const { toolName, result } = toolCallResult;

  if (toolName !== VISIBLE_CHECK_TOOL || !result.success) {
    return null;
  }

  const data = result.data;

  if (
    !isRecord(data) ||
    typeof data.role !== "string" ||
    typeof data.name !== "string"
  ) {
    return null;
  }

  return { role: data.role, name: data.name, reason: data.reason };
}

function normalizeName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toLowerCase();
}

function isLetterOrNumber(character: string | undefined): boolean {
  if (character === undefined) {
    return false;
  }

  return LETTER_OR_NUMBER.test(character);
}

// "Cart" is inside "Cart (3 items)", but not inside "Carts", and "吉隆坡" is not inside "吉隆坡塔" (the tower), because a letter is joined to it
function containsWholeWords(longerName: string, shorterName: string): boolean {
  const longer = normalizeName(longerName);
  const shorter = normalizeName(shorterName);

  let start = longer.indexOf(shorter);

  while (start !== -1) {
    const characterBefore = longer[start - 1];
    const characterAfter = longer[start + shorter.length];

    if (
      !isLetterOrNumber(characterBefore) &&
      !isLetterOrNumber(characterAfter)
    ) {
      return true;
    }

    start = longer.indexOf(shorter, start + 1);
  }

  return false;
}

// The robot sometimes checks a short name such as "Cart" before the listed name "Cart (3 items)", and only the full-name check should count
function isReplacedByLaterCheck(
  toolCallResult: ToolCallResult,
  laterToolCallResults: ToolCallResult[],
): boolean {
  const check = getVisibleCheck(toolCallResult);

  if (check === null || check.reason !== NOT_FOUND_REASON) {
    return false;
  }

  return laterToolCallResults.some((laterToolCallResult) => {
    const laterCheck = getVisibleCheck(laterToolCallResult);

    if (laterCheck === null) {
      return false;
    }

    const usesLongerName =
      normalizeName(laterCheck.name) !== normalizeName(check.name);

    return (
      laterCheck.role === check.role &&
      usesLongerName &&
      containsWholeWords(laterCheck.name, check.name)
    );
  });
}

export function buildAssertions(toolCallResults: ToolCallResult[]): {
  assertions: ScenarioResult["assertions"];
  error: string | null;
} {
  const assertions: ScenarioResult["assertions"] = [];
  const errors: string[] = [];

  for (const [index, toolCallResult] of toolCallResults.entries()) {
    const { toolName, result } = toolCallResult;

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

    if (
      isReplacedByLaterCheck(toolCallResult, toolCallResults.slice(index + 1))
    ) {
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
