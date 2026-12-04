import type { Browser } from "playwright";

import { launchBrowser } from "../src/browser/browser-manager.js";
import { env } from "../src/config/env.js";
import { createOpenAIAgentClient } from "../src/modules/agent/clients/openai-agent.client.js";
import { registerAgentTools } from "../src/modules/agent/register-agent-tools.js";

import { agentCases } from "./agent-cases.js";
import { createEvalOpenAIClient, saveResults } from "./eval-helpers.js";
import { startPracticeServer, type PracticeServer } from "./practice-server.js";
import { runAgentCase, type AgentCaseResult } from "./run-agent-case.js";

function printResult(result: AgentCaseResult): void {
  const label = result.correct ? "PASS" : "FAIL";

  console.log(`${label}  ${result.name} (${result.seconds}s)`);

  if (result.reason !== null) {
    console.log(`      ${result.reason}`);
  }
}

async function main(): Promise<void> {
  registerAgentTools();

  const agentClient = createOpenAIAgentClient(
    createEvalOpenAIClient(),
    env.OPENAI_MODEL,
  );
  const runId = `agent-exam-${Date.now()}`;
  const results: AgentCaseResult[] = [];

  let practiceServer: PracticeServer | undefined;
  let browser: Browser | undefined;

  try {
    practiceServer = await startPracticeServer(agentCases);
    browser = await launchBrowser();

    for (const agentCase of agentCases) {
      const result = await runAgentCase({
        agentCase,
        browser,
        targetUrl: practiceServer.url,
        runId,
        agentClient,
      });

      printResult(result);
      results.push(result);
    }
  } finally {
    if (browser) {
      await browser.close();
    }

    if (practiceServer) {
      await practiceServer.close();
    }
  }

  const correctCount = results.filter((result) => result.correct).length;

  console.log(`\nScore: ${correctCount} / ${results.length} correct`);

  const filePath = await saveResults("agent", {
    model: env.OPENAI_MODEL,
    finishedAt: new Date().toISOString(),
    score: { correct: correctCount, total: results.length },
    cases: results,
  });

  console.log(`Saved: ${filePath}`);
}

try {
  await main();
} catch (error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  console.error(`The agent exam stopped: ${message}`);
  process.exitCode = 1;
}
