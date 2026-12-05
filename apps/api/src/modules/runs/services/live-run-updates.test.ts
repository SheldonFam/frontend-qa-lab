import { afterEach, describe, expect, it, vi } from "vitest";

import type { AgentStep } from "../types/scenario.types.js";

import {
  addCurrentScenarioStep,
  clearCurrentScenario,
  getCurrentScenario,
  notifyRunChanged,
  onRunChanged,
  startCurrentScenario,
} from "./live-run-updates.js";

const agentStep: AgentStep = {
  tool: "inspect_page",
  arguments: {},
  success: true,
  passed: null,
  error: null,
};

describe("live run updates", () => {
  afterEach(() => {
    clearCurrentScenario("run-1");
  });

  it("should tell listeners of the changed run only", () => {
    const runOneListener = vi.fn();
    const runTwoListener = vi.fn();
    const stopRunOne = onRunChanged("run-1", runOneListener);
    const stopRunTwo = onRunChanged("run-2", runTwoListener);

    notifyRunChanged("run-1");

    expect(runOneListener).toHaveBeenCalledTimes(1);
    expect(runTwoListener).not.toHaveBeenCalled();

    stopRunOne();
    stopRunTwo();
  });

  it("should stop telling a listener after it stops listening", () => {
    const listener = vi.fn();
    const stopListening = onRunChanged("run-1", listener);

    stopListening();
    notifyRunChanged("run-1");

    expect(listener).not.toHaveBeenCalled();
  });

  it("should keep the steps of the scenario that is running", () => {
    startCurrentScenario("run-1", "scenario-1");
    addCurrentScenarioStep("run-1", agentStep);

    expect(getCurrentScenario("run-1")).toEqual({
      scenarioId: "scenario-1",
      agentSteps: [agentStep],
    });
  });

  it("should tell listeners when a scenario starts and when it gets a step", () => {
    const listener = vi.fn();
    const stopListening = onRunChanged("run-1", listener);

    startCurrentScenario("run-1", "scenario-1");
    addCurrentScenarioStep("run-1", agentStep);

    expect(listener).toHaveBeenCalledTimes(2);

    stopListening();
  });

  it("should ignore a step when no scenario is running", () => {
    const listener = vi.fn();
    const stopListening = onRunChanged("run-1", listener);

    addCurrentScenarioStep("run-1", agentStep);

    expect(getCurrentScenario("run-1")).toBeNull();
    expect(listener).not.toHaveBeenCalled();

    stopListening();
  });

  it("should forget the scenario after it is cleared", () => {
    startCurrentScenario("run-1", "scenario-1");

    clearCurrentScenario("run-1");

    expect(getCurrentScenario("run-1")).toBeNull();
  });

  it("should give a copy, so changing it does not change the saved steps", () => {
    startCurrentScenario("run-1", "scenario-1");

    getCurrentScenario("run-1")?.agentSteps.push(agentStep);

    expect(getCurrentScenario("run-1")?.agentSteps).toEqual([]);
  });
});
