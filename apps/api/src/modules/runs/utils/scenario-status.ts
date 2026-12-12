import type { ScenarioStatus } from "../types/scenario.types.js";

export function isFailedOrCouldNotRun(status: ScenarioStatus): boolean {
  return status === "failed" || status === "error";
}
