import type { ApiScenarioResult } from "../../../types/api";

type DetectedInput = ApiScenarioResult["inputs"][number];

export function getInputLine(input: DetectedInput): string {
  const parts = [input.type];

  if (input.name) {
    parts.push(input.name);
  }

  // An input with no label is named after its placeholder, so the same words would show twice
  if (input.placeholder && input.placeholder !== input.name) {
    parts.push(input.placeholder);
  }

  parts.push(input.disabled ? "Disabled" : "Enabled");

  return parts.join(" · ");
}
