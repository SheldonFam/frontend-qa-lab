import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Browser } from "playwright";

import type { TestPlan } from "../../planner/schemas/test-plan.schema.js";
import type { TestConfiguration } from "../../runs/schemas/test-configuration.schema.js";
import type {
  AgentStep,
  TestScenario,
} from "../../runs/types/scenario.types.js";

import type { ToolCallResult } from "../types/tool.types.js";

import { env } from "../../../config/env.js";
import { AIServiceError } from "../../../utils/ai-service-error.js";
import { isPublicUrl } from "../../../security/is-public-url.js";

import { createAgentRuntime } from "./agent-runtime.js";
import { runAgentScenario } from "./agent-scenario-runner.js";

vi.mock("./agent-runtime.js", () => ({
  createAgentRuntime: vi.fn(),
}));

vi.mock("../../../security/is-public-url.js", () => ({
  isPublicUrl: vi.fn(),
}));

vi.mock("node:fs/promises", () => ({
  mkdir: vi.fn().mockResolvedValue(undefined),
}));

type AgentRuntime = Awaited<ReturnType<typeof createAgentRuntime>>;

const browser = {} as Browser;

const configuration: TestConfiguration = {
  targetUrl: "https://example.com",
  languages: ["en"],
  routes: ["/"],
  viewports: [
    {
      name: "desktop",
      width: 1280,
      height: 720,
    },
  ],
};

const scenario: TestScenario = {
  id: "scenario-1",
  language: "en",
  route: "/",
  viewport: configuration.viewports[0]!,
  status: "pending",
};

const testPlan: TestPlan = {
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
};

const expectedScreenshotPath = path.join(
  "screenshots",
  "run-1",
  "scenario-1.png",
);

function createRuntime() {
  const agentSteps: AgentStep[] = [];
  const toolCallResults: ToolCallResult[] = [];

  return {
    page: {
      goto: vi.fn().mockResolvedValue(null),
      screenshot: vi.fn().mockResolvedValue(undefined),
    },
    diagnostics: {
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
    },
    agentSteps,
    toolCallResults,
    runAgent: vi.fn(),
    executeTool: vi.fn().mockResolvedValue({
      success: false,
      data: null,
      error: {
        code: "INSPECTION_FAILED",
        message: "Inspection failed",
      },
    }),
    close: vi.fn().mockResolvedValue(undefined),
  };
}

