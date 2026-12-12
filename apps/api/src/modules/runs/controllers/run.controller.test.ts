import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

import {
  cancelRun,
  createRerun,
  createRun,
  executeRun,
  getRunSummaries,
  getRun,
} from "../services/run.service.js";

import {
  cancelRunController,
  createRunController,
  getAllRunsController,
  getRunController,
  rerunRunController,
} from "./run.controller.js";

import type { TestConfiguration } from "../schemas/test-configuration.schema.js";
import type { CreateRunInput } from "../schemas/create-run.schema.js";
import type { TestRun, TestRunSummary } from "../types/run.types.js";

import { env } from "../../../config/env.js";
import { isPublicUrl } from "../../../security/is-public-url.js";

// Mock Run Service
vi.mock("../services/run.service.js", () => ({
  cancelRun: vi.fn(),
  createRerun: vi.fn(),
  createRun: vi.fn(),
  executeRun: vi.fn(),
  getRunSummaries: vi.fn(),
  getRun: vi.fn(),
}));

vi.mock("../../../security/is-public-url.js", () => ({
  isPublicUrl: vi.fn(),
}));

// Mock Express Response
function createMockResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response;
}

describe("createRunController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 400 when configuration is invalid", () => {
    // 1. Prepare invalid input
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

    // 2. Create mock Request
    const req = {
      body: invalidInput,
    } as Request;

    // 3. Create mock Response
    const res = createMockResponse();

    // 4. Execute Controller
    createRunController(req, res, vi.fn());

    // 5. Verify HTTP status
    expect(res.status).toHaveBeenCalledWith(400);

    // 6. Verify error response
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: "VALIDATION_ERROR",
          message: "Invalid run input",
        }),
      }),
    );

    // 7. Verify Run Service was not called
    expect(createRun).not.toHaveBeenCalled();
    expect(executeRun).not.toHaveBeenCalled();
  });

  it("should return 202 and trigger run execution", () => {
    // 1. Prepare valid configuration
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

    // 2. Prepare CreateRunInput
    const input: CreateRunInput = {
      configuration,
      requirements: "Test login functionality",
    };

    // 3. Prepare mock TestRun
    const mockRun: TestRun = {
      id: "run-001",
      targetUrl: configuration.targetUrl,
      status: "queued",
      createdAt: new Date().toISOString(),
      startedAt: null,
      completedAt: null,
      scenarios: [],
      results: [],
      requirements: input.requirements,
      testPlan: null,
      error: null,
      rerunOf: null,
      browser: null,
    };

    // 4. Mock Service responses
    vi.mocked(createRun).mockReturnValue(mockRun);
    vi.mocked(executeRun).mockResolvedValue(undefined);

    // 5. Create mock Request and Response
    const req = {
      body: input,
    } as Request;

    const res = createMockResponse();

    // 6. Execute Controller
    createRunController(req, res, vi.fn());

    // 7. Verify createRun
    expect(createRun).toHaveBeenCalledWith(input);

    // 8. Verify HTTP response
    expect(res.status).toHaveBeenCalledWith(202);

    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: mockRun,
    });

    // 9. Verify background execution
    expect(executeRun).toHaveBeenCalledWith(mockRun.id, input, {
      signal: expect.any(AbortSignal),
    });
  });
});

describe("getRunController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 404 when run does not exist", () => {
    // 1. Mock getRun
    vi.mocked(getRun).mockReturnValue(undefined);

    // 2. Create mock Request
    const req = {
      params: {
        id: "invalid-id",
      },
    } as Request<{ id: string }>;

    // 3. Create mock Response
    const res = createMockResponse();

    // 4. Execute Controller
    getRunController(req, res, vi.fn());

    // 5. Verify getRun
    expect(getRun).toHaveBeenCalledWith("invalid-id");

    // 6. Verify HTTP status
    expect(res.status).toHaveBeenCalledWith(404);

    // 7. Verify error response
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: "RUN_NOT_FOUND",
          message: "Test run not found",
        }),
      }),
    );
  });

  it("should return 200 when run exists", () => {
    // 1. Prepare mock TestRun
    const mockRun: TestRun = {
      id: "run-001",
      targetUrl: "https://example.com",
      status: "completed",
      createdAt: new Date().toISOString(),
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      scenarios: [],
      results: [],
      requirements: "Test login functionality",
      testPlan: null,
      error: null,
      rerunOf: null,
      browser: null,
    };

    // 2. Mock getRun
    vi.mocked(getRun).mockReturnValue(mockRun);

    // 3. Create mock Request
    const req = {
      params: {
        id: "run-001",
      },
    } as Request<{ id: string }>;

    // 4. Create mock Response
    const res = createMockResponse();

    // 5. Execute Controller
    getRunController(req, res, vi.fn());

    // 6. Verify getRun
    expect(getRun).toHaveBeenCalledWith("run-001");

    // 7. Verify HTTP status
    expect(res.status).toHaveBeenCalledWith(200);

    // 8. Verify response
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: mockRun,
    });
  });
});

