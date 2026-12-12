import type { PlannerPrompt } from "../service/prompt-builder.js";

export interface LLMClient {
  generate(prompt: PlannerPrompt, signal?: AbortSignal): Promise<unknown>;
}
