export type RunStatus =
  "queued" | "planning" | "running" | "completed" | "failed" | "cancelled";

// "error" means the AI service stopped the scenario before any check failed, so it could not run
export type ScenarioStatus = "pending" | "passed" | "failed" | "error";

export interface Viewport {
  name: string;
  width: number;
  height: number;
}

// ISO 639-1 codes. Malay is "ms" ("bm" is Bambara).
export type LanguageCode = "en" | "ms" | "zh";

export interface TestConfiguration {
  targetUrl: string;
  languages: LanguageCode[];
  routes: string[];
  viewports: Viewport[];
}

export interface CreateRunInput {
  configuration: TestConfiguration;
  requirements: string;
}

export type RerunScope = "all" | "failed";

export interface RerunInput {
  scope: RerunScope;
}

export interface RerunSource {
  runId: string;
  createdAt: string;
  scope: RerunScope;
}

export interface TestScenario {
  id: string;
  language: string;
  route: string;
  viewport: Viewport;
  status: ScenarioStatus;
}

export interface AssertionResult {
  name: string;
  passed: boolean;
  message: string;
}

export interface ButtonDiagnostic {
  text: string;
  disabled: boolean;
}

export interface InputDiagnostic {
  type: string;
  name: string | null;
  placeholder: string | null;
  disabled: boolean;
}

export interface AgentStep {
  tool: string;
  arguments: unknown;
  success: boolean;
  passed: boolean | null;
  error: string | null;
}

export interface FailureAnalysis {
  analysis: string;
  suggestedAction: string;
}

export interface ScenarioResult {
  scenarioId: string;
  status: Exclude<ScenarioStatus, "pending">;
  url: string;
  title: string | null;
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  buttons: ButtonDiagnostic[];
  inputs: InputDiagnostic[];
  error: string | null;
  assertions: AssertionResult[];
  agentSteps: AgentStep[];
  agentSummary: string | null;
  failureAnalysis: FailureAnalysis | null;
  screenshotPath: string | null;
}

export interface TestPlanStepScope {
  routes?: string[];
  languages?: string[];
}

interface TestPlanStepBase {
  id: string;
  scope?: TestPlanStepScope;
}

export type TestPlanStep =
  | (TestPlanStepBase & {
      action: "navigate";
      target: string;
    })
  | (TestPlanStepBase & {
      action: "click";
      target: string;
    })
  | (TestPlanStepBase & {
      action: "fill";
      target: string;
      value: string;
    })
  | (TestPlanStepBase & {
      action: "assert_visible";
      target: string;
    })
  | (TestPlanStepBase & {
      action: "assert_text";
      target: string;
      expectedResult: string;
    })
  | (TestPlanStepBase & {
      action: "assert_url";
      expectedResult: string;
    })
  | (TestPlanStepBase & {
      action: "assert_images_loaded";
    });

export interface TestPlan {
  id: string;
  name: string;
  description: string;
  steps: TestPlanStep[];
}

export interface TestRun {
  id: string;
  targetUrl: string;
  status: RunStatus;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  requirements: string;
  testPlan: TestPlan | null;
  scenarios: TestScenario[];
  results: ScenarioResult[];
  error: string | null;
  rerunOf: RerunSource | null;
  browser: string | null;
}

// The runs list only shows these, so it is sent without results, test plans and requirements
export type TestRunSummary = Pick<
  TestRun,
  | "id"
  | "targetUrl"
  | "status"
  | "createdAt"
  | "startedAt"
  | "completedAt"
  | "scenarios"
>;

export interface CurrentScenario {
  scenarioId: string;
  agentSteps: AgentStep[];
}

export interface RunUpdate {
  run: TestRun;
  currentScenario: CurrentScenario | null;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;
