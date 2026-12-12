import type { ApiTestRun, ApiTestScenario } from "../../../types/api";

import { getScenarioLabel } from "./get-scenario-label";

type ScenarioStatus = ApiTestScenario["status"];

interface ComparisonRow {
  scenarioId: string;
  scenarioLabel: string;
  firstRunStatus: ScenarioStatus | null;
  thisRunStatus: ScenarioStatus;
  change: string;
}

function isSameScenario(
  first: ApiTestScenario,
  second: ApiTestScenario,
): boolean {
  return (
    first.language === second.language &&
    first.route === second.route &&
    first.viewport.name === second.viewport.name &&
    first.viewport.width === second.viewport.width &&
    first.viewport.height === second.viewport.height
  );
}

function getChange(
  firstRunStatus: ScenarioStatus | null,
  thisRunStatus: ScenarioStatus,
): string {
  if (thisRunStatus === "pending") {
    return "Not run this time";
  }

  if (thisRunStatus === "error") {
    return "Couldn't run this time";
  }

  if (firstRunStatus === null) {
    return "Not in the first run";
  }

  // When the first run had no result for this scenario, there is nothing to compare with
  if (firstRunStatus === "pending" || firstRunStatus === "error") {
    return "First result";
  }

  if (firstRunStatus === "failed" && thisRunStatus === "passed") {
    return "Fixed";
  }

  if (firstRunStatus === "passed" && thisRunStatus === "failed") {
    return "New failure";
  }

  return thisRunStatus === "passed" ? "Still passing" : "Still failing";
}

export function getRunComparison(
  run: ApiTestRun,
  firstRun: ApiTestRun,
): ComparisonRow[] {
  return run.scenarios.map((scenario) => {
    const firstRunScenario = firstRun.scenarios.find((item) =>
      isSameScenario(item, scenario),
    );
    const firstRunStatus = firstRunScenario ? firstRunScenario.status : null;

    return {
      scenarioId: scenario.id,
      scenarioLabel: getScenarioLabel(scenario),
      firstRunStatus,
      thisRunStatus: scenario.status,
      change: getChange(firstRunStatus, scenario.status),
    };
  });
}
