import type { ApiTestConfiguration } from "../../../types/api";
import type { LanguageCode } from "@frontend-qa-lab/contracts";

export interface TestConfiguration extends ApiTestConfiguration {
  languages: LanguageCode[];
}
