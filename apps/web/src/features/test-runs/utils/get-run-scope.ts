import type { ApiTestRun } from "../../../types/api";

export interface RunScope {
  routes: string[];
  languages: string[];
  screenSizes: string[];
}

export function getRunScope(run: ApiTestRun): RunScope {
  const routes: string[] = [];
  const languages: string[] = [];
  const screenSizes: string[] = [];

  for (const scenario of run.scenarios) {
    const language = scenario.language.toUpperCase();
    const screenSize = `${scenario.viewport.name} ${scenario.viewport.width}×${scenario.viewport.height}`;

    if (!routes.includes(scenario.route)) {
      routes.push(scenario.route);
    }

    if (!languages.includes(language)) {
      languages.push(language);
    }

    if (!screenSizes.includes(screenSize)) {
      screenSizes.push(screenSize);
    }
  }

  return { routes, languages, screenSizes };
}
