import { describe, expect, it, vi } from "vitest";

import type {
  AgentClient,
  AgentClientInput,
  AgentClientResponse,
} from "../clients/agent-client.js";

import type { ToolResult } from "../types/tool.types.js";

import { runAgentLoop } from "./agent-loop.js";

describe("runAgentLoop", () => {
  it("should execute multiple tool calls and finish when the agent returns a final response", async () => {
    // 1. Mock LLM responses
    const responses: AgentClientResponse[] = [
      {
        type: "tool_calls",
        toolCalls: [
          {
            id: "call_001",
            name: "inspect_page",
            arguments: {},
          },
        ],
      },
      {
        type: "tool_calls",
        toolCalls: [
          {
            id: "call_002",
            name: "assert_visible",
            arguments: {
              role: "button",
              name: "Login",
            },
          },
        ],
      },
      {
        type: "final",
        message: "Login button is visible.",
      },
    ];

    const generateResponse = vi.fn(
      async (_input: AgentClientInput): Promise<AgentClientResponse> => {
        const response = responses.shift();

        if (!response) {
          throw new Error("No mock response available");
        }

        return response;
      },
    );

    const client: AgentClient = {
      generateResponse,
    };

    // 2. Mock Tool Executor
    const executeTool = vi.fn(
      async (
        toolName: string,
        _args: unknown,
      ): Promise<ToolResult<unknown>> => {
        return {
          success: true,
          data: {
            executedTool: toolName,
          },
          error: null,
        };
      },
    );

    // 3. Run Agent Loop
    const result = await runAgentLoop({
      client,
      messages: [
        {
          role: "user",
          content: "Inspect the login page.",
        },
      ],
      tools: [],
      executeTool,
      maxSteps: 5,
    });

    // 4. Verify results
    expect(result.status).toBe("completed");
    expect(result.message).toBe("Login button is visible.");
    expect(result.steps).toBe(2);

    expect(generateResponse).toHaveBeenCalledTimes(3);
    expect(executeTool).toHaveBeenCalledTimes(2);

    // 5. Verify conversation history
    expect(result.messages).toHaveLength(6);

    expect(result.messages[1]).toMatchObject({
      role: "assistant",
      toolCalls: [
        {
          id: "call_001",
          name: "inspect_page",
        },
      ],
    });

    expect(result.messages[2]).toMatchObject({
      role: "tool",
      toolCallId: "call_001",
    });

    expect(result.messages[3]).toMatchObject({
      role: "assistant",
      toolCalls: [
        {
          id: "call_002",
          name: "assert_visible",
        },
      ],
    });

    expect(result.messages[4]).toMatchObject({
      role: "tool",
      toolCallId: "call_002",
    });

    expect(result.messages[5]).toMatchObject({
      role: "assistant",
      content: "Login button is visible.",
    });
  });

  it("should pass the reasoning that came with the tool calls to the next turn", async () => {
    const reasoningItem = {
      type: "reasoning" as const,
      id: "reasoning-1",
      summary: [],
    };

    const responses: AgentClientResponse[] = [
      {
        type: "tool_calls",
        toolCalls: [{ id: "call_001", name: "inspect_page", arguments: {} }],
        reasoningItems: [reasoningItem],
      },
      {
        type: "final",
        message: "The page is working.",
      },
    ];

    const generateResponse = vi.fn(
      async (_input: AgentClientInput): Promise<AgentClientResponse> => {
        const response = responses.shift();

        if (!response) {
          throw new Error("No mock response available");
        }

        return response;
      },
    );

    await runAgentLoop({
      client: { generateResponse },
      messages: [{ role: "user", content: "Inspect the page." }],
      tools: [],
      executeTool: async () => ({ success: true, data: {}, error: null }),
      maxSteps: 5,
    });

    const secondTurnMessages = generateResponse.mock.calls[1][0].messages;

    expect(secondTurnMessages[1]).toMatchObject({
      role: "assistant",
      toolCalls: [{ id: "call_001" }],
      reasoningItems: [reasoningItem],
    });
  });

  it("should stop when maxSteps is reached", async () => {
    const client: AgentClient = {
      generateResponse: vi.fn(async (): Promise<AgentClientResponse> => ({
        type: "tool_calls",
        toolCalls: [
          {
            id: "call_001",
            name: "inspect_page",
            arguments: {},
          },
        ],
      })),
    };

    const executeTool = vi.fn(async (): Promise<ToolResult<unknown>> => ({
      success: true,
      data: {},
      error: null,
    }));

    const result = await runAgentLoop({
      client,
      messages: [
        {
          role: "user",
          content: "Inspect the page.",
        },
      ],
      tools: [],
      executeTool,
      maxSteps: 2,
    });

    expect(result.status).toBe("max_steps_reached");
    expect(result.steps).toBe(2);
    expect(executeTool).toHaveBeenCalledTimes(2);
    expect(client.generateResponse).toHaveBeenCalledTimes(2);
  });
});

describe("runAgentLoop when the run is stopped", () => {
  function createToolCallClient(): {
    client: AgentClient;
    generateResponse: ReturnType<typeof vi.fn>;
  } {
    const generateResponse = vi.fn(
      async (_input: AgentClientInput): Promise<AgentClientResponse> => ({
        type: "tool_calls",
        toolCalls: [
          { id: "call_001", name: "inspect_page", arguments: {} },
          { id: "call_002", name: "take_screenshot", arguments: {} },
        ],
      }),
    );

    return { client: { generateResponse }, generateResponse };
  }

  const successResult: ToolResult<unknown> = {
    success: true,
    data: {},
    error: null,
  };

  it("should not call the AI when the run was already stopped", async () => {
    const { client, generateResponse } = createToolCallClient();
    const abortController = new AbortController();

    abortController.abort();

    await expect(
      runAgentLoop({
        client,
        messages: [],
        tools: [],
        executeTool: vi.fn(),
        maxSteps: 20,
        signal: abortController.signal,
      }),
    ).rejects.toThrow();

    expect(generateResponse).not.toHaveBeenCalled();
  });

  it("should stop before the next tool and the next AI call when the run is stopped", async () => {
    const { client, generateResponse } = createToolCallClient();
    const abortController = new AbortController();

    const executeTool = vi.fn(async () => {
      abortController.abort();

      return successResult;
    });

    await expect(
      runAgentLoop({
        client,
        messages: [],
        tools: [],
        executeTool,
        maxSteps: 20,
        signal: abortController.signal,
      }),
    ).rejects.toThrow();

    expect(executeTool).toHaveBeenCalledTimes(1);
    expect(generateResponse).toHaveBeenCalledTimes(1);
  });

  it("should give the stop signal to the AI client, so it can cancel a request in progress", async () => {
    const { client, generateResponse } = createToolCallClient();
    const abortController = new AbortController();

    await runAgentLoop({
      client,
      messages: [],
      tools: [],
      executeTool: vi.fn(async () => successResult),
      maxSteps: 1,
      signal: abortController.signal,
    });

    expect(generateResponse).toHaveBeenCalledWith(
      expect.objectContaining({ signal: abortController.signal }),
    );
  });
});
