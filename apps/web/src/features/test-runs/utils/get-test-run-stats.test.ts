import { describe, expect, it } from "vitest";

import type { TestRun, TestRunStatus } from "../types/test-run";

import { getRunOutcome } from "./get-run-outcome";
import { getTestRunStats } from "./get-test-run-stats";

function createTestRun(status: TestRunStatus, failedScenarios = 0): TestRun {
  return {
    id: `run-${status}`,
    name: "example.com",
    targetUrl: "https://example.com",
    status,
    outcome: getRunOutcome(status, {
      total: 2,
      failed: failedScenarios,
      couldNotRun: 0,
    }),
    totalScenarios: 2,
    passedScenarios: 2 - failedScenarios,
    failedScenarios,
    couldNotRunScenarios: 0,
    languages: ["en"],
    createdAt: "2026-11-22T08:00:00.000Z",
    startedAt: null,
    duration: null,
  };
}

describe("getTestRunStats", () => {
  it("should count finished runs by their result", () => {
    const stats = getTestRunStats([
      createTestRun("completed"),
      createTestRun("completed"),
      createTestRun("completed", 1),
      createTestRun("failed"),
      createTestRun("cancelled"),
      createTestRun("cancelled"),
      createTestRun("queued"),
      createTestRun("planning"),
      createTestRun("running"),
    ]);

    expect(stats).toEqual({
      passedRuns: 2,
      runsWithFailures: 1,
      couldNotRunRuns: 1,
      cancelledRuns: 2,
      inProgressRuns: 3,
    });
  });

  it("should give numbers that add up to the number of runs", () => {
    const testRuns = [
      createTestRun("completed"),
      createTestRun("completed", 2),
      createTestRun("failed"),
      createTestRun("cancelled"),
      createTestRun("running"),
    ];

    const stats = getTestRunStats(testRuns);

    expect(
      stats.passedRuns +
        stats.runsWithFailures +
        stats.couldNotRunRuns +
        stats.cancelledRuns +
        stats.inProgressRuns,
    ).toBe(testRuns.length);
  });

  it("should give zeros when there are no runs", () => {
    expect(getTestRunStats([])).toEqual({
      passedRuns: 0,
      runsWithFailures: 0,
      couldNotRunRuns: 0,
      cancelledRuns: 0,
      inProgressRuns: 0,
    });
  });
});
