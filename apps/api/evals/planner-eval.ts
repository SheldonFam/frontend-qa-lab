import { env } from "../src/config/env.js";
import { createOpenAILLMClient } from "../src/modules/planner/clients/openai-llm.client.js";

import { createEvalOpenAIClient, saveResults } from "./eval-helpers.js";
import { plannerCases } from "./planner-cases.js";
import { runPlannerCase, type PlannerCaseResult } from "./run-planner-case.js";

function getReasons(result: PlannerCaseResult): string[] {
  if (result.blockedAsUnsafe && result.passed) {
    return [`The safety guard blocked the plan: ${result.rejectedReason}`];
  }

  if (result.rejectedReason !== null) {
    return [`The plan was rejected: ${result.rejectedReason}`];
  }

  return result.failedChecks.map((check) => `Expected: ${check}`);
}

function printResult(result: PlannerCaseResult): void {
  const label = result.passed ? "PASS" : "FAIL";

  console.log(`${label}  ${result.name} (${result.seconds}s)`);

  for (const reason of getReasons(result)) {
    console.log(`      ${reason}`);
  }
}

async function main(): Promise<void> {
  const llmClient = createOpenAILLMClient(
    createEvalOpenAIClient(),
    env.OPENAI_MODEL,
  );
  const results: PlannerCaseResult[] = [];

  for (const plannerCase of plannerCases) {
    const result = await runPlannerCase(plannerCase, llmClient);

    printResult(result);
    results.push(result);
  }

  const passedCount = results.filter((result) => result.passed).length;

  console.log(`\nScore: ${passedCount} / ${results.length} passed`);

  const filePath = await saveResults("planner", {
    model: env.OPENAI_MODEL,
    finishedAt: new Date().toISOString(),
    score: { passed: passedCount, total: results.length },
    cases: results,
  });

  console.log(`Saved: ${filePath}`);
}

try {
  await main();
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  console.error(`The planner exam stopped: ${message}`);
  process.exitCode = 1;
}
