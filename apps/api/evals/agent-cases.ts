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
];
