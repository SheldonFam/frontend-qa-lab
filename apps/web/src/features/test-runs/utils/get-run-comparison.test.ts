import { describe, expect, it } from "vitest";

import type { ApiTestRun, ApiTestScenario } from "../../../types/api";

import { getRunComparison } from "./get-run-comparison";

const desktop = { name: "Desktop", width: 1440, height: 900 };

function createScenario(
  id: string,
  route: string,
  status: ApiTestScenario["status"],
  viewport: ApiTestScenario["viewport"] = desktop,
): ApiTestScenario {
  return { id, language: "en", route, viewport, status };
}

function createRun(scenarios: ApiTestScenario[]): ApiTestRun {
  return { scenarios } as ApiTestRun;
}

describe("getRunComparison", () => {
  it("should say how each scenario changed since the first run", () => {
    const firstRun = createRun([
      createScenario("first-1", "/pricing", "failed"),
      createScenario("first-2", "/about", "failed"),
      createScenario("first-3", "/", "passed"),
      createScenario("first-4", "/help", "passed"),
      createScenario("first-5", "/contact", "pending"),
    ]);

    const run = createRun([
      createScenario("now-1", "/pricing", "passed"),
      createScenario("now-2", "/about", "failed"),
      createScenario("now-3", "/", "failed"),
      createScenario("now-4", "/help", "passed"),
      createScenario("now-5", "/contact", "passed"),
    ]);

    expect(
      getRunComparison(run, firstRun).map((row) => [
        row.scenarioLabel,
        row.firstRunStatus,
        row.thisRunStatus,
        row.change,
      ]),
    ).toEqual([
      ["EN · /pricing · Desktop", "failed", "passed", "Fixed"],
      ["EN · /about · Desktop", "failed", "failed", "Still failing"],
      ["EN · / · Desktop", "passed", "failed", "New failure"],
      ["EN · /help · Desktop", "passed", "passed", "Still passing"],
      ["EN · /contact · Desktop", "pending", "passed", "First result"],
    ]);
  });

  it("should say when a scenario couldn't run this time", () => {
    const firstRun = createRun([createScenario("first-1", "/", "failed")]);
    const run = createRun([createScenario("now-1", "/", "error")]);

    expect(getRunComparison(run, firstRun)[0]?.change).toBe(
      "Couldn't run this time",
    );
  });

  it("should call it a first result when the scenario couldn't run in the first run", () => {
    const firstRun = createRun([createScenario("first-1", "/", "error")]);
    const run = createRun([createScenario("now-1", "/", "failed")]);

    expect(getRunComparison(run, firstRun)[0]?.change).toBe("First result");
  });

  it("should say when a scenario did not run this time", () => {
    const firstRun = createRun([createScenario("first-1", "/", "failed")]);
    const run = createRun([createScenario("now-1", "/", "pending")]);

    expect(getRunComparison(run, firstRun)[0]?.change).toBe(
      "Not run this time",
    );
  });

  it("should match by screen size too, and say when the first run had no such scenario", () => {
    const narrowerDesktop = { name: "Desktop", width: 1280, height: 900 };
    const shorterDesktop = { name: "Desktop", width: 1440, height: 720 };
    const firstRun = createRun([createScenario("first-1", "/", "failed")]);
    const run = createRun([
      createScenario("now-1", "/", "passed", narrowerDesktop),
      createScenario("now-2", "/", "passed", shorterDesktop),
    ]);

    expect(getRunComparison(run, firstRun)).toMatchObject([
      { firstRunStatus: null, change: "Not in the first run" },
      { firstRunStatus: null, change: "Not in the first run" },
    ]);
  });
});
