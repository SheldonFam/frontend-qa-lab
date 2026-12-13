import type OpenAI from "openai";

import { env } from "../../../config/env.js";
import { createOpenAIClient } from "../../../utils/create-openai-client.js";
import { AIServiceError } from "../../../utils/ai-service-error.js";
import { getOpenAIErrorMessage } from "../../../utils/get-openai-error-message.js";
import type { AgentClient } from "./agent-client.js";

export type OpenAIResponsesClient = Pick<OpenAI, "responses">;

type OpenAIResponseInput = Exclude<
  Parameters<OpenAIResponsesClient["responses"]["create"]>[0]["input"],
  string
>;

function parseToolArguments(toolArguments: string): unknown {
  try {
    return JSON.parse(toolArguments) as unknown;
  } catch {
    throw new AIServiceError(
      "The AI service sent tool arguments that could not be read.",
    );
  }
}

export function createOpenAIAgentClient(
  openai: OpenAIResponsesClient,
  modelName: string,
): AgentClient {
  return {
    async generateResponse({ messages, tools, signal }) {
      const instructions = messages
        .filter((message) => message.role === "system")
        .map((message) => message.content)
        .join("\n\n");

      const openAITools = tools.map((tool) => ({
        type: "function" as const,
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters,
        strict: false,
      }));

      const input: OpenAIResponseInput = [];

      for (const message of messages) {
        if (message.role === "system") {
          continue;
        }

        if (message.role === "user") {
          input.push({
            role: "user",
            content: message.content,
          });

          continue;
        }

        if (message.role === "assistant") {
          if (message.toolCalls?.length) {
            // Reasoning models need their earlier reasoning sent back together with the tool calls
            if (message.reasoningItems) {
              input.push(...message.reasoningItems);
            }

            for (const toolCall of message.toolCalls) {
              input.push({
                type: "function_call",
                call_id: toolCall.id,
                name: toolCall.name,
                arguments: JSON.stringify(toolCall.arguments ?? {}),
              });
            }
          } else {
            input.push({
              role: "assistant",
              content: message.content,
            });
          }

          continue;
        }

        if (message.role === "tool") {
          input.push({
            type: "function_call_output",
            call_id: message.toolCallId,
            output: message.content,
          });
        }
      }

      const response = await openai.responses
        .create(
          {
            model: modelName,
            instructions,
            input,
            tools: openAITools,
          },
          { signal },
        )
        .catch((error: unknown) => {
          // A cancelled run is not an AI failure, so the error is passed on unchanged
          if (signal?.aborted) {
            throw error;
          }

          console.error("OpenAI request failed:", error);

          throw new AIServiceError(getOpenAIErrorMessage(error));
        });

      if (response.status !== "completed") {
        console.error("OpenAI response did not complete:", response.status);

        throw new AIServiceError("The AI service did not finish its answer.");
      }

      const functionCalls = response.output.filter(
        (item) => item.type === "function_call",
      );

      if (functionCalls.length > 0) {
        const toolCalls = functionCalls.map((call) => ({
          id: call.call_id,
          name: call.name,
          arguments: parseToolArguments(call.arguments),
        }));

        const reasoningItems = response.output.filter(
          (item) => item.type === "reasoning",
        );

        return {
          type: "tool_calls" as const,
          toolCalls,
          reasoningItems,
        };
      }

      if (!response.output_text) {
        throw new AIServiceError("The AI service sent an empty answer.");
      }

      return {
        type: "final" as const,
        message: response.output_text,
      };
    },
  };
}

// Lazily create the real OpenAI Client.
// This allows tests to import this module without requiring an API key.
let defaultClient: AgentClient | undefined;

export const openAIAgentClient: AgentClient = {
  generateResponse(input) {
    if (!defaultClient) {
      defaultClient = createOpenAIAgentClient(
        createOpenAIClient(),
        env.OPENAI_MODEL,
      );
    }

    return defaultClient.generateResponse(input);
  },
};
