import type {
  ApiResponse,
  TestRun,
  TestRunSummary,
} from "@frontend-qa-lab/contracts";
import type { Request, RequestHandler } from "express";

import { env } from "../../../config/env.js";
import { isPublicUrl } from "../../../security/is-public-url.js";

import { createRunInputSchema } from "../schemas/create-run.schema.js";
import { rerunInputSchema } from "../schemas/rerun.schema.js";
import { MAX_SCENARIOS_PER_RUN } from "../schemas/test-configuration.schema.js";
import { addRunToQueue, stopRun } from "../services/run-queue.js";
import {
  cancelRun,
  createRerun,
  createRun,
  getRunSummaries,
  getRun,
} from "../services/run.service.js";
import { getRunConfiguration } from "../utils/get-run-configuration.js";
import { isRunFinished } from "../utils/run-status.js";
import { isFailedOrCouldNotRun } from "../utils/scenario-status.js";

const PRIVATE_ADDRESS_ERROR = {
  code: "PRIVATE_ADDRESS_NOT_ALLOWED",
  message:
    "The target URL must be a public website. Private, local and unknown addresses are not allowed",
};

type NoRouteParams = Request["params"];

export const createRunController: RequestHandler<
  NoRouteParams,
  ApiResponse<TestRun>
> = async (req, res) => {
  const result = createRunInputSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid run input",
        details: result.error.issues,
      },
    });

    return;
  }

  const { languages, routes, viewports } = result.data.configuration;
  const scenarioCount = languages.length * routes.length * viewports.length;

  if (scenarioCount > MAX_SCENARIOS_PER_RUN) {
    res.status(400).json({
      success: false,
      error: {
        code: "TOO_MANY_SCENARIOS",
        message: `A run can have at most ${MAX_SCENARIOS_PER_RUN} scenarios, but this one has ${scenarioCount}`,
      },
    });

    return;
  }

  if (
    !env.ALLOW_PRIVATE_ADDRESSES &&
    !(await isPublicUrl(result.data.configuration.targetUrl))
  ) {
    res.status(400).json({
      success: false,
      error: PRIVATE_ADDRESS_ERROR,
    });

    return;
  }

  const testRun = createRun(result.data);

  // Return HTTP 202 immediately
  res.status(202).json({
    success: true,
    data: testRun,
  });

  // Execute the Run in the background
  addRunToQueue(testRun.id, result.data);
};

export const rerunRunController: RequestHandler<
  { id: string },
  ApiResponse<TestRun>
> = async (req, res) => {
  const result = rerunInputSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid re-run input",
        details: result.error.issues,
      },
    });

    return;
  }

  const sourceRun = getRun(req.params.id);

  if (!sourceRun) {
    res.status(404).json({
      success: false,
      error: {
        code: "RUN_NOT_FOUND",
        message: "Test run not found",
      },
    });

    return;
  }

  if (!isRunFinished(sourceRun.status)) {
    res.status(409).json({
      success: false,
      error: {
        code: "RUN_NOT_FINISHED",
        message: `This run is still ${sourceRun.status}. Wait for it to finish before running it again`,
      },
    });

    return;
  }

  const hasFailedScenarios = sourceRun.scenarios.some((scenario) =>
    isFailedOrCouldNotRun(scenario.status),
  );

  if (result.data.scope === "failed" && !hasFailedScenarios) {
    res.status(409).json({
      success: false,
      error: {
        code: "NO_FAILED_SCENARIOS",
        message:
          "This run has no failed or couldn't-run scenarios to run again",
      },
    });

    return;
  }

  // The address was checked when the run was made, but what it points to can have changed since then
  if (
    !env.ALLOW_PRIVATE_ADDRESSES &&
    !(await isPublicUrl(sourceRun.targetUrl))
  ) {
    res.status(400).json({
      success: false,
      error: PRIVATE_ADDRESS_ERROR,
    });

    return;
  }

  const rerun = createRerun(sourceRun, result.data.scope);

  res.status(202).json({
    success: true,
    data: rerun,
  });

  addRunToQueue(rerun.id, {
    configuration: getRunConfiguration(rerun),
    requirements: rerun.requirements,
  });
};

export const getRunController: RequestHandler<
  { id: string },
  ApiResponse<TestRun>
> = (req, res) => {
  const testRun = getRun(req.params.id);

  if (!testRun) {
    return res.status(404).json({
      success: false,
      error: {
        code: "RUN_NOT_FOUND",
        message: "Test run not found",
      },
    });
  }

  return res.status(200).json({
    success: true,
    data: testRun,
  });
};

export const getAllRunsController: RequestHandler<
  NoRouteParams,
  ApiResponse<TestRunSummary[]>
> = (req, res) => {
  const runSummaries = getRunSummaries();

  return res.status(200).json({
    success: true,
    data: runSummaries,
  });
};

export const cancelRunController: RequestHandler<
  { id: string },
  ApiResponse<TestRun>
> = (req, res) => {
  const testRun = getRun(req.params.id);

  if (!testRun) {
    return res.status(404).json({
      success: false,
      error: {
        code: "RUN_NOT_FOUND",
        message: "Test run not found",
      },
    });
  }

  if (isRunFinished(testRun.status)) {
    return res.status(409).json({
      success: false,
      error: {
        code: "RUN_ALREADY_FINISHED",
        message: `This run is already ${testRun.status} and cannot be cancelled`,
      },
    });
  }

  const cancelledRun = cancelRun(testRun);

  stopRun(testRun.id);

  return res.status(200).json({
    success: true,
    data: cancelledRun,
  });
};
