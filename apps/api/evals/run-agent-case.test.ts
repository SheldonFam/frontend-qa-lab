import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Browser } from "playwright";

import { launchBrowser } from "../src/browser/browser-manager.js";
import type { AgentClient } from "../src/modules/agent/clients/agent-client.js";
import { registerAgentTools } from "../src/modules/agent/register-agent-tools.js";

import { agentCases, type AgentCase } from "./agent-cases.js";
import { startPracticeServer, type PracticeServer } from "./practice-server.js";
import { runAgentCase } from "./run-agent-case.js";

vi.mock("../src/utils/screenshots.js", () => ({
  saveScreenshot: vi.fn().mockResolvedValue("screenshot.png"),
}));

const signInChecker: AgentClient = {
  async generateResponse({ messages }) {
    const toolMessages = messages.filter((message) => message.role === "tool");

    if (toolMessages.length === 0) {
      return {
        type: "tool_calls",
        toolCalls: [
          {
            id: "call-1",
            name: "assert_visible",
            arguments: { role: "button", name: "Sign in" },
          },
        ],
      };
    }

    return { type: "final", message: "Checked the Sign in button." };
  },
};

const lazyAgent: AgentClient = {
  async generateResponse() {
    return { type: "final", message: "I did not check anything." };
  },
};

function getCase(name: string): AgentCase {
  const agentCase = agentCases.find((item) => item.name === name);

  if (!agentCase) {
    throw new Error(`No agent case named ${name}`);
  }

  return agentCase;
}

describe("runAgentCase", () => {
  let browser: Browser;
  let practiceServer: PracticeServer;

  beforeAll(async () => {
    registerAgentTools();
    vi.spyOn(console, "error").mockImplementation(() => {});
    practiceServer = await startPracticeServer(agentCases);
    browser = await launchBrowser();
  });

  afterAll(async () => {
    await browser.close();
    await practiceServer.close();
  });

  function runCase(name: string, agentClient: AgentClient) {
    return runAgentCase({
      agentCase: getCase(name),
      browser,
      targetUrl: practiceServer.url,
      runId: "agent-exam-test",
      agentClient,
    });
  }

  it("should be correct when the agent passes the good page", async () => {
    const result = await runCase("Good page", signInChecker);

    expect(result.scenarioResult.status).toBe("passed");
    expect(result.correct).toBe(true);
  });

  it("should be correct when the agent's check finds the missing button", async () => {
    const result = await runCase("Missing button", signInChecker);

    expect(result.scenarioResult.status).toBe("failed");
    expect(result.correct).toBe(true);
  });

  it("should be wrong when the agent fails without checking anything", async () => {
    const result = await runCase("Missing button", lazyAgent);

    expect(result.scenarioResult.status).toBe("failed");
    expect(result.correct).toBe(false);
    expect(result.reason).toBe(
      "The agent reported failed, but none of its checks failed (Agent did not execute any assertions)",
    );
  });
});
