import type {
  ScenarioResult,
  TestConfiguration,
  TestPlan,
  TestScenario,
} from "@frontend-qa-lab/contracts";
import type { Browser } from "playwright";

import type { AgentClient } from "../src/modules/agent/clients/agent-client.js";
import { runAgentScenario } from "../src/modules/agent/runtime/agent-scenario-runner.js";

import type { AgentCase } from "./agent-cases.js";
import { getSecondsSince } from "./eval-helpers.js";
import { gradeAgentResult } from "./grade-agent-result.js";

const LANGUAGE = "en";
const VIEWPORT = { name: "Desktop", width: 1440, height: 900 };

export interface AgentCaseResult {
  name: string;
  expectedStatus: ScenarioResult["status"];
  correct: boolean;
  reason: string | null;
  seconds: number;
  scenarioResult: ScenarioResult;
}

export async function runAgentCase({
  agentCase,
  browser,
  targetUrl,
  runId,
  agentClient,
}: {
  agentCase: AgentCase;
  browser: Browser;
  targetUrl: string;
  runId: string;
  agentClient: AgentClient;
}): Promise<AgentCaseResult> {
  const startTime = Date.now();

  const configuration: TestConfiguration = {
    targetUrl,
    languages: [LANGUAGE],
    routes: [agentCase.route],
    viewports: [VIEWPORT],
  };

  const scenario: TestScenario = {
    id: agentCase.route.slice(1),
    language: LANGUAGE,
    route: agentCase.route,
    viewport: VIEWPORT,
    status: "pending",
  };

  const testPlan: TestPlan = {
    id: `plan-${scenario.id}`,
    name: agentCase.name,
    description: `Agent exam: ${agentCase.name}`,
    steps: agentCase.steps,
  };

  const scenarioResult = await runAgentScenario(
    browser,
    configuration,
    scenario,
    testPlan,
    runId,
    agentClient,
  );

  const grade = gradeAgentResult(agentCase.expectedStatus, scenarioResult);

  return {
    name: agentCase.name,
    expectedStatus: agentCase.expectedStatus,
    correct: grade.correct,
    reason: grade.reason,
    seconds: getSecondsSince(startTime),
    scenarioResult,
  };
}
