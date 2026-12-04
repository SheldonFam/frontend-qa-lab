import OpenAI from "openai";

export const AI_REQUEST_TIMEOUT_MS = 60 * 1000;

export function createOpenAIClient(): OpenAI {
  return new OpenAI({ timeout: AI_REQUEST_TIMEOUT_MS });
}
