import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { Server } from "node:http";
import type { Browser } from "playwright";

import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import app from "../src/app.js";
import { auth } from "../src/auth/auth.js";
import { env } from "../src/config/env.js";

import {
  getBrowserName,
  launchBrowser,
} from "../src/browser/browser-manager.js";
import { runAgentScenario } from "../src/modules/agent/runtime/agent-scenario-runner.js";
import { runRepository } from "../src/modules/runs/repositories/run.repository.js";
import type {
  RunUpdate,
  TestRun,
} from "../src/modules/runs/types/run.types.js";
import type {
  AgentStep,
  ScenarioResult,
} from "../src/modules/runs/types/scenario.types.js";

// Mock Browser Manager
vi.mock("../src/browser/browser-manager.js", () => ({
  launchBrowser: vi.fn(),
  getBrowserName: vi.fn(),
}));

// Mock Agent Scenario Runner
vi.mock("../src/modules/agent/runtime/agent-scenario-runner.js", () => ({
  runAgentScenario: vi.fn(),
}));

const TEST_USER_EMAIL = "runs-tester@example.com";
const TEST_USER_PASSWORD = "runs-tester-password-123";

describe("Runs API Integration", () => {
  let server: Server;
  let baseUrl: string;
  let signedInCookie: string;

  function fetchSignedIn(
    url: string,
    options: RequestInit = {},
  ): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set("cookie", signedInCookie);

    return fetch(url, { ...options, headers });
  }

  function createTestRun(runId: string): TestRun {
    return {
      id: runId,
      targetUrl: "https://example.com",
      status: "completed",
      createdAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      scenarios: [
        {
          id: "scenario-1",
          language: "en",
          route: "/",
          viewport: {
            name: "desktop",
            width: 1280,
            height: 720,
          },
          status: "pending",
        },
      ],
      results: [],
      requirements: "Test screenshot API",
      testPlan: null,
      error: null,
      rerunOf: null,
      browser: null,
    };
  }

  function createScreenshotResult(
    scenarioId: string,
    screenshotPath: string | null,
  ): ScenarioResult {
    return {
      scenarioId,
      status: "passed",
      url: "https://example.com",
      title: "Example Domain",
      consoleErrors: [],
      pageErrors: [],
      failedRequests: [],
      buttons: [],
      inputs: [],
      error: null,
      assertions: [],
      agentSteps: [],
      agentSummary: null,
      failureAnalysis: null,
      screenshotPath,
    };
  }

  function createRunUpdateReader(response: Response): {
    readNextRunUpdate: () => Promise<RunUpdate | null>;
  } {
    if (!response.body) {
      throw new Error("The response has no body");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let receivedText = "";

    async function readNextRunUpdate(): Promise<RunUpdate | null> {
      while (!receivedText.includes("\n\n")) {
        const { done, value } = await reader.read();

        if (done) {
          return null;
        }

        receivedText += decoder.decode(value, { stream: true });
      }

      const messageEnd = receivedText.indexOf("\n\n");
      const message = receivedText.slice(0, messageEnd);

      receivedText = receivedText.slice(messageEnd + 2);

      return JSON.parse(message.replace("data: ", "")) as RunUpdate;
    }

    return { readNextRunUpdate };
  }

  beforeAll(async () => {
    server = app.listen(0);

    await new Promise<void>((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Unable to get server address");
    }

    baseUrl = `http://127.0.0.1:${address.port}`;

    await auth.api.createUser({
      body: {
        email: TEST_USER_EMAIL,
        password: TEST_USER_PASSWORD,
        name: "Runs Tester",
      },
    });

    const signInResponse = await fetch(`${baseUrl}/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: env.FRONTEND_URL,
      },
      body: JSON.stringify({
        email: TEST_USER_EMAIL,
        password: TEST_USER_PASSWORD,
      }),
    });

    signedInCookie = signInResponse.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  });

  beforeEach(() => {
    runRepository.clear();
    vi.resetAllMocks();
    vi.mocked(getBrowserName).mockReturnValue("chromium 145.0.0.0");
  });

  it("should return 400 when configuration is invalid", async () => {
    const invalidInput = {
      configuration: {
        targetUrl: "invalid-url",
        languages: ["en"],
        routes: ["/"],
        viewports: [
          {
            name: "desktop",
            width: 1280,
            height: 720,
          },
        ],
      },
      requirements: "Test login functionality",
    };

    const response = await fetchSignedIn(`${baseUrl}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(invalidInput),
    });

    const body = await response.json();

    expect(response.status).toBe(400);

    expect(body).toMatchObject({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid run input",
      },
    });

    expect(launchBrowser).not.toHaveBeenCalled();
    expect(runAgentScenario).not.toHaveBeenCalled();
    expect(runRepository.findAllSummaries()).toHaveLength(0);
  });

  it("should fill the language marker of a route for each scenario", async () => {
    const browser = {
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as Browser;

    vi.mocked(launchBrowser).mockResolvedValue(browser);
    vi.mocked(runAgentScenario).mockImplementation(
      async (_browser, _config, scenario) =>
        createScreenshotResult(scenario.id, null),
    );

    const response = await fetchSignedIn(`${baseUrl}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        configuration: {
          targetUrl: "https://example.com",
          languages: ["en", "ms"],
          routes: ["/?lang={language}"],
          viewports: [
            {
              name: "desktop",
              width: 1280,
              height: 720,
            },
          ],
        },
        requirements: "Test the home page in both languages",
      }),
    });

    const body = await response.json();

    expect(response.status).toBe(202);

    const languagesAndRoutes = body.data.scenarios.map(
      (scenario: { language: string; route: string }) =>
        `${scenario.language} ${scenario.route}`,
    );

    expect(languagesAndRoutes).toEqual(["en /?lang=en", "ms /?lang=ms"]);

    await vi.waitFor(() => {
      expect(runRepository.findById(body.data.id)?.status).toBe("completed");
    });
  });

  it("should return 400 when a route leaves the target website after the language is filled in", async () => {
    const response = await fetchSignedIn(`${baseUrl}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        configuration: {
          targetUrl: "https://example.com",
          languages: ["/other-site.test"],
          routes: ["/{language}/login"],
          viewports: [
            {
              name: "desktop",
              width: 1280,
              height: 720,
            },
          ],
        },
        requirements: "Test login functionality",
      }),
    });

    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(runRepository.findAllSummaries()).toHaveLength(0);
  });

  it("should create a run and execute it in the background", async () => {
    const configuration = {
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

    const input = {
      configuration,
      requirements: "Test login functionality",
    };

    const browser = {
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as Browser;

    vi.mocked(launchBrowser).mockResolvedValue(browser);

    vi.mocked(runAgentScenario).mockImplementation(
      async (_browser, config, scenario) => ({
        scenarioId: scenario.id,
        status: "passed",
        url: new URL(scenario.route, config.targetUrl).toString(),
        title: "Example Domain",
        error: null,
        inputs: [],
        buttons: [],
        consoleErrors: [],
        pageErrors: [],
        failedRequests: [],
        assertions: [
          {
            name: "assert_visible",
            passed: true,
            message: "Login button is visible",
          },
        ],
        agentSteps: [],
        agentSummary: null,
        failureAnalysis: null,
        screenshotPath: null,
      }),
    );

    const response = await fetchSignedIn(`${baseUrl}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
    });

    const body = await response.json();

    expect(response.status).toBe(202);

    expect(body).toMatchObject({
      success: true,
      data: {
        status: "queued",
        targetUrl: configuration.targetUrl,
        requirements: input.requirements,
        testPlan: null,
        error: null,
      },
    });

    const runId = body.data.id;

    await vi.waitFor(() => {
      expect(runRepository.findById(runId)?.status).toBe("completed");
    });

    const getResponse = await fetchSignedIn(`${baseUrl}/runs/${runId}`);
    const getBody = await getResponse.json();

    expect(getResponse.status).toBe(200);

    expect(getBody.data.status).toBe("completed");
    expect(getBody.data.requirements).toBe(input.requirements);

    expect(getBody.data.testPlan).not.toBeNull();
    expect(getBody.data.testPlan.name).toBe("Sample plan (mock planner)");

    expect(getBody.data.results).toHaveLength(1);
    expect(getBody.data.results[0].status).toBe("passed");

    expect(launchBrowser).toHaveBeenCalledOnce();
    expect(runAgentScenario).toHaveBeenCalledOnce();
    expect(browser.close).toHaveBeenCalledOnce();
  });

  it("should keep a second run queued until the first run is finished", async () => {
    const input = {
      configuration: {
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
      },
      requirements: "Test login functionality",
    };

    const browser = {
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as Browser;

    vi.mocked(launchBrowser).mockResolvedValue(browser);

    let finishFirstScenario: () => void = () => {};

    const firstScenarioIsFinished = new Promise<void>((resolve) => {
      finishFirstScenario = resolve;
    });

    vi.mocked(runAgentScenario)
      .mockImplementationOnce(async (_browser, _config, scenario) => {
        await firstScenarioIsFinished;

        return createScreenshotResult(scenario.id, null);
      })
      .mockImplementation(async (_browser, _config, scenario) =>
        createScreenshotResult(scenario.id, null),
      );

    async function startRun(): Promise<string> {
      const response = await fetchSignedIn(`${baseUrl}/runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      });

      const body = await response.json();

      expect(response.status).toBe(202);

      return body.data.id;
    }

    const firstRunId = await startRun();
    const secondRunId = await startRun();

    await vi.waitFor(() => {
      expect(runRepository.findById(firstRunId)?.status).toBe("running");
    });

    expect(runRepository.findById(secondRunId)?.status).toBe("queued");
    expect(runAgentScenario).toHaveBeenCalledTimes(1);

    finishFirstScenario();

    await vi.waitFor(() => {
      expect(runRepository.findById(firstRunId)?.status).toBe("completed");
      expect(runRepository.findById(secondRunId)?.status).toBe("completed");
    });

    expect(runAgentScenario).toHaveBeenCalledTimes(2);
  });

  function createFinishedRunWithFailure(): TestRun {
    const viewport = { name: "desktop", width: 1280, height: 720 };

    return {
      id: "source-run",
      targetUrl: "https://example.com",
      status: "completed",
      createdAt: "2026-12-06T06:30:00.000Z",
      startedAt: "2026-12-06T06:30:00.000Z",
      completedAt: "2026-12-06T06:35:00.000Z",
      scenarios: [
        {
          id: "source-home",
          language: "en",
          route: "/",
          viewport,
          status: "passed",
        },
        {
          id: "source-about",
          language: "en",
          route: "/about",
          viewport,
          status: "passed",
        },
        {
          id: "source-pricing",
          language: "en",
          route: "/pricing",
          viewport,
          status: "failed",
        },
      ],
      results: [],
      requirements: "Check that every page shows its heading",
      testPlan: {
        id: "source-plan",
        name: "Source plan",
        description: "The plan of the first run",
        steps: [
          { id: "step-1", action: "assert_visible", target: "header" },
          { id: "step-2", action: "navigate", target: "/about" },
          { id: "step-3", action: "navigate", target: "/login" },
          {
            id: "step-4",
            action: "assert_text",
            target: "h1",
            expectedResult: "Pricing plans",
            scope: { routes: ["/pricing"] },
          },
          {
            id: "step-5",
            action: "assert_text",
            target: "h1",
            expectedResult: "About us",
            scope: { routes: ["/about"] },
          },
        ],
      },
      error: null,
      rerunOf: null,
      browser: null,
    };
  }

  function mockBrowserAndPassingScenarios(): void {
    const browser = {
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as Browser;

    vi.mocked(launchBrowser).mockResolvedValue(browser);

    vi.mocked(runAgentScenario).mockImplementation(
      async (_browser, _config, scenario) =>
        createScreenshotResult(scenario.id, null),
    );
  }

  function postRerun(runId: string, body: unknown): Promise<Response> {
    return fetchSignedIn(`${baseUrl}/runs/${runId}/rerun`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }

  it("should run every scenario of a finished run again with a new plan", async () => {
    const sourceRun = runRepository.create(createFinishedRunWithFailure());
    mockBrowserAndPassingScenarios();

    const response = await postRerun(sourceRun.id, { scope: "all" });
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body.data).toMatchObject({
      status: "queued",
      targetUrl: sourceRun.targetUrl,
      requirements: sourceRun.requirements,
      testPlan: null,
      rerunOf: {
        runId: sourceRun.id,
        createdAt: sourceRun.createdAt,
        scope: "all",
      },
    });

    const rerunScenarios: TestRun["scenarios"] = body.data.scenarios;

    expect(rerunScenarios.map((scenario) => scenario.route)).toEqual([
      "/",
      "/about",
      "/pricing",
    ]);
    expect(
      rerunScenarios.every((scenario) => scenario.status === "pending"),
    ).toBe(true);
    expect(
      rerunScenarios.some((scenario) => scenario.id.startsWith("source-")),
    ).toBe(false);

    await vi.waitFor(() => {
      expect(runRepository.findById(body.data.id)?.status).toBe("completed");
    });

    expect(runRepository.findById(body.data.id)?.testPlan?.name).toBe(
      "Sample plan (mock planner)",
    );
    expect(runRepository.findById(body.data.id)?.browser).toBe(
      "chromium 145.0.0.0",
    );
    expect(runAgentScenario).toHaveBeenCalledTimes(3);
    expect(runRepository.findById(sourceRun.id)).toEqual(sourceRun);
  });

  it("should run only the failed scenarios again with the same checks as before", async () => {
    const sourceRun = runRepository.create(createFinishedRunWithFailure());
    mockBrowserAndPassingScenarios();

    const response = await postRerun(sourceRun.id, { scope: "failed" });
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body.data.rerunOf.scope).toBe("failed");
    expect(
      body.data.scenarios.map(
        (scenario: TestRun["scenarios"][number]) => scenario.route,
      ),
    ).toEqual(["/pricing"]);

    await vi.waitFor(() => {
      expect(runRepository.findById(body.data.id)?.status).toBe("completed");
    });

    expect(runRepository.findById(body.data.id)?.testPlan?.id).toBe(
      "source-plan",
    );

    const scenarioTestPlan = vi.mocked(runAgentScenario).mock.calls[0][3];

    // The first run gave /pricing these steps: the step to /about was left out because /about had its own scenario
    expect(scenarioTestPlan.steps.map((step) => step.id)).toEqual([
      "step-1",
      "step-3",
      "step-4",
    ]);
  });

  it("should show where a re-run came from when reading it back", async () => {
    const sourceRun = runRepository.create(createFinishedRunWithFailure());
    mockBrowserAndPassingScenarios();

    const response = await postRerun(sourceRun.id, { scope: "failed" });
    const rerunId = (await response.json()).data.id;

    await vi.waitFor(() => {
      expect(runRepository.findById(rerunId)?.status).toBe("completed");
    });

    const getBody = await (
      await fetchSignedIn(`${baseUrl}/runs/${rerunId}`)
    ).json();

    expect(getBody.data.rerunOf).toEqual({
      runId: sourceRun.id,
      createdAt: sourceRun.createdAt,
      scope: "failed",
    });
  });

  it("should list runs with only what the runs page shows", async () => {
    runRepository.create(createTestRun("list-run-001"));

    const listBody = await (await fetchSignedIn(`${baseUrl}/runs`)).json();

    expect(listBody.data).toHaveLength(1);
    expect(Object.keys(listBody.data[0]).sort()).toEqual([
      "completedAt",
      "createdAt",
      "id",
      "scenarios",
      "startedAt",
      "status",
      "targetUrl",
    ]);
    expect(listBody.data[0].id).toBe("list-run-001");
  });

  it("should return 404 when running a run that does not exist again", async () => {
    const response = await postRerun("missing-run", { scope: "all" });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("RUN_NOT_FOUND");
  });

  it("should return 409 when the run has not finished yet", async () => {
    const sourceRun = runRepository.create({
      ...createFinishedRunWithFailure(),
      status: "running",
      completedAt: null,
    });

    const response = await postRerun(sourceRun.id, { scope: "all" });
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("RUN_NOT_FINISHED");
    expect(runRepository.findAllSummaries()).toHaveLength(1);
  });

  it("should return 409 when only failed scenarios are asked for but none failed", async () => {
    const sourceRun = createFinishedRunWithFailure();

    runRepository.create({
      ...sourceRun,
      scenarios: sourceRun.scenarios.map((scenario) => ({
        ...scenario,
        status: "passed",
      })),
    });

    const response = await postRerun(sourceRun.id, { scope: "failed" });
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("NO_FAILED_SCENARIOS");
    expect(runRepository.findAllSummaries()).toHaveLength(1);
  });

  it("should return 400 when the re-run scope is missing or unknown", async () => {
    const sourceRun = runRepository.create(createFinishedRunWithFailure());

    for (const body of [{}, { scope: "some" }, { scope: "all", extra: true }]) {
      const response = await postRerun(sourceRun.id, body);
      const responseBody = await response.json();

      expect(response.status).toBe(400);
      expect(responseBody.error.code).toBe("VALIDATION_ERROR");
    }

    expect(runRepository.findAllSummaries()).toHaveLength(1);
  });

  it("should return 404 when cancelling a run that does not exist", async () => {
    const response = await fetchSignedIn(
      `${baseUrl}/runs/non-existent-run/cancel`,
      {
        method: "POST",
      },
    );

    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("RUN_NOT_FOUND");
  });

  it("should return 409 when cancelling a run that is already finished", async () => {
    const runId = `cancel-test-${Date.now()}`;

    runRepository.create(createTestRun(runId));

    const response = await fetchSignedIn(`${baseUrl}/runs/${runId}/cancel`, {
      method: "POST",
    });

    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error.code).toBe("RUN_ALREADY_FINISHED");
    expect(runRepository.findById(runId)?.status).toBe("completed");
  });

  it("should cancel a waiting run and a running run", async () => {
    const input = {
      configuration: {
        targetUrl: "https://example.com",
        languages: ["en"],
        routes: ["/login", "/dashboard"],
        viewports: [
          {
            name: "desktop",
            width: 1280,
            height: 720,
          },
        ],
      },
      requirements: "Test login and dashboard functionality",
    };

    const browser = {
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as Browser;

    vi.mocked(launchBrowser).mockResolvedValue(browser);

    let finishFirstScenario: () => void = () => {};

    const firstScenarioIsFinished = new Promise<void>((resolve) => {
      finishFirstScenario = resolve;
    });

    vi.mocked(runAgentScenario).mockImplementation(
      async (_browser, _config, scenario) => {
        await firstScenarioIsFinished;

        return createScreenshotResult(scenario.id, null);
      },
    );

    async function startRun(): Promise<string> {
      const response = await fetchSignedIn(`${baseUrl}/runs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(input),
      });

      const body = await response.json();

      return body.data.id;
    }

    async function cancelRun(runId: string): Promise<Response> {
      return fetchSignedIn(`${baseUrl}/runs/${runId}/cancel`, {
        method: "POST",
      });
    }

    const runningRunId = await startRun();
    const waitingRunId = await startRun();

    await vi.waitFor(() => {
      expect(runRepository.findById(runningRunId)?.status).toBe("running");
      expect(runAgentScenario).toHaveBeenCalledTimes(1);
    });

    const waitingResponse = await cancelRun(waitingRunId);
    const waitingBody = await waitingResponse.json();

    expect(waitingResponse.status).toBe(200);
    expect(waitingBody.data.status).toBe("cancelled");
    expect(waitingBody.data.startedAt).toBeNull();
    expect(waitingBody.data.completedAt).not.toBeNull();

    const runningResponse = await cancelRun(runningRunId);
    const runningBody = await runningResponse.json();

    expect(runningResponse.status).toBe(200);
    expect(runningBody.data.status).toBe("cancelled");

    const secondCancelResponse = await cancelRun(runningRunId);

    expect(secondCancelResponse.status).toBe(409);

    finishFirstScenario();

    await vi.waitFor(() => {
      expect(browser.close).toHaveBeenCalledOnce();
    });

    const cancelledRunningRun = runRepository.findById(runningRunId);
    const cancelledWaitingRun = runRepository.findById(waitingRunId);

    expect(cancelledRunningRun?.status).toBe("cancelled");
    expect(cancelledRunningRun?.results).toEqual([]);
    expect(cancelledWaitingRun?.status).toBe("cancelled");
    expect(cancelledWaitingRun?.testPlan).toBeNull();

    expect(runAgentScenario).toHaveBeenCalledTimes(1);
    expect(launchBrowser).toHaveBeenCalledTimes(1);
  });

  it("should return 404 when following a run that does not exist", async () => {
    const response = await fetchSignedIn(
      `${baseUrl}/runs/non-existent-run/events`,
    );
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("RUN_NOT_FOUND");
  });

  it("should send a finished run once and then end the stream", async () => {
    const runId = `events-test-${Date.now()}`;
    const testRun = createTestRun(runId);

    runRepository.create(testRun);

    const response = await fetchSignedIn(`${baseUrl}/runs/${runId}/events`);
    const streamText = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(streamText).toBe(
      `data: ${JSON.stringify({ run: testRun, currentScenario: null })}\n\n`,
    );
  });

  it("should stream the steps of the running scenario and the run until it finishes", async () => {
    const agentStep: AgentStep = {
      tool: "inspect_page",
      arguments: {},
      success: true,
      passed: null,
      error: null,
    };

    const browser = {
      close: vi.fn().mockResolvedValue(undefined),
    } as unknown as Browser;

    vi.mocked(launchBrowser).mockResolvedValue(browser);

    let finishScenario: () => void = () => {};

    const scenarioCanFinish = new Promise<void>((resolve) => {
      finishScenario = resolve;
    });

    vi.mocked(runAgentScenario).mockImplementation(
      async (
        _browser,
        _config,
        scenario,
        _testPlan,
        _runId,
        _agentClient,
        onAgentStep,
      ) => {
        onAgentStep?.(agentStep);
        await scenarioCanFinish;

        return createScreenshotResult(scenario.id, null);
      },
    );

    const startResponse = await fetchSignedIn(`${baseUrl}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        configuration: {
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
        },
        requirements: "Test the home page",
      }),
    });
    const startBody = await startResponse.json();
    const runId: string = startBody.data.id;
    const scenarioId: string = startBody.data.scenarios[0].id;

    await vi.waitFor(() => {
      expect(runAgentScenario).toHaveBeenCalledOnce();
    });

    const response = await fetchSignedIn(`${baseUrl}/runs/${runId}/events`);
    const { readNextRunUpdate } = createRunUpdateReader(response);

    expect(await readNextRunUpdate()).toMatchObject({
      run: { status: "running", results: [] },
      currentScenario: { scenarioId, agentSteps: [agentStep] },
    });

    finishScenario();

    const laterRunUpdates: RunUpdate[] = [];
    let nextRunUpdate = await readNextRunUpdate();

    while (nextRunUpdate) {
      laterRunUpdates.push(nextRunUpdate);
      nextRunUpdate = await readNextRunUpdate();
    }

    expect(
      laterRunUpdates.map((runUpdate) => [
        runUpdate.run.status,
        runUpdate.run.results.length,
        runUpdate.currentScenario,
      ]),
    ).toEqual([
      ["running", 1, null],
      ["completed", 1, null],
    ]);
  });

  it("should return a screenshot when it exists", async () => {
    const runId = `screenshot-test-${Date.now()}`;
    const scenarioId = "scenario-1";

    const screenshotPath = path.join(
      process.cwd(),
      "screenshots",
      runId,
      `${scenarioId}.png`,
    );

    // Minimal PNG signature for testing the file response
    const screenshotBuffer = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

    await mkdir(path.dirname(screenshotPath), { recursive: true });
    await writeFile(screenshotPath, screenshotBuffer);

    try {
      runRepository.create(createTestRun(runId));
      runRepository.addScenarioResult(
        runId,
        createScreenshotResult(scenarioId, screenshotPath),
      );

      const response = await fetchSignedIn(
        `${baseUrl}/runs/${runId}/scenarios/${scenarioId}/screenshot`,
      );

      const responseBuffer = Buffer.from(await response.arrayBuffer());

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("image/png");
      expect(responseBuffer).toEqual(screenshotBuffer);
    } finally {
      await rm(path.dirname(screenshotPath), {
        recursive: true,
        force: true,
      });
    }
  });

  it("should return 404 when run does not exist", async () => {
    const response = await fetchSignedIn(
      `${baseUrl}/runs/non-existent-run/scenarios/scenario-1/screenshot`,
    );

    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("RUN_NOT_FOUND");
  });

  it("should return 404 when scenario result does not exist", async () => {
    const runId = `screenshot-test-${Date.now()}`;

    runRepository.create(createTestRun(runId));

    const response = await fetchSignedIn(
      `${baseUrl}/runs/${runId}/scenarios/non-existent-scenario/screenshot`,
    );

    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("SCENARIO_RESULT_NOT_FOUND");
  });

  it("should return 404 when scenario has no screenshot", async () => {
    const runId = `screenshot-test-${Date.now()}`;
    const scenarioId = "scenario-1";

    runRepository.create(createTestRun(runId));
    runRepository.addScenarioResult(
      runId,
      createScreenshotResult(scenarioId, null),
    );

    const response = await fetchSignedIn(
      `${baseUrl}/runs/${runId}/scenarios/${scenarioId}/screenshot`,
    );

    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("SCREENSHOT_NOT_FOUND");
  });

  it("should return 400 when the request body is not valid JSON", async () => {
    const response = await fetchSignedIn(`${baseUrl}/runs`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: "{ not json",
    });

    const body = await response.json();

    expect(response.status).toBe(400);

    expect(body).toEqual({
      success: false,
      error: {
        code: "INVALID_JSON",
        message: "Request body is not valid JSON",
      },
    });
  });

  it.each([
    { label: "list runs", method: "GET", path: "/runs" },
    { label: "start a run", method: "POST", path: "/runs" },
    { label: "see a run", method: "GET", path: "/runs/any-run" },
    { label: "cancel a run", method: "POST", path: "/runs/any-run/cancel" },
    { label: "run a run again", method: "POST", path: "/runs/any-run/rerun" },
    { label: "follow a run live", method: "GET", path: "/runs/any-run/events" },
    {
      label: "see a screenshot",
      method: "GET",
      path: "/runs/any-run/scenarios/any-scenario/screenshot",
    },
  ])("should refuse to $label when not signed in", async ({ method, path }) => {
    const response = await fetch(`${baseUrl}${path}`, { method });
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({
      success: false,
      error: {
        code: "NOT_SIGNED_IN",
        message: "Sign in to continue",
      },
    });
  });

  it("should keep the health check open when not signed in", async () => {
    const response = await fetch(`${baseUrl}/health`);

    expect(response.status).toBe(200);
  });
});
