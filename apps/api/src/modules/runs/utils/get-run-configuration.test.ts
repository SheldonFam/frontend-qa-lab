import { describe, expect, it } from "vitest";

import { getRunConfiguration } from "./get-run-configuration.js";

import type { TestRun } from "../types/run.types.js";
import type { TestScenario } from "../types/scenario.types.js";

const desktop = { name: "Desktop", width: 1440, height: 900 };
const mobile = { name: "Mobile", width: 390, height: 844 };

function createScenario(
  language: string,
  route: string,
  viewport: TestScenario["viewport"],
): TestScenario {
  return {
    id: `${language}-${route}-${viewport.name}`,
    language,
    route,
    viewport,
    status: "pending",
  };
}

function createTestRun(scenarios: TestScenario[]): TestRun {
  return {
    id: "run-1",
    targetUrl: "https://example.com",
    status: "completed",
    createdAt: "2026-12-06T06:30:00.000Z",
    startedAt: null,
    completedAt: null,
    scenarios,
    results: [],
    requirements: "Check the pricing page",
    testPlan: null,
    error: null,
    rerunOf: null,
    browser: null,
  };
}

describe("getRunConfiguration", () => {
  it("should list each language, route and viewport once, in the order the scenarios use them", () => {
    const testRun = createTestRun([
      createScenario("en", "/en/pricing", desktop),
      createScenario("en", "/en/pricing", mobile),
      createScenario("ms", "/ms/pricing", desktop),
      createScenario("ms", "/ms/pricing", mobile),
    ]);

    expect(getRunConfiguration(testRun)).toEqual({
      targetUrl: "https://example.com",
      languages: ["en", "ms"],
      routes: ["/en/pricing", "/ms/pricing"],
      viewports: [desktop, mobile],
    });
  });

  it("should keep two viewports with the same name when their sizes differ", () => {
    const smallDesktop = { name: "Desktop", width: 1280, height: 720 };

    const testRun = createTestRun([
      createScenario("en", "/", desktop),
      createScenario("en", "/", smallDesktop),
    ]);

    expect(getRunConfiguration(testRun).viewports).toEqual([
      desktop,
      smallDesktop,
    ]);
  });

  it("should leave out a language from an old run that the app no longer allows", () => {
    const configuration = getRunConfiguration(
      createTestRun([
        createScenario("en", "/", desktop),
        createScenario("English", "/", desktop),
      ]),
    );

    expect(configuration.languages).toEqual(["en"]);
  });
});
