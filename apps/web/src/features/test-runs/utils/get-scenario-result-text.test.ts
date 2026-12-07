import { describe, expect, it } from "vitest";

import type { ApiScenarioResult } from "../../../types/api";

import { getNotRunText, getResultText } from "./get-scenario-result-text";

function createResult(
  title: string | null,
  error: string | null,
): ApiScenarioResult {
  return {
    scenarioId: "scenario-1",
    status: error ? "failed" : "passed",
    url: "https://example.com/",
    title,
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    buttons: [],
    inputs: [],
    error,
    assertions: [],
    agentSteps: [],
    agentSummary: null,
    failureAnalysis: null,
    screenshotPath: null,
  };
}

describe("getResultText", () => {
  it("should show the page title, or a dash when the page has none", () => {
    expect(getResultText(createResult("Demo Shop", null))).toBe("Demo Shop");
    expect(getResultText(createResult(null, null))).toBe("—");
  });

  it("should show a known browser error in plain English", () => {
    expect(
      getResultText(
        createResult(null, "page.goto: net::ERR_CONNECTION_REFUSED"),
      ),
    ).toBe(
      "Couldn't reach the site: it refused the connection. Is it running?",
    );
  });

  it("should say the scenario is waiting when it has no result yet", () => {
    expect(getResultText(undefined)).toBe("Waiting for execution...");
  });
});

describe("getNotRunText", () => {
  it("should say why a scenario did not run", () => {
    expect(getNotRunText("cancelled")).toBe("Skipped: the run was cancelled");
    expect(getNotRunText("failed")).toBe(
      "Skipped: the run stopped before this scenario",
    );
  });
});
