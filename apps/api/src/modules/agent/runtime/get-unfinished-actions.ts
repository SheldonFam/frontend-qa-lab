import { isRecord } from "../utils/is-record.js";

import type { AgentStep } from "../../runs/types/scenario.types.js";

const ACTION_TOOLS = [
  "click_element",
  "fill_input",
  "set_checked",
  "select_option",
];

function getElementName(toolArguments: unknown): string | null {
  if (isRecord(toolArguments) && typeof toolArguments.name === "string") {
    return toolArguments.name;
  }

  return null;
}

// A failed click or fill still counts as done when a later try on the same element worked, for example after choosing which of 2 "Close" buttons to click
export function getUnfinishedActions(agentSteps: AgentStep[]): string[] {
  const unfinishedActions: string[] = [];

  for (const [index, agentStep] of agentSteps.entries()) {
    if (!ACTION_TOOLS.includes(agentStep.tool) || agentStep.success) {
      continue;
    }

    const elementName = getElementName(agentStep.arguments);
    const laterSteps = agentSteps.slice(index + 1);

    const workedLater = laterSteps.some(
      (laterStep) =>
        laterStep.tool === agentStep.tool &&
        laterStep.success &&
        getElementName(laterStep.arguments) === elementName,
    );

    if (workedLater) {
      continue;
    }

    const message = `${agentStep.tool}: ${agentStep.error}`;

    if (!unfinishedActions.includes(message)) {
      unfinishedActions.push(message);
    }
  }

  return unfinishedActions;
}
