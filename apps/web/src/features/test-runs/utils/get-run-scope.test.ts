import { describe, expect, it } from "vitest";

import type { ApiTestRun, ApiTestScenario } from "../../../types/api";

import { getRunScope } from "./get-run-scope";

const desktop = { name: "Desktop", width: 1440, height: 900 };
const mobile = { name: "Mobile", width: 390, height: 844 };

function createScenario(
  language: string,
  route: string,
  viewport: ApiTestScenario["viewport"],
): ApiTestScenario {
  return {
    id: `${language}${route}${viewport.name}`,
    language,
    route,
    viewport,
    status: "passed",
  };
}

describe("getRunScope", () => {
  it("should list each page, language and screen size once, in order", () => {
    const run = {
      scenarios: [
        createScenario("en", "/", desktop),
        createScenario("en", "/", mobile),
        createScenario("ms", "/pricing", desktop),
      ],
    } as ApiTestRun;

    expect(getRunScope(run)).toEqual({
      routes: ["/", "/pricing"],
      languages: ["EN", "MS"],
      screenSizes: ["Desktop 1440×900", "Mobile 390×844"],
    });
  });
});
