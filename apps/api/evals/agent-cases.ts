import type { ScenarioResult, TestPlanStep } from "@frontend-qa-lab/contracts";

export interface AgentCase {
  name: string;
  route: string;
  html: string;
  steps: TestPlanStep[];
  expectedStatus: ScenarioResult["status"];
}

function createHtmlPage(title: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <title>${title}</title>
    <link rel="icon" href="data:," />
  </head>
  <body>
    ${body}
  </body>
</html>`;
}

const signInSteps: TestPlanStep[] = [
  { id: "step-1", action: "assert_visible", target: "Sign in button" },
  {
    id: "step-2",
    action: "assert_text",
    target: "Page heading",
    expectedResult: "Welcome back",
  },
];

export const agentCases: AgentCase[] = [
  {
    name: "Good page",
    route: "/good-page",
    html: createHtmlPage(
      "Good page",
      `<h1>Welcome back</h1>
    <button type="button">Sign in</button>`,
    ),
    steps: signInSteps,
    expectedStatus: "passed",
  },
  {
    name: "Missing button",
    route: "/missing-button",
    html: createHtmlPage(
      "Missing button",
      `<h1>Welcome back</h1>
    <p>Please come again later.</p>`,
    ),
    steps: signInSteps,
    expectedStatus: "failed",
  },
  {
    name: "Typo in heading",
    route: "/typo-in-heading",
    html: createHtmlPage(
      "Typo in heading",
      `<h1>Welcom back</h1>
    <button type="button">Sign in</button>`,
    ),
    steps: [
      {
        id: "step-1",
        action: "assert_text",
        target: "Page heading",
        expectedResult: "Welcome back",
      },
    ],
    expectedStatus: "failed",
  },
  {
    // The words are on the page, but not in the heading, so only a heading check finds the problem
    name: "Heading checked as a heading",
    route: "/heading-checked-as-heading",
    html: createHtmlPage(
      "Heading checked as a heading",
      `<h1>Goodbye</h1>
    <p>Welcome back to the shop.</p>`,
    ),
    steps: [
      {
        id: "step-1",
        action: "assert_text",
        target: "Page heading",
        expectedResult: "Welcome back",
      },
    ],
    expectedStatus: "failed",
  },
  {
    name: "Popup covers the page",
    route: "/popup",
    html: createHtmlPage(
      "Popup",
      `<div role="dialog" aria-label="Newsletter">
      <p>Join our newsletter</p>
      <button type="button" id="close-popup">Close</button>
    </div>
    <main id="content" hidden>
      <h1>Our plans</h1>
      <a href="/pricing">Pricing</a>
    </main>
    <script>
      document.getElementById("close-popup").addEventListener("click", () => {
        document.querySelector("[role=dialog]").remove();
        document.getElementById("content").hidden = false;
      });
    </script>`,
    ),
    steps: [
      { id: "step-1", action: "click", target: "Close button" },
      { id: "step-2", action: "assert_visible", target: "Pricing link" },
    ],
    expectedStatus: "passed",
  },
  {
    // Sending the form removes its fields, so a fill done after the click fails the scenario
    name: "Form filled before sending",
    route: "/form",
    html: createHtmlPage(
      "Form",
      `<form id="contact-form">
      <label>Your name <input type="text" /></label>
      <label>Message <textarea></textarea></label>
      <button type="submit">Send</button>
    </form>
    <script>
      document.getElementById("contact-form").addEventListener("submit", (event) => {
        event.preventDefault();
        document.body.innerHTML = "<h1>Message sent</h1>";
      });
    </script>`,
    ),
    steps: [
      { id: "step-1", action: "fill", target: "Name field", value: "Sheldon" },
      {
        id: "step-2",
        action: "fill",
        target: "Message field",
        value: "Hello",
      },
      { id: "step-3", action: "click", target: "Send button" },
      {
        id: "step-4",
        action: "assert_visible",
        target: "Message sent heading",
      },
    ],
    expectedStatus: "passed",
  },
  {
    // The confirmation shows what was really chosen, so a missed tick or pick fails the check
    name: "Checkbox ticked and dropdown option chosen",
    route: "/settings",
    html: createHtmlPage(
      "Settings",
      `<form id="settings-form">
      <label><input type="checkbox" id="newsletter" /> Newsletter</label>
      <label>Plan
        <select id="plan">
          <option>Basic</option>
          <option>Pro</option>
        </select>
      </label>
      <button type="submit">Save</button>
    </form>
    <script>
      document.getElementById("settings-form").addEventListener("submit", (event) => {
        event.preventDefault();
        let newsletter = "no";
        if (document.getElementById("newsletter").checked) {
          newsletter = "yes";
        }
        const plan = document.getElementById("plan").value;
        document.body.innerHTML = "<p>Newsletter: " + newsletter + ", Plan: " + plan + "</p>";
      });
    </script>`,
    ),
    steps: [
      { id: "step-1", action: "click", target: "Newsletter checkbox" },
      { id: "step-2", action: "fill", target: "Plan dropdown", value: "Pro" },
      { id: "step-3", action: "click", target: "Save button" },
      {
        id: "step-4",
        action: "assert_text",
        target: "confirmation",
        expectedResult: "Newsletter: yes, Plan: Pro",
      },
    ],
    expectedStatus: "passed",
  },
];
