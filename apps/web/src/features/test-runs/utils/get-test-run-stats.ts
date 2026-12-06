import type { TestRun } from "../types/test-run";
import type { RunOutcomeStatus } from "./get-run-outcome";

export function getTestRunStats(testRuns: TestRun[]) {
  function countByOutcome(...statuses: RunOutcomeStatus[]): number {
    return testRuns.filter((testRun) =>
      statuses.includes(testRun.outcome.status),
    ).length;
  }

  return {
    passedRuns: countByOutcome("passed"),
    runsWithFailures: countByOutcome("has_failures"),
    couldNotRunRuns: countByOutcome("could_not_run"),
    cancelledRuns: countByOutcome("cancelled"),
    inProgressRuns: countByOutcome("queued", "planning", "running"),
  };
}
