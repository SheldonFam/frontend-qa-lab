import type { LanguageCode } from "@frontend-qa-lab/contracts";

import {
  isLanguageCode,
  type TestConfiguration,
  type Viewport,
} from "../schemas/test-configuration.schema.js";
import type { TestRun } from "../types/run.types.js";

import { getScenarioRoutes } from "./get-scenario-routes.js";

function isSameViewport(first: Viewport, second: Viewport): boolean {
  return (
    first.name === second.name &&
    first.width === second.width &&
    first.height === second.height
  );
}

// Rebuilds the setup of a saved run from its scenarios, so the run can be queued again
export function getRunConfiguration(testRun: TestRun): TestConfiguration {
  const languages: LanguageCode[] = [];
  const viewports: Viewport[] = [];

  for (const scenario of testRun.scenarios) {
    // Runs saved before languages were limited can hold other values, which the browser may refuse
    if (
      isLanguageCode(scenario.language) &&
      !languages.includes(scenario.language)
    ) {
      languages.push(scenario.language);
    }

    const isNewViewport = !viewports.some((viewport) =>
      isSameViewport(viewport, scenario.viewport),
    );

    if (isNewViewport) {
      viewports.push(scenario.viewport);
    }
  }

  return {
    targetUrl: testRun.targetUrl,
    languages,
    routes: getScenarioRoutes(testRun.scenarios),
    viewports,
  };
}
