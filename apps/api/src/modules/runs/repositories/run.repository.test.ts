import { beforeEach, describe, expect, it, vi } from "vitest";

import { database } from "../../../database/database.js";
import { runRepository } from "./run.repository.js";

import type { RunStatus, TestRun, TestRunSummary } from "../types/run.types.js";
import type { ScenarioResult, TestScenario } from "../types/scenario.types.js";

function createScenario(id: string): TestScenario {
  return {
    id,
    language: "en",
    route: "/",
    viewport: {
      name: "desktop",
      width: 1280,
      height: 720,
    },
    status: "pending",
  };
}

function toSummary(testRun: TestRun): TestRunSummary {
  return {
    id: testRun.id,
    targetUrl: testRun.targetUrl,
    status: testRun.status,
    createdAt: testRun.createdAt,
    startedAt: testRun.startedAt,
    completedAt: testRun.completedAt,
    scenarios: testRun.scenarios,
  };
}

function createTestRun(id: string, scenarios: TestScenario[]): TestRun {
  return {
    id,
    targetUrl: "https://example.com",
    status: "queued",
    createdAt: "2026-11-21T08:00:00.000Z",
    startedAt: null,
    completedAt: null,
    scenarios,
    results: [],
    requirements: "Test website functionality",
    testPlan: null,
    error: null,
    rerunOf: null,
    browser: null,
  };
}

function createResult(
  scenarioId: string,
  status: ScenarioResult["status"],
): ScenarioResult {
  return {
    scenarioId,
    status,
    url: "https://example.com/",
    title: "Example Domain",
    consoleErrors: ["Failed to load resource"],
    pageErrors: [],
    failedRequests: [],
    buttons: [
      {
        text: "Login",
        disabled: false,
      },
    ],
    inputs: [],
    error: status === "failed" ? "Login assertion failed" : null,
    assertions: [
      {
        name: "assert_visible",
        passed: status === "passed",
        message: "Login button",
      },
    ],
    agentSteps: [
      {
        tool: "assert_visible",
        arguments: {
          role: "button",
          name: "Login",
        },
        success: true,
        passed: status === "passed",
        error: null,
      },
    ],
    agentSummary: "Checked the Login button.",
    failureAnalysis: null,
    screenshotPath: null,
  };
}

