import { describe, expect, it } from "vitest";

import type { TestPlan } from "../../planner/schemas/test-plan.schema.js";
import type { TestScenario } from "../../runs/types/scenario.types.js";

import { buildAgentMessages } from "./build-agent-messages.js";

const scenario: TestScenario = {
  id: "scenario-1",
  language: "en",
  route: "/",
  viewport: { name: "desktop", width: 1440, height: 900 },
  status: "pending",
};

const testPlan: TestPlan = {
  id: "plan-1",
  name: "Home page checks",
  description: "Check the top bar",
  steps: [
    {
      id: "step-1",
      action: "assert_visible",
      target: "the GitHub icon link in the top bar",
    },
  ],
};

describe("buildAgentMessages", () => {
  it("should tell the agent to use the names that inspect_page lists", () => {
    const [systemMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    expect(systemMessage?.content).toContain(
      "use its name exactly as listed there",
    );
    expect(systemMessage?.content).toContain("do not try other guessed names");
  });

  it("should tell the agent to match listed names by meaning before trying a short name", () => {
    const [systemMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    expect(systemMessage?.content).toContain(
      'for "the Cart link", use a link listed as "Cart (3 items)"',
    );
    expect(systemMessage?.content).toContain(
      "Never check a short name before a listed name that matches",
    );
  });

  it("should give the agent an example and forbid using the plan's description as a name", () => {
    const [systemMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    expect(systemMessage?.content).toContain(
      'if the plan says "the Broken Images heading" and inspect_page lists a heading named "Broken Images", check the heading named "Broken Images"',
    );
    expect(systemMessage?.content).toContain(
      "Never use the plan's description as a name",
    );
  });

  it("should tell the agent to do the plan's steps in the given order", () => {
    const [systemMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    expect(systemMessage?.content).toContain("do its steps in the given order");
    expect(systemMessage?.content).toContain(
      "fill in every field the plan lists before clicking the button that sends the form",
    );
  });

  it("should tell the agent which tools tick checkboxes and choose dropdown options", () => {
    const [systemMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    expect(systemMessage?.content).toContain(
      "Use set_checked to tick or untick a checkbox or to choose a radio button, and select_option to choose an option in a dropdown",
    );
    expect(systemMessage?.content).toContain(
      'even when the plan says "click" or "fill"',
    );
  });

  it("should tell the agent to check headings with assert_visible even when the plan says assert_text", () => {
    const [systemMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    if (systemMessage === undefined) {
      throw new Error("The system message is missing");
    }

    expect(systemMessage.content).toContain(
      "Check headings, buttons, links, images and form elements with assert_visible, even when the plan says assert_text",
    );
    expect(systemMessage.content).toContain(
      'check the heading listed as "Kuala Lumpur"',
    );
  });

  it("should tell the agent not to say whether the test passed", () => {
    const [systemMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    expect(systemMessage?.content).toContain(
      "Do not say whether the test passed or failed overall",
    );
  });

  it("should send the test plan and the scenario to the agent", () => {
    const [, userMessage] = buildAgentMessages(
      "https://example.com",
      scenario,
      testPlan,
    );

    expect(userMessage?.content).toContain(
      "the GitHub icon link in the top bar",
    );
    expect(userMessage?.content).toContain('"route":"/"');
  });
});
