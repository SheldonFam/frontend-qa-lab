import type { ApiErrorResponse } from "@frontend-qa-lab/contracts";
import type { RequestHandler } from "express";

import { onRunChanged } from "../services/live-run-updates.js";
import { getRun, getRunUpdate } from "../services/run.service.js";
import { isRunFinished } from "../utils/run-status.js";

export const streamRunEventsController: RequestHandler<
  { id: string },
  ApiErrorResponse
> = (req, res) => {
  const runId = req.params.id;

  if (!getRun(runId)) {
    res.status(404).json({
      success: false,
      error: {
        code: "RUN_NOT_FOUND",
        message: "Test run not found",
      },
    });
    return;
  }

  res.status(200).set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
  });

  function sendRunUpdate(): void {
    const runUpdate = getRunUpdate(runId);

    if (!runUpdate) {
      stopListening();
      res.end();
      return;
    }

    res.write(`data: ${JSON.stringify(runUpdate)}\n\n`);

    if (isRunFinished(runUpdate.run.status)) {
      stopListening();
      res.end();
    }
  }

  const stopListening = onRunChanged(runId, sendRunUpdate);

  res.on("close", stopListening);

  sendRunUpdate();
};
