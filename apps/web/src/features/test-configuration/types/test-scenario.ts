import type { ApiScenarioStatus } from "../../../types/api";
import type { LanguageCode } from "@frontend-qa-lab/contracts";
import type { Viewport } from "./viewport";

type TestScenarioStatus = ApiScenarioStatus;

export interface TestScenario {
  id: string;
  language: LanguageCode;
  route: string;
  viewport: Viewport;
  status: TestScenarioStatus;
}
