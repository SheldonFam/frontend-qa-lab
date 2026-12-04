import { describe, expect, it } from "vitest";
import type { ScenarioResult } from "@frontend-qa-lab/contracts";

import { gradeAgentResult } from "./grade-agent-result.js";

function createResult(changes: Partial<ScenarioResult>): ScenarioResult {
  return {
    scenarioId: "good-page",
    status: "failed",
    url: "http://127.0.0.1/good-page",
    title: null,
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    buttons: [],
    inputs: [],
    error: null,
    assertions: [],
    agentSteps: [],
    agentSummary: null,
    failureAnalysis: null,
    screenshotPath: null,
    ...changes,
  };
}

const passedCheck = { name: "assert_visible", passed: true, message: "{}" };
const failedCheck = { name: "assert_visible", passed: false, message: "{}" };

describe("gradeAgentResult", () => {
  it("should be correct when passed was expected and the agent passed", () => {
    const result = createResult({
      status: "passed",
      assertions: [passedCheck],
    });

    expect(gradeAgentResult("passed", result)).toEqual({
      correct: true,
      reason: null,
    });
  });

  it("should be wrong when passed was expected and the agent failed", () => {
    const result = createResult({
      status: "failed",
      error: "Could not reach the AI service.",
    });

    expect(gradeAgentResult("passed", result)).toEqual({
      correct: false,
      reason:
        "Expected passed, but the agent reported failed (Could not reach the AI service.)",
    });
  });

  it("should be wrong when failed was expected and the agent passed", () => {
    const result = createResult({
      status: "passed",
      assertions: [passedCheck],
    });

    expect(gradeAgentResult("failed", result)).toEqual({
      correct: false,
      reason: "Expected failed, but the agent reported passed",
    });
  });

  it("should be correct when failed was expected and one of the agent's checks failed", () => {
    const result = createResult({
      status: "failed",
      assertions: [passedCheck, failedCheck],
    });

    expect(gradeAgentResult("failed", result)).toEqual({
      correct: true,
      reason: null,
    });
  });

  it("should be wrong when the agent failed without any check failing", () => {
    const result = createResult({
      status: "failed",
      error: "Agent reached the maximum step limit (20)",
    });

    expect(gradeAgentResult("failed", result)).toEqual({
      correct: false,
      reason:
        "The agent reported failed, but none of its checks failed (Agent reached the maximum step limit (20))",
    });
  });

  it("should be wrong when every check passed but the run broke afterwards", () => {
    const result = createResult({
      status: "failed",
      assertions: [passedCheck],
      error: "Could not reach the AI service.",
    });

    expect(gradeAgentResult("failed", result).correct).toBe(false);
  });
});
