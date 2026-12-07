import { describe, expect, it } from "vitest";

import type {
  ApiScenarioResult,
  ApiTestRun,
  ApiTestScenario,
} from "../../../types/api";

import { getOpenProblems } from "./get-open-problems";

const desktop = { name: "Desktop", width: 1440, height: 900 };

function createScenario(
  id: string,
  route: string,
  status: ApiTestScenario["status"],
): ApiTestScenario {
  return { id, language: "en", route, viewport: desktop, status };
}

function createResult(
  scenarioId: string,
  error: string | null,
  assertions: ApiScenarioResult["assertions"],
): ApiScenarioResult {
  return {
    scenarioId,
    status: "failed",
    url: "https://example.com/",
    title: null,
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    buttons: [],
    inputs: [],
    error,
    assertions,
    agentSteps: [],
    agentSummary: null,
    failureAnalysis: null,
    screenshotPath: null,
  };
}

describe("getOpenProblems", () => {
  it("should list each failed scenario with its failed checks or its error", () => {
    const run = {
      scenarios: [
        createScenario("home", "/", "passed"),
        createScenario("pricing", "/pricing", "failed"),
        createScenario("about", "/about", "failed"),
      ],
      results: [
        createResult("pricing", null, [
          { name: "assert_visible", passed: true, message: '{"passed":true}' },
          {
            name: "assert_text",
            passed: false,
            message:
              '{"text":"Pricing plans","passed":false,"reason":"TEXT_NOT_FOUND"}',
          },
        ]),
        createResult("about", "page.goto: net::ERR_CONNECTION_REFUSED", []),
      ],
    } as ApiTestRun;

    expect(getOpenProblems(run)).toEqual([
      {
        scenarioId: "pricing",
        scenarioLabel: "EN · /pricing · Desktop",
        text: "assert_text: Text: Pricing plans, Reason: TEXT_NOT_FOUND",
      },
      {
        scenarioId: "about",
        scenarioLabel: "EN · /about · Desktop",
        text: "Couldn't reach the site: it refused the connection. Is it running?",
      },
    ]);
  });

  it("should still list a failed scenario that has no details", () => {
    const run = {
      scenarios: [createScenario("pricing", "/pricing", "failed")],
      results: [],
    } as unknown as ApiTestRun;

    expect(getOpenProblems(run)[0]?.text).toBe("Failed");
  });
});
