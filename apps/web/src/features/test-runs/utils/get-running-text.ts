import type { ApiAgentStep } from "../../../types/api";

export function getRunningText(agentSteps: ApiAgentStep[]): string {
  const lastStep = agentSteps.at(-1);

  if (!lastStep) {
    return "Starting...";
  }

  return `Step ${agentSteps.length}: ${lastStep.tool}`;
}