describe("runRepository", () => {
  beforeEach(() => {
    runRepository.clear();
  });

  it("should save a run and read it back", () => {
    const testRun = createTestRun("run-001", [
      createScenario("scenario-001"),
      createScenario("scenario-002"),
    ]);

    runRepository.create(testRun);

    expect(runRepository.findById("run-001")).toEqual(testRun);
  });

  it("should save a re-run and read back the run it came from, with that run's date", () => {
    const sourceRun = createTestRun("run-001", [
      createScenario("scenario-001"),
    ]);

    const rerun: TestRun = {
      ...createTestRun("run-002", [createScenario("scenario-002")]),
      createdAt: "2026-11-22T08:00:00.000Z",
      rerunOf: {
        runId: "run-001",
        createdAt: sourceRun.createdAt,
        scope: "failed",
      },
    };

    runRepository.create(sourceRun);
    runRepository.create(rerun);

    expect(runRepository.findById("run-002")).toEqual(rerun);
    expect(runRepository.findById("run-001")?.rerunOf).toBeNull();
  });

  it("should remove a run and its re-run together", () => {
    runRepository.create(
      createTestRun("run-001", [createScenario("scenario-001")]),
    );
    runRepository.create({
      ...createTestRun("run-002", [createScenario("scenario-002")]),
      rerunOf: {
        runId: "run-001",
        createdAt: "2026-11-21T08:00:00.000Z",
        scope: "all",
      },
    });

    runRepository.clear();

    expect(runRepository.findAllSummaries()).toEqual([]);
  });

  it("should save which browser ran the test", () => {
    runRepository.create(
      createTestRun("run-001", [createScenario("scenario-001")]),
    );

    runRepository.update("run-001", { browser: "chromium 145.0.7632.6" });

    expect(runRepository.findById("run-001")?.browser).toBe(
      "chromium 145.0.7632.6",
    );
  });

  it("should return undefined when the run does not exist", () => {
    expect(runRepository.findById("missing-run")).toBeUndefined();
  });

  it("should keep the scenarios in the order they were saved", () => {
    const testRun = createTestRun("run-001", [
      createScenario("scenario-c"),
      createScenario("scenario-a"),
      createScenario("scenario-b"),
    ]);

    runRepository.create(testRun);

    const scenarioIds = runRepository
      .findById("run-001")
      ?.scenarios.map((scenario) => scenario.id);

    expect(scenarioIds).toEqual(["scenario-c", "scenario-a", "scenario-b"]);
  });

  it("should not save a run when one of its scenarios cannot be saved", () => {
    const testRun = createTestRun("run-001", [
      createScenario("scenario-001"),
      createScenario("scenario-001"),
    ]);

    expect(() => runRepository.create(testRun)).toThrow(
      "UNIQUE constraint failed",
    );
    expect(runRepository.findAllSummaries()).toEqual([]);
  });

  it("should return all runs with the oldest first", () => {
    const olderRun = createTestRun("run-001", [createScenario("scenario-001")]);
    const newerRun = createTestRun("run-002", [createScenario("scenario-002")]);

    olderRun.createdAt = "2026-11-20T08:00:00.000Z";
    newerRun.createdAt = "2026-11-21T08:00:00.000Z";

    runRepository.create(newerRun);
    runRepository.create(olderRun);

    expect(runRepository.findAllSummaries()).toEqual([
      toSummary(olderRun),
      toSummary(newerRun),
    ]);
  });

  it("should list runs without their results, test plans or requirements", () => {
    const firstScenario = createScenario("scenario-001");
    const secondScenario = createScenario("scenario-002");
    const testRun = createTestRun("run-001", [firstScenario, secondScenario]);

    runRepository.create(testRun);
    runRepository.update("run-001", { status: "completed" });
    runRepository.addScenarioResult(
      "run-001",
      createResult("scenario-002", "failed"),
    );

    const [summary] = runRepository.findAllSummaries();

    expect(summary).toEqual({
      ...toSummary(testRun),
      status: "completed",
      scenarios: [firstScenario, { ...secondScenario, status: "failed" }],
    });
    expect(summary).not.toHaveProperty("results");
    expect(summary).not.toHaveProperty("testPlan");
    expect(summary).not.toHaveProperty("requirements");
  });

  it("should keep each run's scenarios with that run and in their order", () => {
    runRepository.create(
      createTestRun("run-001", [
        createScenario("scenario-a2"),
        createScenario("scenario-a1"),
      ]),
    );
    runRepository.create(
      createTestRun("run-002", [
        createScenario("scenario-b1"),
        createScenario("scenario-b2"),
        createScenario("scenario-b3"),
      ]),
    );
    runRepository.create(createTestRun("run-003", []));

    const scenarioIdsByRun = runRepository
      .findAllSummaries()
      .map((summary) => summary.scenarios.map((scenario) => scenario.id));

    expect(scenarioIdsByRun).toEqual([
      ["scenario-a2", "scenario-a1"],
      ["scenario-b1", "scenario-b2", "scenario-b3"],
      [],
    ]);
  });

  it("should read the list with 2 database queries, however many runs there are", () => {
    for (let index = 1; index <= 10; index += 1) {
      runRepository.create(
        createTestRun(`run-${index}`, [createScenario(`scenario-${index}`)]),
      );
    }

    const prepare = vi.spyOn(database.$client, "prepare");

    runRepository.findAllSummaries();

    const queries = prepare.mock.calls.map((call) => call[0]);

    expect(queries).toHaveLength(2);
    // The result column holds the large saved results, which the list never shows
    expect(queries.join(" ")).not.toContain('"result"');

    prepare.mockRestore();
  });

  it("should update a run", () => {
    const testRun = createTestRun("run-001", [createScenario("scenario-001")]);

    runRepository.create(testRun);

    runRepository.update("run-001", {
      status: "failed",
      startedAt: "2026-11-21T08:01:00.000Z",
      completedAt: "2026-11-21T08:02:00.000Z",
      error: "Browser launch failed",
      testPlan: {
        id: "plan-1",
        name: "Home page",
        description: "Check the home page.",
        steps: [
          {
            id: "step-1",
            action: "assert_url",
            expectedResult: "/",
          },
        ],
      },
    });

    const updatedRun = runRepository.findById("run-001");

    expect(updatedRun?.status).toBe("failed");
    expect(updatedRun?.startedAt).toBe("2026-11-21T08:01:00.000Z");
    expect(updatedRun?.completedAt).toBe("2026-11-21T08:02:00.000Z");
    expect(updatedRun?.error).toBe("Browser launch failed");
    expect(updatedRun?.testPlan?.name).toBe("Home page");
    expect(updatedRun?.scenarios).toEqual(testRun.scenarios);
  });

  it("should add a scenario result and update the scenario status", () => {
    const result = createResult("scenario-001", "failed");

    runRepository.create(
      createTestRun("run-001", [
        createScenario("scenario-001"),
        createScenario("scenario-002"),
      ]),
    );

    runRepository.addScenarioResult("run-001", result);

    const run = runRepository.findById("run-001");

    expect(run?.results).toEqual([result]);
    expect(run?.scenarios[0]?.status).toBe("failed");
    expect(run?.scenarios[1]?.status).toBe("pending");
  });

  it("should add multiple scenario results to an existing run", () => {
    const result1 = createResult("scenario-001", "passed");
    const result2 = createResult("scenario-002", "failed");

    runRepository.create(
      createTestRun("run-001", [
        createScenario("scenario-001"),
        createScenario("scenario-002"),
      ]),
    );

    runRepository.addScenarioResult("run-001", result1);
    runRepository.addScenarioResult("run-001", result2);

    const run = runRepository.findById("run-001");

    expect(run?.results).toEqual([result1, result2]);
  });

  it("should throw an error when the run does not exist", () => {
    expect(() => {
      runRepository.addScenarioResult(
        "invalid-id",
        createResult("scenario-001", "passed"),
      );
    }).toThrow("Scenario not found in this run");
  });

  it("should throw an error when the scenario belongs to another run", () => {
    runRepository.create(
      createTestRun("run-001", [createScenario("scenario-001")]),
    );
    runRepository.create(
      createTestRun("run-002", [createScenario("scenario-002")]),
    );

    expect(() => {
      runRepository.addScenarioResult(
        "run-001",
        createResult("scenario-002", "passed"),
      );
    }).toThrow("Scenario not found in this run");

    expect(runRepository.findById("run-002")?.results).toEqual([]);
  });

  it("should mark only the unfinished runs as failed", () => {
    const statuses: RunStatus[] = [
      "queued",
      "planning",
      "running",
      "completed",
      "failed",
      "cancelled",
    ];

    for (const status of statuses) {
      const testRun = createTestRun(`run-${status}`, []);

      testRun.status = status;

      runRepository.create(testRun);
    }

    runRepository.failUnfinishedRuns("The API restarted.");

    for (const status of ["queued", "planning", "running"]) {
      const run = runRepository.findById(`run-${status}`);

      expect(run?.status).toBe("failed");
      expect(run?.error).toBe("The API restarted.");
      expect(run?.completedAt).not.toBeNull();
    }

    expect(runRepository.findById("run-completed")?.status).toBe("completed");
    expect(runRepository.findById("run-cancelled")?.status).toBe("cancelled");
    expect(runRepository.findById("run-failed")?.error).toBeNull();
  });

  it("should remove every run and its scenarios", () => {
    const scenario = createScenario("scenario-001");

    runRepository.create(createTestRun("run-001", [scenario]));
    runRepository.clear();

    expect(runRepository.findAllSummaries()).toEqual([]);

    runRepository.create(createTestRun("run-002", [scenario]));

    expect(runRepository.findById("run-002")?.scenarios).toEqual([scenario]);
  });
});
