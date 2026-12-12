import { randomUUID } from "node:crypto";
import type { Browser } from "playwright";

import {
  getBrowserName,
  launchBrowser,
} from "../../../browser/browser-manager.js";

import type { AgentClient } from "../../agent/clients/agent-client.js";

import { generateTestPlan } from "../../planner/service/planner.service.js";
import { getPlannerClient } from "../../planner/clients/planner-client.js";
import {
  mapTestPlanToScenario,
  removeNavigationToRunRoutes,
} from "../../planner/service/test-plan-mapper.js";
import type { TestPlan } from "../../planner/schemas/test-plan.schema.js";

import { runRepository } from "../repositories/run.repository.js";
import { generateScenarios } from "../utils/generate-scenarios.js";
import { getScenarioRoutes } from "../utils/get-scenario-routes.js";

import type {
  RerunScope,
  RunUpdate,
  TestRun,
  TestRunSummary,
} from "../types/run.types.js";
import type { CreateRunInput } from "../schemas/create-run.schema.js";
import { isRunFinished } from "../utils/run-status.js";
import { isFailedOrCouldNotRun } from "../utils/scenario-status.js";

import {
  addCurrentScenarioStep,
  clearCurrentScenario,
  getCurrentScenario,
  notifyRunChanged,
  startCurrentScenario,
} from "./live-run-updates.js";

import { runAgentScenario } from "../../agent/runtime/agent-scenario-runner.js";
import { analyzeFailure } from "../../analysis/failure-analysis.service.js";
import { getErrorSummary } from "../../../utils/get-error-summary.js";

const RESTART_ERROR_MESSAGE = "The API restarted before this run finished.";
const RUN_TIME_LIMIT_MINUTES = 60;
const RUN_TIME_LIMIT_ERROR_MESSAGE = `The run took longer than ${RUN_TIME_LIMIT_MINUTES} minutes and was stopped.`;

type ExecuteRunOptions = {
  agentClient?: AgentClient;
  signal?: AbortSignal;
};

// Create a new Run
export function createRun(input: CreateRunInput): TestRun {
  const { configuration, requirements } = input;

  const scenarios = generateScenarios(configuration);

  const testRun: TestRun = {
    id: randomUUID(),
    targetUrl: configuration.targetUrl,
    status: "queued",
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null,
    scenarios,
    results: [],
    requirements,
    testPlan: null,
    error: null,
    rerunOf: null,
    browser: null,
  };

  return runRepository.create(testRun);
}

function getRerunTestPlan(
  sourceRun: TestRun,
  scope: RerunScope,
): TestPlan | null {
  if (scope === "all" || !sourceRun.testPlan) {
    return null;
  }

  // Same checks for a fair before and after, minus steps to the source run's routes, which the source run never ran
  return removeNavigationToRunRoutes(
    sourceRun.testPlan,
    sourceRun.targetUrl,
    getScenarioRoutes(sourceRun.scenarios),
  );
}

// Create a new Run from a finished Run
export function createRerun(sourceRun: TestRun, scope: RerunScope): TestRun {
  const sourceScenarios =
    scope === "failed"
      ? sourceRun.scenarios.filter((scenario) =>
          isFailedOrCouldNotRun(scenario.status),
        )
      : sourceRun.scenarios;

  const testRun: TestRun = {
    id: randomUUID(),
    targetUrl: sourceRun.targetUrl,
    status: "queued",
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null,
    scenarios: sourceScenarios.map((scenario) => ({
      id: randomUUID(),
      language: scenario.language,
      route: scenario.route,
      viewport: scenario.viewport,
      status: "pending",
    })),
    results: [],
    requirements: sourceRun.requirements,
    testPlan: getRerunTestPlan(sourceRun, scope),
    error: null,
    rerunOf: {
      runId: sourceRun.id,
      createdAt: sourceRun.createdAt,
      scope,
    },
    browser: null,
  };

  return runRepository.create(testRun);
}

