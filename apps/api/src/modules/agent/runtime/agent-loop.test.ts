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

describe("runAgentLoop when the page is inspected more than once", () => {
  const REMOVED_PAGE_DESCRIPTION = JSON.stringify({
    success: true,
    data: {
      removed: true,
      message:
        "An older page description was removed to save space. Use the newest inspect_page result.",
    },
    error: null,
  });

  function toolCall(id: string, name: string): AgentClientResponse {
    return {
      type: "tool_calls",
      toolCalls: [{ id, name, arguments: {} }],
    };
  }

  // Keeps a copy of each request, because the loop keeps adding to the same conversation
  async function runWithToolResults(
    responses: AgentClientResponse[],
    toolResults: ToolResult<unknown>[],
  ): Promise<AgentClientInput["messages"][]> {
    const requests: AgentClientInput["messages"][] = [];

    await runAgentLoop({
      client: {
        generateResponse: async (input) => {
          requests.push(structuredClone(input.messages));

          const response = responses.shift();

          if (!response) {
            throw new Error("No mock response available");
          }

          return response;
        },
      },
      messages: [{ role: "user", content: "Test the page." }],
      tools: [],
      executeTool: async () => {
        const toolResult = toolResults.shift();

        if (!toolResult) {
          throw new Error("No mock tool result available");
        }

        return toolResult;
      },
      maxSteps: 10,
    });

    return requests;
  }

  function pageDescription(title: string): ToolResult<unknown> {
    return { success: true, data: { title, links: [] }, error: null };
  }

  function toolMessage(
    request: AgentClientInput["messages"],
    toolCallId: string,
  ): AgentClientInput["messages"][number] | undefined {
    return request.find(
      (message) => message.role === "tool" && message.toolCallId === toolCallId,
    );
  }

  it("should send only the newest page description and keep other tool results", async () => {
    const clickResult: ToolResult<unknown> = {
      success: true,
      data: { clicked: true },
      error: null,
    };

    const requests = await runWithToolResults(
      [
        toolCall("call_1", "inspect_page"),
        toolCall("call_2", "click_element"),
        toolCall("call_3", "inspect_page"),
        { type: "final", message: "Done." },
      ],
      [
        pageDescription("First page"),
        clickResult,
        pageDescription("Second page"),
      ],
    );

    expect(requests).toHaveLength(4);

    // Before the second inspect, the first description is still the newest one
    expect(toolMessage(requests[2], "call_1")).toEqual({
      role: "tool",
      toolCallId: "call_1",
      content: JSON.stringify(pageDescription("First page")),
    });

    expect(toolMessage(requests[3], "call_1")).toEqual({
      role: "tool",
      toolCallId: "call_1",
      content: REMOVED_PAGE_DESCRIPTION,
    });

    expect(toolMessage(requests[3], "call_2")).toEqual({
      role: "tool",
      toolCallId: "call_2",
      content: JSON.stringify(clickResult),
    });

    expect(toolMessage(requests[3], "call_3")).toEqual({
      role: "tool",
      toolCallId: "call_3",
      content: JSON.stringify(pageDescription("Second page")),
    });
  });

  it("should keep the last description when the page did not change", async () => {
    const unchangedPage: ToolResult<unknown> = {
      success: true,
      data: {
        unchanged: true,
        message: "The page has not changed since your last inspect_page call.",
      },
      error: null,
    };

    const requests = await runWithToolResults(
      [
        toolCall("call_1", "inspect_page"),
        toolCall("call_2", "inspect_page"),
        { type: "final", message: "Done." },
      ],
      [pageDescription("Only page"), unchangedPage],
    );

    expect(toolMessage(requests[2], "call_1")).toEqual({
      role: "tool",
      toolCallId: "call_1",
      content: JSON.stringify(pageDescription("Only page")),
    });
  });

  it("should keep the last description when inspecting the page fails", async () => {
    const failedInspect: ToolResult<unknown> = {
      success: false,
      data: null,
      error: { code: "INSPECT_FAILED", message: "The page could not be read." },
    };

    const requests = await runWithToolResults(
      [
        toolCall("call_1", "inspect_page"),
        toolCall("call_2", "inspect_page"),
        { type: "final", message: "Done." },
      ],
      [pageDescription("Only page"), failedInspect],
    );

    expect(toolMessage(requests[2], "call_1")).toEqual({
      role: "tool",
      toolCallId: "call_1",
      content: JSON.stringify(pageDescription("Only page")),
    });
  });

  it("should keep only the newest of three page descriptions", async () => {
    const requests = await runWithToolResults(
      [
        toolCall("call_1", "inspect_page"),
        toolCall("call_2", "inspect_page"),
        toolCall("call_3", "inspect_page"),
        { type: "final", message: "Done." },
      ],
      [
        pageDescription("Page 1"),
        pageDescription("Page 2"),
        pageDescription("Page 3"),
      ],
    );

    const lastRequest = requests[3];
    const descriptions = lastRequest.filter(
      (message) =>
        message.role === "tool" && message.content !== REMOVED_PAGE_DESCRIPTION,
    );

    expect(descriptions).toEqual([
      {
        role: "tool",
        toolCallId: "call_3",
        content: JSON.stringify(pageDescription("Page 3")),
      },
    ]);
  });
});
