import type {
  AgentClient,
  AgentMessage,
  AgentToolDefinition,
} from "../clients/agent-client.js";

import type { ToolResult } from "../types/tool.types.js";
import { isRecord } from "../utils/is-record.js";

const PAGE_DESCRIPTION_TOOL = "inspect_page";

const REMOVED_PAGE_DESCRIPTION = JSON.stringify({
  success: true,
  data: {
    removed: true,
    message:
      "An older page description was removed to save space. Use the newest inspect_page result.",
  },
  error: null,
});

type AgentLoopInput = {
  client: AgentClient;
  messages: AgentMessage[];
  tools: AgentToolDefinition[];
  executeTool: (
    toolName: string,
    args: unknown,
  ) => Promise<ToolResult<unknown>>;
  maxSteps: number;
  signal?: AbortSignal;
};

export type AgentLoopResult = {
  status: "completed" | "max_steps_reached";
  message: string | null;
  messages: AgentMessage[];
  steps: number;
};

function isNewPageDescription(
  toolName: string,
  result: ToolResult<unknown>,
): boolean {
  if (toolName !== PAGE_DESCRIPTION_TOOL || !result.success) {
    return false;
  }

  // An unchanged page gets a short answer without a description, so the last description is still needed
  if (isRecord(result.data) && result.data.unchanged === true) {
    return false;
  }

  return true;
}

export async function runAgentLoop(
  input: AgentLoopInput,
): Promise<AgentLoopResult> {
  const { client, messages, tools, executeTool, maxSteps, signal } = input;

  const conversation = [...messages];

  let steps = 0;
  let newestPageDescriptionIndex: number | null = null;

  while (steps < maxSteps) {
    signal?.throwIfAborted();

    const response = await client.generateResponse({
      messages: conversation,
      tools,
      signal,
    });

    // LLM has finished the task
    if (response.type === "final") {
      conversation.push({
        role: "assistant",
        content: response.message,
      });

      return {
        status: "completed",
        message: response.message,
        messages: conversation,
        steps,
      };
    }

    // Keep the assistant's Tool Calls and reasoning in conversation history
    conversation.push({
      role: "assistant",
      content: "",
      toolCalls: response.toolCalls,
      reasoningItems: response.reasoningItems,
    });

    // Execute each Tool Call
    for (const toolCall of response.toolCalls) {
      if (steps >= maxSteps) {
        return {
          status: "max_steps_reached",
          message: null,
          messages: conversation,
          steps,
        };
      }

      steps += 1;

      signal?.throwIfAborted();

      const result = await executeTool(toolCall.name, toolCall.arguments);

      // Every AI request sends the whole conversation again, so only the newest page description is kept
      if (isNewPageDescription(toolCall.name, result)) {
        if (newestPageDescriptionIndex !== null) {
          const olderPageDescription = conversation[newestPageDescriptionIndex];

          if (olderPageDescription.role === "tool") {
            conversation[newestPageDescriptionIndex] = {
              role: "tool",
              toolCallId: olderPageDescription.toolCallId,
              content: REMOVED_PAGE_DESCRIPTION,
            };
          }
        }

        newestPageDescriptionIndex = conversation.length;
      }

      conversation.push({
        role: "tool",
        toolCallId: toolCall.id,
        content: JSON.stringify(result),
      });
    }
  }

  return {
    status: "max_steps_reached",
    message: null,
    messages: conversation,
    steps,
  };
}