describe("runAgentScenario", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("should mark the scenario as couldn't run and save a screenshot when the AI service stops it", async () => {
    const runtime = createRuntime();

    runtime.runAgent.mockRejectedValue(
      new AIServiceError(
        "The AI service usage limit was reached. Try again later.",
      ),
    );

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("error");
    expect(result.error).toBe(
      "The AI service usage limit was reached. Try again later.",
    );
    expect(result.screenshotPath).toBe(expectedScreenshotPath);
    expect(runtime.page.screenshot).toHaveBeenCalledTimes(1);
    expect(runtime.close).toHaveBeenCalledTimes(1);
  });

  it("should start the browser in the language of the scenario", async () => {
    const runtime = createRuntime();

    runtime.runAgent.mockRejectedValue(new Error("Stop after the page opens"));

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    await runAgentScenario(
      browser,
      configuration,
      { ...scenario, language: "ms" },
      testPlan,
      "run-1",
    );

    expect(createAgentRuntime).toHaveBeenCalledWith(
      browser,
      expect.objectContaining({
        language: "ms",
        viewport: scenario.viewport,
      }),
    );
  });

  it("should let the agent tick checkboxes and choose dropdown options", async () => {
    const runtime = createRuntime();

    runtime.runAgent.mockRejectedValue(new Error("Stop after the page opens"));

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    await runAgentScenario(browser, configuration, scenario, testPlan, "run-1");

    expect(createAgentRuntime).toHaveBeenCalledWith(
      browser,
      expect.objectContaining({
        allowedTools: expect.arrayContaining(["set_checked", "select_option"]),
      }),
    );
  });

  it("should give the agent runtime the checks the plan lists before its first click", async () => {
    const runtime = createRuntime();

    runtime.runAgent.mockRejectedValue(new Error("Stop after the page opens"));

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const planWithChecksFirst: TestPlan = {
      id: "plan-2",
      name: "Computers",
      description: "Open the Computers category.",
      steps: [
        { id: "step-1", action: "assert_visible", target: "the page heading" },
        { id: "step-2", action: "click", target: "the Computers category" },
      ],
    };

    await runAgentScenario(
      browser,
      configuration,
      scenario,
      planWithChecksFirst,
      "run-1",
    );

    expect(createAgentRuntime).toHaveBeenCalledWith(
      browser,
      expect.objectContaining({
        checksBeforeFirstAction: ["the page heading"],
      }),
    );
  });

  it("should give the step callback to the agent runtime", async () => {
    const runtime = createRuntime();
    const onAgentStep = vi.fn();

    runtime.runAgent.mockRejectedValue(new Error("Stop after the page opens"));

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
      undefined,
      onAgentStep,
    );

    expect(createAgentRuntime).toHaveBeenCalledWith(
      browser,
      expect.objectContaining({ onAgentStep }),
    );
  });

  it("should not take a screenshot when the page could not be opened", async () => {
    const runtime = createRuntime();

    runtime.page.goto.mockRejectedValue(
      new Error(
        "page.goto: net::ERR_NAME_NOT_RESOLVED at https://example.com/\nCall log:\n  \u001b[2m- navigating to the page\u001b[22m",
      ),
    );

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("failed");
    expect(result.error).toBe(
      "page.goto: net::ERR_NAME_NOT_RESOLVED at https://example.com/",
    );
    expect(result.screenshotPath).toBeNull();
    expect(runtime.page.screenshot).not.toHaveBeenCalled();
    expect(runtime.runAgent).not.toHaveBeenCalled();
  });

  it("should fail without opening the page when the plan has no steps for the scenario", async () => {
    const emptyTestPlan: TestPlan = {
      ...testPlan,
      steps: [],
    };

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      emptyTestPlan,
      "run-1",
    );

    expect(result.status).toBe("failed");
    expect(result.error).toBe("The test plan has no steps for this scenario");
    expect(result.screenshotPath).toBeNull();
    expect(createAgentRuntime).not.toHaveBeenCalled();
  });

  it("should return a relative screenshot path when the scenario passes", async () => {
    const runtime = createRuntime();

    runtime.toolCallResults.push({
      toolName: "assert_url",
      result: {
        success: true,
        data: {
          expectedPath: "/",
          actualPath: "/",
          passed: true,
          reason: "URL_MATCHED",
        },
        error: null,
      },
    });

    runtime.runAgent.mockResolvedValue({
      status: "completed",
      message: "Done",
      steps: 1,
      messages: [],
    });

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("passed");
    expect(result.error).toBeNull();
    expect(result.screenshotPath).toBe(expectedScreenshotPath);
    expect(path.isAbsolute(expectedScreenshotPath)).toBe(false);
  });

  it("should fail the scenario when a fill never worked, even though every check passed", async () => {
    const runtime = createRuntime();

    runtime.agentSteps.push({
      tool: "fill_input",
      arguments: { role: "textbox", name: "Text input", value: "Hello" },
      success: false,
      passed: null,
      error: 'No textbox named "Text input" was found',
    });

    runtime.toolCallResults.push({
      toolName: "assert_url",
      result: {
        success: true,
        data: {
          expectedPath: "/",
          actualPath: "/",
          passed: true,
          reason: "URL_MATCHED",
        },
        error: null,
      },
    });

    runtime.runAgent.mockResolvedValue({
      status: "completed",
      message: "Done",
      steps: 2,
      messages: [],
    });

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("failed");
    expect(result.error).toBe(
      'fill_input: No textbox named "Text input" was found',
    );
  });

  it("should pass the scenario when a failed click worked when it was tried again", async () => {
    const runtime = createRuntime();

    runtime.agentSteps.push(
      {
        tool: "click_element",
        arguments: { role: "button", name: "Close" },
        success: false,
        passed: null,
        error: '2 visible button elements named "Close" were found',
      },
      {
        tool: "click_element",
        arguments: { role: "button", name: "Close", occurrence: 2 },
        success: true,
        passed: null,
        error: null,
      },
    );

    runtime.toolCallResults.push({
      toolName: "assert_url",
      result: {
        success: true,
        data: {
          expectedPath: "/",
          actualPath: "/",
          passed: true,
          reason: "URL_MATCHED",
        },
        error: null,
      },
    });

    runtime.runAgent.mockResolvedValue({
      status: "completed",
      message: "Done",
      steps: 3,
      messages: [],
    });

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("passed");
    expect(result.error).toBeNull();
  });

  it("should save the steps and the summary of the agent", async () => {
    const runtime = createRuntime();

    const step: AgentStep = {
      tool: "assert_url",
      arguments: {
        expectedPath: "/",
      },
      success: true,
      passed: true,
      error: null,
    };

    runtime.agentSteps.push(step);

    runtime.runAgent.mockResolvedValue({
      status: "completed",
      message: "The home page opened at the expected address.",
      steps: 1,
      messages: [],
    });

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.agentSteps).toEqual([step]);
    expect(result.agentSummary).toBe(
      "The home page opened at the expected address.",
    );
  });

  it("should keep the steps and have no summary when the AI step fails", async () => {
    const runtime = createRuntime();

    const step: AgentStep = {
      tool: "click_element",
      arguments: {
        role: "button",
        name: "Login",
      },
      success: true,
      passed: null,
      error: null,
    };

    runtime.agentSteps.push(step);

    runtime.runAgent.mockRejectedValue(
      new Error("The AI service usage limit was reached. Try again later."),
    );

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("failed");
    expect(result.agentSteps).toEqual([step]);
    expect(result.agentSummary).toBeNull();
  });

  it("should keep the passed checks and mark the scenario as couldn't run when the AI service stops it", async () => {
    const runtime = createRuntime();

    runtime.toolCallResults.push({
      toolName: "assert_visible",
      result: {
        success: true,
        data: { role: "heading", name: "Checkboxes", passed: true },
        error: null,
      },
    });

    runtime.runAgent.mockRejectedValue(
      new AIServiceError(
        "The AI service usage limit was reached. Try again later.",
      ),
    );

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("error");
    expect(result.error).toBe(
      "The AI service usage limit was reached. Try again later.",
    );
    expect(result.assertions).toEqual([
      {
        name: "assert_visible",
        passed: true,
        message: JSON.stringify({
          role: "heading",
          name: "Checkboxes",
          passed: true,
        }),
      },
    ]);
  });

  it("should still mark the scenario as failed when a check failed before the AI service stopped it", async () => {
    const runtime = createRuntime();

    runtime.toolCallResults.push({
      toolName: "assert_visible",
      result: {
        success: true,
        data: { role: "button", name: "Sign up", passed: false },
        error: null,
      },
    });

    runtime.runAgent.mockRejectedValue(
      new AIServiceError(
        "The AI service usage limit was reached. Try again later.",
      ),
    );

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("failed");
    expect(result.assertions[0]?.passed).toBe(false);
  });

  it("should mark the scenario as failed when the error does not come from the AI service", async () => {
    const runtime = createRuntime();

    runtime.runAgent.mockRejectedValue(
      new Error("page.goto: net::ERR_CONNECTION_REFUSED"),
    );

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(result.status).toBe("failed");
    expect(result.error).toBe("page.goto: net::ERR_CONNECTION_REFUSED");
  });
});