// Execute an existing Run
export async function executeRun(
  runId: string,
  input: CreateRunInput,
  options: ExecuteRunOptions = {},
): Promise<void> {
  const { configuration, requirements } = input;
  const { agentClient, signal } = options;
  const timeLimit = AbortSignal.timeout(RUN_TIME_LIMIT_MINUTES * 60 * 1000);
  const runSignal = signal ? AbortSignal.any([signal, timeLimit]) : timeLimit;

  const run = runRepository.findById(runId);

  if (!run) {
    throw new Error("Run not found");
  }

  runRepository.update(runId, {
    status: "planning",
    startedAt: new Date().toISOString(),
  });
  notifyRunChanged(runId);

  let browser: Browser | undefined;

  const runRoutes = getScenarioRoutes(run.scenarios);

  try {
    // Step 1: Use the saved plan (a re-run of failed scenarios) or generate a Global Test Plan
    const testPlan =
      run.testPlan ??
      (await generateTestPlan(
        {
          targetUrl: configuration.targetUrl,
          languages: configuration.languages,
          routes: runRoutes,
          viewports: configuration.viewports,
          requirements,
        },
        getPlannerClient(),
        runSignal,
      ));

    runSignal.throwIfAborted();

    // Step 2: Save Global Test Plan
    runRepository.update(runId, {
      testPlan,
      status: "running",
    });
    notifyRunChanged(runId);

    // Step 3: Launch Browser
    browser = await launchBrowser();

    runRepository.update(runId, { browser: getBrowserName(browser) });

    runSignal.throwIfAborted();

    // Step 4: Execute scenarios using Agent
    for (const scenario of run.scenarios) {
      // Map the global Test Plan to the current scenario
      const scenarioTestPlan = mapTestPlanToScenario(
        testPlan,
        scenario,
        configuration.targetUrl,
        runRoutes,
      );

      startCurrentScenario(runId, scenario.id);

      const result = await runAgentScenario(
        browser,
        configuration,
        scenario,
        scenarioTestPlan,
        runId,
        agentClient,
        (agentStep) => {
          addCurrentScenarioStep(runId, agentStep);
        },
        runSignal,
      );

      runSignal.throwIfAborted();

      if (result.status === "failed") {
        result.failureAnalysis = await analyzeFailure(
          {
            scenario,
            testPlan: scenarioTestPlan,
            result,
          },
          runSignal,
        );

        runSignal.throwIfAborted();
      }

      // Step 5: Save scenario result and status
      runRepository.addScenarioResult(runId, result);
      clearCurrentScenario(runId);
      notifyRunChanged(runId);
    }

    // Step 6: Update Run status
    runRepository.update(runId, {
      status: "completed",
      completedAt: new Date().toISOString(),
    });
    notifyRunChanged(runId);
  } catch (error: unknown) {
    if (signal?.aborted) {
      return;
    }

    const errorMessage = timeLimit.aborted
      ? RUN_TIME_LIMIT_ERROR_MESSAGE
      : getErrorSummary(error);

    runRepository.update(runId, {
      status: "failed",
      completedAt: new Date().toISOString(),
      error: errorMessage,
    });
    notifyRunChanged(runId);

    throw error;
  } finally {
    clearCurrentScenario(runId);

    // Step 7: Close Browser
    if (browser) {
      await browser.close();
    }
  }
}

// Get one Run
export function getRun(id: string): TestRun | undefined {
  return runRepository.findById(id);
}

export function getRunUpdate(id: string): RunUpdate | undefined {
  const testRun = runRepository.findById(id);

  if (!testRun) {
    return undefined;
  }

  return {
    run: testRun,
    currentScenario: isRunFinished(testRun.status)
      ? null
      : getCurrentScenario(id),
  };
}

export function getRunSummaries(): TestRunSummary[] {
  return runRepository.findAllSummaries();
}

export function failUnfinishedRuns(): void {
  runRepository.failUnfinishedRuns(RESTART_ERROR_MESSAGE);
}

export function cancelRun(testRun: TestRun): TestRun {
  const completedAt = new Date().toISOString();

  runRepository.update(testRun.id, {
    status: "cancelled",
    completedAt,
  });
  notifyRunChanged(testRun.id);

  return {
    ...testRun,
    status: "cancelled",
    completedAt,
  };
}
