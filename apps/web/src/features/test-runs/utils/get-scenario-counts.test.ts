import { describe, expect, it } from "vitest";

import type { ApiTestScenario } from "../../../types/api";

import { getScenarioCounts } from "./get-scenario-counts";

function createScenario(status: ApiTestScenario["status"]): ApiTestScenario {
  return {
    id: `scenario-${status}`,
    language: "en",
    route: "/",
    viewport: { name: "Desktop", width: 1440, height: 900 },
    status,
  };
}

describe("getScenarioCounts", () => {
  it("should count the scenarios that couldn't run as finished, but not as passed or failed", () => {
    expect(
      getScenarioCounts([
        createScenario("passed"),
        createScenario("failed"),
        createScenario("error"),
        createScenario("error"),
        createScenario("pending"),
      ]),
    ).toEqual({
      total: 5,
      passed: 1,
      failed: 1,
      couldNotRun: 2,
      completed: 4,
    });
  });
});
