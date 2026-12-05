import { describe, expect, it } from "vitest";

import type { ApiAgentStep } from "../../../types/api";

import { getRunningText } from "./get-running-text";

function createStep(tool: string): ApiAgentStep {
  return {
    tool,
    arguments: {},
    success: true,
    passed: null,
    error: null,
  };
}

describe("getRunningText", () => {
  it("should say Starting when the agent has no steps yet", () => {
    expect(getRunningText([])).toBe("Starting...");
  });

  it("should show the number and tool of the latest step", () => {
    const agentSteps = [
      createStep("inspect_page"),
      createStep("click_element"),
    ];

    expect(getRunningText(agentSteps)).toBe("Step 2: click_element");
  });
});
