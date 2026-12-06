import { Router } from "express";

import {
  cancelRunController,
  createRunController,
  getAllRunsController,
  getRunController,
  rerunRunController,
} from "../controllers/run.controller.js";

import { streamRunEventsController } from "../controllers/run-events.controller.js";
import { getScenarioScreenshotController } from "../controllers/screenshot.controller.js";

const router = Router();

router.post("/", createRunController);
router.post("/:id/cancel", cancelRunController);
router.post("/:id/rerun", rerunRunController);
router.get("/:id/events", streamRunEventsController);

router.get(
  "/:id/scenarios/:scenarioId/screenshot",
  getScenarioScreenshotController,
);

router.get("/:id", getRunController);
router.get("/", getAllRunsController);

export default router;
