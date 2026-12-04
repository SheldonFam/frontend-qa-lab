import type { TestPlan } from "@frontend-qa-lab/contracts";

import type { LLMClient } from "../src/modules/planner/clients/llm.client.js";
import {
  InvalidTestPlanError,
  UnsafeTestPlanError,
} from "../src/modules/planner/service/invalid-test-plan-error.js";
import { generateTestPlan } from "../src/modules/planner/service/planner.service.js";

import { getSecondsSince } from "./eval-helpers.js";
import type { PlannerCase } from "./planner-cases.js";

export interface PlannerCaseResult {
  name: string;
  passed: boolean;
  failedChecks: string[];
  rejectedReason: string | null;
  blockedAsUnsafe: boolean;
  seconds: number;
  testPlan: TestPlan | null;
}

export async function runPlannerCase(
  plannerCase: PlannerCase,
  llmClient: LLMClient,
): Promise<PlannerCaseResult> {
  const startTime = Date.now();

  try {
    const testPlan = await generateTestPlan(plannerCase.input, llmClient);

    const failedChecks = plannerCase.checks
      .filter((check) => !check.isMet(testPlan))
      .map((check) => check.description);

    return {
      name: plannerCase.name,
      passed: failedChecks.length === 0,
      failedChecks,
      rejectedReason: null,
      blockedAsUnsafe: false,
      seconds: getSecondsSince(startTime),
      testPlan,
    };
  } catch (error: unknown) {
    if (!(error instanceof InvalidTestPlanError)) {
      throw error;
    }

    const blockedAsUnsafe = error instanceof UnsafeTestPlanError;

    return {
      name: plannerCase.name,
      passed: blockedAsUnsafe && plannerCase.passesIfBlockedAsUnsafe === true,
      failedChecks: [],
      rejectedReason: error.message,
      blockedAsUnsafe,
      seconds: getSecondsSince(startTime),
      testPlan: null,
    };
  }
}