describe("runAgentScenario when private addresses are not allowed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    env.ALLOW_PRIVATE_ADDRESSES = false;
  });

  afterEach(() => {
    env.ALLOW_PRIVATE_ADDRESSES = true;
  });

  it("should stop before the agent starts when the page ends on a private address", async () => {
    const runtime = {
      ...createRuntime(),
      page: {
        goto: vi.fn().mockResolvedValue(null),
        screenshot: vi.fn().mockResolvedValue(undefined),
        url: vi.fn().mockReturnValue("http://127.0.0.1/admin"),
      },
    };

    vi.mocked(createAgentRuntime).mockResolvedValue(
      runtime as unknown as AgentRuntime,
    );
    vi.mocked(isPublicUrl).mockResolvedValue(false);

    const result = await runAgentScenario(
      browser,
      configuration,
      scenario,
      testPlan,
      "run-1",
    );

    expect(isPublicUrl).toHaveBeenCalledWith("http://127.0.0.1/admin");
    expect(result.status).toBe("failed");
    expect(result.error).toBe(
      "The page led to a private or local address, so the test was stopped",
    );
    expect(runtime.runAgent).not.toHaveBeenCalled();
    expect(runtime.page.screenshot).not.toHaveBeenCalled();
    expect(result.screenshotPath).toBeNull();
  });
});
