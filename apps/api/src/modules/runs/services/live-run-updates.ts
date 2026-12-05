import { EventEmitter } from "node:events";

import type { CurrentScenario } from "../types/run.types.js";
import type { AgentStep } from "../types/scenario.types.js";

const runChanges = new EventEmitter();
const currentScenarios = new Map<string, CurrentScenario>();

export function notifyRunChanged(runId: string): void {
  runChanges.emit(runId);
}

export function onRunChanged(runId: string, listener: () => void): () => void {
  runChanges.on(runId, listener);

  return () => {
    runChanges.off(runId, listener);
  };
}

export function startCurrentScenario(runId: string, scenarioId: string): void {
  currentScenarios.set(runId, { scenarioId, agentSteps: [] });

  notifyRunChanged(runId);
}

export function addCurrentScenarioStep(
  runId: string,
  agentStep: AgentStep,
): void {
  const currentScenario = currentScenarios.get(runId);

  if (!currentScenario) {
    return;
  }

  currentScenario.agentSteps.push(agentStep);

  notifyRunChanged(runId);
}

export function clearCurrentScenario(runId: string): void {
  currentScenarios.delete(runId);
}

export function getCurrentScenario(runId: string): CurrentScenario | null {
  const currentScenario = currentScenarios.get(runId);

  if (!currentScenario) {
    return null;
  }

  return {
    scenarioId: currentScenario.scenarioId,
    agentSteps: [...currentScenario.agentSteps],
  };
}
