import type { ApiTestScenario } from "../../../types/api";

export function getScenarioLabel(scenario: ApiTestScenario): string {
  return `${scenario.language.toUpperCase()} · ${scenario.route} · ${scenario.viewport.name}`;
}
