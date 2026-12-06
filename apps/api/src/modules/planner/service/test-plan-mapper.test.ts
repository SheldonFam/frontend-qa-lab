import { describe, expect, it } from "vitest";

import {
  mapTestPlanToScenario,
  removeNavigationToRunRoutes,
} from "./test-plan-mapper.js";
import { testPlanSchema } from "../schemas/test-plan.schema.js";

import type { TestScenario } from "../../runs/types/scenario.types.js";

const testPlan = testPlanSchema.parse({
  id: "plan-1",
  name: "Frontend QA Test Plan",
  description: "Test multiple routes and languages",
  steps: [
    {
      id: "step-1",
      action: "assert_visible",
      target: "header",
    },
    {
      id: "step-2",
      action: "assert_text",
      target: "h1",
      expectedResult: "Login",
      scope: {
        routes: ["/login"],
      },
    },
    {
      id: "step-3",
      action: "assert_text",
      target: "h1",
      expectedResult: "Welcome",
      scope: {
        languages: ["en"],
      },
    },
    {
      id: "step-4",
      action: "assert_visible",
      target: "button",
      scope: {
        routes: ["/login"],
        languages: ["en"],
      },
    },
  ],
});

const scenario: TestScenario = {
  id: "scenario-1",
  language: "en",
  route: "/login",
  viewport: {
    name: "desktop",
    width: 1280,
    height: 720,
  },
  status: "pending",
};

const TARGET_URL = "https://example.com";
const RUN_ROUTES = ["/login", "/dashboard"];

function createNavigatePlan(targets: string[]) {
  return testPlanSchema.parse({
    id: "plan-2",
    name: "Navigation plan",
    description: "Plan with navigate steps",
    steps: targets.map((target, index) => ({
      id: `navigate-${index + 1}`,
      action: "navigate",
      target,
    })),
  });
}

describe("mapTestPlanToScenario", () => {
  it("should include global steps", () => {
    const result = mapTestPlanToScenario(
      testPlan,
      {
        ...scenario,
        route: "/dashboard",
        language: "ms",
      },
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.steps.map((step) => step.id)).toEqual(["step-1"]);
  });

  it("should include steps matching the route", () => {
    const result = mapTestPlanToScenario(
      testPlan,
      {
        ...scenario,
        language: "ms",
      },
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.steps.map((step) => step.id)).toEqual(["step-1", "step-2"]);
  });

  it("should include steps matching the language", () => {
    const result = mapTestPlanToScenario(
      testPlan,
      {
        ...scenario,
        route: "/dashboard",
      },
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.steps.map((step) => step.id)).toEqual(["step-1", "step-3"]);
  });

  it("should require both route and language to match", () => {
    const result = mapTestPlanToScenario(
      testPlan,
      scenario,
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.steps.map((step) => step.id)).toEqual([
      "step-1",
      "step-2",
      "step-3",
      "step-4",
    ]);
  });

  it("should preserve the original test plan metadata", () => {
    const result = mapTestPlanToScenario(
      testPlan,
      scenario,
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.id).toBe(testPlan.id);
    expect(result.name).toBe(testPlan.name);
    expect(result.description).toBe(testPlan.description);
  });

  it("should drop navigate steps to the routes of the run", () => {
    const navigatePlan = createNavigatePlan([
      "/dashboard",
      "/login",
      "https://example.com/dashboard",
    ]);

    const result = mapTestPlanToScenario(
      navigatePlan,
      scenario,
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.steps).toEqual([]);
  });

  it("should keep navigate steps to pages that are not routes of the run, or that are not real addresses", () => {
    const navigatePlan = createNavigatePlan([
      "/help",
      "https://other-site.example/dashboard",
      "http://[not-an-address",
    ]);

    const result = mapTestPlanToScenario(
      navigatePlan,
      scenario,
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.steps.map((step) => step.id)).toEqual([
      "navigate-1",
      "navigate-2",
      "navigate-3",
    ]);
  });

  it("should compare the whole route, including the part after the question mark", () => {
    const navigatePlan = createNavigatePlan(["/?lang=ms", "/?lang=fr"]);

    const result = mapTestPlanToScenario(
      navigatePlan,
      { ...scenario, route: "/?lang=en" },
      TARGET_URL,
      ["/?lang=en", "/?lang=ms"],
    );

    expect(result.steps.map((step) => step.id)).toEqual(["navigate-2"]);
  });
});

describe("removeNavigationToRunRoutes", () => {
  const planWithNavigation = testPlanSchema.parse({
    ...testPlan,
    steps: [
      ...testPlan.steps,
      { id: "step-5", action: "navigate", target: "/dashboard" },
      { id: "step-6", action: "navigate", target: "/help" },
    ],
  });

  const stepsInFirstRun = mapTestPlanToScenario(
    planWithNavigation,
    scenario,
    TARGET_URL,
    RUN_ROUTES,
  ).steps;

  it("should remove only the navigate steps to the routes of the run", () => {
    const navigatePlan = createNavigatePlan(["/dashboard", "/help", "/login"]);

    const result = removeNavigationToRunRoutes(
      navigatePlan,
      TARGET_URL,
      RUN_ROUTES,
    );

    expect(result.steps.map((step) => step.id)).toEqual(["navigate-2"]);
    expect(result.name).toBe(navigatePlan.name);
  });

  it("should give a scenario the same steps when it runs again on its own", () => {
    const planForRerun = removeNavigationToRunRoutes(
      planWithNavigation,
      TARGET_URL,
      RUN_ROUTES,
    );

    const stepsInRerun = mapTestPlanToScenario(
      planForRerun,
      scenario,
      TARGET_URL,
      [scenario.route],
    ).steps;

    expect(stepsInRerun).toEqual(stepsInFirstRun);
    expect(stepsInRerun.map((step) => step.id)).not.toContain("step-5");
  });

  it("should give a scenario the same steps when a re-run is run again", () => {
    const planForRerun = removeNavigationToRunRoutes(
      planWithNavigation,
      TARGET_URL,
      RUN_ROUTES,
    );

    // A re-run only knows its own routes, so this second removal uses fewer routes than the first run had
    const planForSecondRerun = removeNavigationToRunRoutes(
      planForRerun,
      TARGET_URL,
      [scenario.route],
    );

    const stepsInSecondRerun = mapTestPlanToScenario(
      planForSecondRerun,
      scenario,
      TARGET_URL,
      [scenario.route],
    ).steps;

    expect(stepsInSecondRerun).toEqual(stepsInFirstRun);
  });
});
