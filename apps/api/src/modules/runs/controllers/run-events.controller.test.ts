import { EventEmitter } from "node:events";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";

import { notifyRunChanged } from "../services/live-run-updates.js";
import { getRun, getRunUpdate } from "../services/run.service.js";
import type { RunStatus, TestRun } from "../types/run.types.js";

import { streamRunEventsController } from "./run-events.controller.js";

vi.mock("../services/run.service.js", () => ({
  getRun: vi.fn(),
  getRunUpdate: vi.fn(),
}));

type MockResponse = EventEmitter & {
  status: ReturnType<typeof vi.fn>;
  json: ReturnType<typeof vi.fn>;
  set: ReturnType<typeof vi.fn>;
  write: ReturnType<typeof vi.fn>;
  end: ReturnType<typeof vi.fn>;
};

function createMockResponse(): MockResponse {
  const response = new EventEmitter() as MockResponse;

  response.status = vi.fn().mockReturnValue(response);
  response.json = vi.fn().mockReturnValue(response);
  response.set = vi.fn().mockReturnValue(response);
  response.write = vi.fn().mockReturnValue(true);
  response.end = vi.fn().mockReturnValue(response);

  return response;
}

function createTestRun(runId: string, status: RunStatus): TestRun {
  return {
    id: runId,
    targetUrl: "https://example.com",
    status,
    createdAt: new Date().toISOString(),
    startedAt: null,
    completedAt: null,
    scenarios: [],
    results: [],
    requirements: "Test the home page",
    testPlan: null,
    error: null,
    rerunOf: null,
    browser: null,
  };
}

function mockRunWithStatus(runId: string, status: RunStatus): void {
  const testRun = createTestRun(runId, status);

  vi.mocked(getRun).mockReturnValue(testRun);
  vi.mocked(getRunUpdate).mockReturnValue({
    run: testRun,
    currentScenario: null,
  });
}

function streamRunEvents(runId: string, response: MockResponse): void {
  const request = { params: { id: runId } } as unknown as Request<{
    id: string;
  }>;

  streamRunEventsController(request, response as unknown as Response, vi.fn());
}

describe("streamRunEventsController", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should return 404 when the run does not exist", () => {
    const response = createMockResponse();

    vi.mocked(getRun).mockReturnValue(undefined);

    streamRunEvents("missing-run", response);

    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: "RUN_NOT_FOUND",
        message: "Test run not found",
      },
    });
    expect(response.write).not.toHaveBeenCalled();
  });

  it("should send the run at once and again after each change", () => {
    const response = createMockResponse();

    mockRunWithStatus("run-live", "running");
    streamRunEvents("run-live", response);
    notifyRunChanged("run-live");

    expect(response.set).toHaveBeenCalledWith({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
    });
    expect(response.write).toHaveBeenCalledTimes(2);
    expect(response.write).toHaveBeenLastCalledWith(
      `data: ${JSON.stringify(getRunUpdate("run-live"))}\n\n`,
    );
    expect(response.end).not.toHaveBeenCalled();

    response.emit("close");
  });

  it("should stop sending after the browser closes the connection", () => {
    const response = createMockResponse();

    mockRunWithStatus("run-closed", "running");
    streamRunEvents("run-closed", response);

    response.emit("close");
    notifyRunChanged("run-closed");

    expect(response.write).toHaveBeenCalledTimes(1);
  });

  it("should end the stream and stop sending once the run is finished", () => {
    const response = createMockResponse();

    mockRunWithStatus("run-finished", "completed");
    streamRunEvents("run-finished", response);
    notifyRunChanged("run-finished");

    expect(response.write).toHaveBeenCalledTimes(1);
    expect(response.end).toHaveBeenCalledTimes(1);
  });
});