describe("getAllRunsController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 200 with the summary of every run", () => {
    const runSummaries: TestRunSummary[] = [
      {
        id: "run-001",
        targetUrl: "https://example.com",
        status: "completed",
        createdAt: new Date().toISOString(),
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        scenarios: [],
      },
    ];

    vi.mocked(getRunSummaries).mockReturnValue(runSummaries);

    const req = {} as Request;
    const res = createMockResponse();

    getAllRunsController(req, res, vi.fn());

    expect(getRunSummaries).toHaveBeenCalledOnce();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: runSummaries,
    });
  });
});

describe("createRunController scenario limit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function createInput(routeCount: number) {
    return {
      configuration: {
        targetUrl: "https://example.com",
        languages: ["en", "ms", "zh"],
        routes: Array.from(
          { length: routeCount },
          (_, index) => `/page-${index}`,
        ),
        viewports: [
          {
            name: "desktop",
            width: 1280,
            height: 720,
          },
          {
            name: "mobile",
            width: 390,
            height: 844,
          },
        ],
      },
      requirements: "Test login functionality",
    };
  }

  it("should return 400 when the run has more than 30 scenarios", () => {
    const routeCountForThirtySixScenarios = 6;

    const req = {
      body: createInput(routeCountForThirtySixScenarios),
    } as Request;

    const res = createMockResponse();

    createRunController(req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: "TOO_MANY_SCENARIOS",
        message: "A run can have at most 30 scenarios, but this one has 36",
      },
    });
    expect(createRun).not.toHaveBeenCalled();
    expect(executeRun).not.toHaveBeenCalled();
  });

  it("should accept a run with exactly 30 scenarios", () => {
    const routeCountForThirtyScenarios = 5;

    vi.mocked(createRun).mockReturnValue({ id: "run-1" } as TestRun);
    vi.mocked(executeRun).mockResolvedValue(undefined);

    const req = {
      body: createInput(routeCountForThirtyScenarios),
    } as Request;

    const res = createMockResponse();

    createRunController(req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(202);
    expect(createRun).toHaveBeenCalledTimes(1);
    expect(executeRun).toHaveBeenCalledTimes(1);
  });
});

describe("cancelRunController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function createMockRun(status: TestRun["status"]): TestRun {
    return {
      id: "run-001",
      targetUrl: "https://example.com",
      status,
      createdAt: "2026-11-22T08:00:00.000Z",
      startedAt: "2026-11-22T08:00:01.000Z",
      completedAt: null,
      scenarios: [],
      results: [],
      requirements: "Test login functionality",
      testPlan: null,
      error: null,
      rerunOf: null,
      browser: null,
    };
  }

  function createCancelRequest(id: string) {
    return {
      params: {
        id,
      },
    } as Request<{ id: string }>;
  }

  it("should return 404 when run does not exist", () => {
    vi.mocked(getRun).mockReturnValue(undefined);

    const res = createMockResponse();

    cancelRunController(createCancelRequest("invalid-id"), res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: "RUN_NOT_FOUND",
        }),
      }),
    );
    expect(cancelRun).not.toHaveBeenCalled();
  });

  it("should return 409 when the run is already finished", () => {
    vi.mocked(getRun).mockReturnValue(createMockRun("completed"));

    const res = createMockResponse();

    cancelRunController(createCancelRequest("run-001"), res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: "RUN_ALREADY_FINISHED",
        message: "This run is already completed and cannot be cancelled",
      },
    });
    expect(cancelRun).not.toHaveBeenCalled();
  });

  it("should return 200 with the cancelled run", () => {
    const runningRun = createMockRun("running");
    const cancelledRun: TestRun = {
      ...runningRun,
      status: "cancelled",
      completedAt: "2026-11-22T08:00:05.000Z",
    };

    vi.mocked(getRun).mockReturnValue(runningRun);
    vi.mocked(cancelRun).mockReturnValue(cancelledRun);

    const res = createMockResponse();

    cancelRunController(createCancelRequest("run-001"), res, vi.fn());

    expect(cancelRun).toHaveBeenCalledWith(runningRun);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: cancelledRun,
    });
  });
});

