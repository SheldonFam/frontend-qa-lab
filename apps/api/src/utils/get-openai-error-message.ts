import OpenAI from "openai";
import { z } from "zod";

const RATE_LIMIT_STATUS = 429;
const UNAUTHORIZED_STATUS = 401;
const REQUEST_TOO_LARGE_STATUS = 413;
// Groq's code when it rejects a tool call from the AI before our tools see it
const REJECTED_TOOL_CALL_CODE = "tool_use_failed";
const UNUSABLE_ACTION_MESSAGE =
  "The AI sent an action the robot could not use.";

const rejectedToolCallSchema = z.object({
  name: z.string(),
  arguments: z.object({
    role: z.string(),
    name: z.string(),
  }),
});

function getRejectedActionMessage(errorBody: unknown): string {
  if (typeof errorBody !== "object" || errorBody === null) {
    return UNUSABLE_ACTION_MESSAGE;
  }

  if (!("failed_generation" in errorBody)) {
    return UNUSABLE_ACTION_MESSAGE;
  }

  // Groq sends the rejected tool call as JSON text
  const failedGeneration = errorBody.failed_generation;

  if (typeof failedGeneration !== "string") {
    return UNUSABLE_ACTION_MESSAGE;
  }

  let toolCall: unknown;

  try {
    toolCall = JSON.parse(failedGeneration);
  } catch {
    return UNUSABLE_ACTION_MESSAGE;
  }

  const result = rejectedToolCallSchema.safeParse(toolCall);

  if (!result.success) {
    return UNUSABLE_ACTION_MESSAGE;
  }

  const toolName = result.data.name;
  const elementRole = result.data.arguments.role;
  const elementName = result.data.arguments.name;

  return `The robot can't do this yet: the AI tried to use ${toolName} on a ${elementRole} named "${elementName}".`;
}

export function getOpenAIErrorMessage(error: unknown): string {
  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    return "The AI service took too long to answer.";
  }

  if (!(error instanceof OpenAI.APIError) || error.status === undefined) {
    return "Could not reach the AI service.";
  }

  if (error.status === RATE_LIMIT_STATUS) {
    return "The AI service usage limit was reached. Try again later.";
  }

  if (error.status === UNAUTHORIZED_STATUS) {
    return "The AI service rejected the API key.";
  }

  if (error.status === REQUEST_TOO_LARGE_STATUS) {
    return "The robot sent too much text to the AI service at once, usually because the page is very long.";
  }

  if (error.code === REJECTED_TOOL_CALL_CODE) {
    return getRejectedActionMessage(error.error);
  }

  return `The AI service returned an error (${error.status}).`;
}
