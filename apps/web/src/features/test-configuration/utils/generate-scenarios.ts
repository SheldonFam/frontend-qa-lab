import type { LanguageCode } from "@frontend-qa-lab/contracts";
import type { TestConfiguration } from "../types/test-configuration";
import type { TestScenario } from "../types/test-scenario";
import type { Viewport } from "../types/viewport";

import { fillRouteLanguage } from "./fill-route-language";

function createScenario(
  language: LanguageCode,
  route: string,
  viewport: Viewport,
): TestScenario {
  return {
    id: `${language}-${route}-${viewport.name}`,
    language,
    route,
    viewport,
    status: "pending",
  };
}

export function generateScenarios(
  configuration: TestConfiguration,
): TestScenario[] {
  const scenarios: TestScenario[] = [];

  for (const language of configuration.languages) {
    for (const route of configuration.routes) {
      for (const viewport of configuration.viewports) {
        scenarios.push(
          createScenario(
            language,
            fillRouteLanguage(route, language),
            viewport,
          ),
        );
      }
    }
  }

  return scenarios;
}