describe("createRunController when private addresses are not allowed", () => {
  const input: CreateRunInput = {
    configuration: {
      targetUrl: "http://localhost:3000",
      languages: ["en"],
      routes: ["/runs"],
      viewports: [{ name: "desktop", width: 1280, height: 720 }],
    },
    requirements: "Show me the saved runs",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    env.ALLOW_PRIVATE_ADDRESSES = false;
  });

  afterEach(() => {
    env.ALLOW_PRIVATE_ADDRESSES = true;
  });

  it("should return 400 when the target URL is not a public website", async () => {
    vi.mocked(isPublicUrl).mockResolvedValue(false);

    const res = createMockResponse();

    await createRunController({ body: input } as Request, res, vi.fn());

    expect(isPublicUrl).toHaveBeenCalledWith("http://localhost:3000");
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: "PRIVATE_ADDRESS_NOT_ALLOWED",
        message:
          "The target URL must be a public website. Private, local and unknown addresses are not allowed",
      },
    });
    expect(createRun).not.toHaveBeenCalled();
  });

  it("should create the run when the target URL is a public website", async () => {
    vi.mocked(isPublicUrl).mockResolvedValue(true);
    vi.mocked(createRun).mockReturnValue({ id: "run-002" } as TestRun);

    const res = createMockResponse();

    await createRunController({ body: input } as Request, res, vi.fn());

    expect(createRun).toHaveBeenCalledWith(input);
    expect(res.status).toHaveBeenCalledWith(202);
  });
});

describe("rerunRunController when private addresses are not allowed", () => {
  const sourceRun = {
    id: "run-001",
    targetUrl: "http://localhost:3000",
    status: "completed",
    scenarios: [],
  } as unknown as TestRun;

  beforeEach(() => {
    vi.clearAllMocks();
    env.ALLOW_PRIVATE_ADDRESSES = false;
  });

  afterEach(() => {
    env.ALLOW_PRIVATE_ADDRESSES = true;
  });

  it("should return 400 when the target URL is no longer a public website", async () => {
    vi.mocked(getRun).mockReturnValue(sourceRun);
    vi.mocked(isPublicUrl).mockResolvedValue(false);

    const res = createMockResponse();

    await rerunRunController(
      { params: { id: "run-001" }, body: { scope: "all" } } as Request<{
        id: string;
      }>,
      res,
      vi.fn(),
    );

    expect(isPublicUrl).toHaveBeenCalledWith("http://localhost:3000");
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: "PRIVATE_ADDRESS_NOT_ALLOWED",
        message:
          "The target URL must be a public website. Private, local and unknown addresses are not allowed",
      },
    });
    expect(createRerun).not.toHaveBeenCalled();
  });

  it("should create the re-run when the target URL is still a public website", async () => {
    vi.mocked(getRun).mockReturnValue(sourceRun);
    vi.mocked(isPublicUrl).mockResolvedValue(true);
    vi.mocked(createRerun).mockReturnValue({
      ...sourceRun,
      id: "run-002",
    });

    const res = createMockResponse();

    await rerunRunController(
      { params: { id: "run-001" }, body: { scope: "all" } } as Request<{
        id: string;
      }>,
      res,
      vi.fn(),
    );

    expect(createRerun).toHaveBeenCalledWith(sourceRun, "all");
    expect(res.status).toHaveBeenCalledWith(202);
  });
});

describe("rerunRunController with the failed scope", () => {
  function createSourceRun(statuses: TestRun["scenarios"][number]["status"][]) {
    return {
      id: "run-001",
      targetUrl: "https://example.com",
      status: "completed",
      scenarios: statuses.map((status, index) => ({
        id: `scenario-${index}`,
        language: "en",
        route: "/",
        viewport: { name: "desktop", width: 1280, height: 720 },
        status,
      })),
      results: [],
      requirements: null,
      testPlan: null,
    } as unknown as TestRun;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 409 when every scenario passed", async () => {
    vi.mocked(getRun).mockReturnValue(createSourceRun(["passed", "passed"]));

    const res = createMockResponse();

    await rerunRunController(
      { params: { id: "run-001" }, body: { scope: "failed" } } as Request<{
        id: string;
      }>,
      res,
      vi.fn(),
    );

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: "NO_FAILED_SCENARIOS",
        message:
          "This run has no failed or couldn't-run scenarios to run again",
      },
    });
    expect(createRerun).not.toHaveBeenCalled();
  });

  it("should create the re-run when a scenario couldn't run", async () => {
    const sourceRun = createSourceRun(["passed", "error"]);

    vi.mocked(getRun).mockReturnValue(sourceRun);
    vi.mocked(createRerun).mockReturnValue({
      ...sourceRun,
      id: "run-002",
      scenarios: [],
    });
    vi.mocked(executeRun).mockResolvedValue(undefined);

    const res = createMockResponse();

    await rerunRunController(
      { params: { id: "run-001" }, body: { scope: "failed" } } as Request<{
        id: string;
      }>,
      res,
      vi.fn(),
    );

    expect(createRerun).toHaveBeenCalledWith(sourceRun, "failed");
    expect(res.status).toHaveBeenCalledWith(202);
  });
});
