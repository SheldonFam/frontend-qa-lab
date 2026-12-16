import { createServer } from "node:http";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OpenAI from "openai";
import { AIServiceError } from "../../../utils/ai-service-error.js";

import {
  createOpenAIAgentClient,
  type OpenAIResponsesClient,
} from "./openai-agent.client.js";

function createMockOpenAI(response: unknown): OpenAIResponsesClient {
  return {
    responses: {
      create: vi.fn().mockResolvedValue(response),
    },
  } as unknown as OpenAIResponsesClient;
}

describe("openAIAgentClient", () => {
  it("should return tool calls when OpenAI requests a tool", async () => {
    const response = {
      id: "response-1",
      status: "completed",
      output: [
        {
          type: "function_call",
          call_id: "call-1",
          name: "inspect_page",
          arguments: "{}",
        },
      ],
      output_text: "",
    };

    const mockOpenAI = createMockOpenAI(response);

    const client = createOpenAIAgentClient(mockOpenAI, "test-model");

    const result = await client.generateResponse({
      messages: [
        {
          role: "system",
          content: "You are a QA Agent.",
        },
        {
          role: "user",
          content: "Inspect the login page.",
        },
      ],
      tools: [
        {
          name: "inspect_page",
          description: "Inspect the current page.",
          parameters: {
            type: "object",
            properties: {},
          },
        },
      ],
    });

    expect(result).toEqual({
      type: "tool_calls",
      toolCalls: [
        {
          id: "call-1",
          name: "inspect_page",
          arguments: {},
        },
      ],
      reasoningItems: [],
    });
  });

  it("should return the reasoning that came with the tool calls", async () => {
    const reasoningItem = {
      type: "reasoning",
      id: "reasoning-1",
      summary: [],
      content: [
        { type: "reasoning_text", text: "I should inspect the page first." },
      ],
    };

    const mockOpenAI = createMockOpenAI({
      id: "response-4",
      status: "completed",
      output: [
        reasoningItem,
        {
          type: "function_call",
          call_id: "call-1",
          name: "inspect_page",
          arguments: "{}",
        },
      ],
      output_text: "",
    });

    const client = createOpenAIAgentClient(mockOpenAI, "test-model");

    const result = await client.generateResponse({
      messages: [{ role: "user", content: "Inspect the login page." }],
      tools: [],
    });

    expect(result).toMatchObject({
      type: "tool_calls",
      reasoningItems: [reasoningItem],
    });
  });

  it("should send the reasoning back before the tool calls it belongs to", async () => {
    const reasoningItem = {
      type: "reasoning" as const,
      id: "reasoning-1",
      summary: [],
      content: [
        {
          type: "reasoning_text" as const,
          text: "I should inspect the page first.",
        },
      ],
    };

    const mockOpenAI = createMockOpenAI({
      id: "response-5",
      status: "completed",
      output: [],
      output_text: "The login page is working.",
    });

    const client = createOpenAIAgentClient(mockOpenAI, "test-model");

    await client.generateResponse({
      messages: [
        { role: "user", content: "Inspect the login page." },
        {
          role: "assistant",
          content: "",
          toolCalls: [{ id: "call-1", name: "inspect_page", arguments: {} }],
          reasoningItems: [reasoningItem],
        },
        { role: "tool", toolCallId: "call-1", content: '{"success":true}' },
      ],
      tools: [],
    });

    const request = vi.mocked(mockOpenAI.responses.create).mock.calls[0][0];

    expect(request.input).toEqual([
      { role: "user", content: "Inspect the login page." },
      reasoningItem,
      {
        type: "function_call",
        call_id: "call-1",
        name: "inspect_page",
        arguments: "{}",
      },
      {
        type: "function_call_output",
        call_id: "call-1",
        output: '{"success":true}',
      },
    ]);
  });

  it("should return final answer when OpenAI finishes", async () => {
    const response = {
      id: "response-2",
      status: "completed",
      output: [],
      output_text: "The login page is working.",
    };

    const mockOpenAI = createMockOpenAI(response);

    const client = createOpenAIAgentClient(mockOpenAI, "test-model");

    const result = await client.generateResponse({
      messages: [
        {
          role: "user",
          content: "Inspect the login page.",
        },
      ],
      tools: [],
    });

    expect(result).toEqual({
      type: "final",
      message: "The login page is working.",
    });
  });

  it("should throw an AI service error when the answer is not completed", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = {
      id: "response-3",
      status: "incomplete",
      output: [],
      output_text: "",
    };

    const mockOpenAI = createMockOpenAI(response);

    const client = createOpenAIAgentClient(mockOpenAI, "test-model");

    await expect(
      client.generateResponse({
        messages: [
          {
            role: "user",
            content: "Inspect the login page.",
          },
        ],
        tools: [],
      }),
    ).rejects.toThrow(
      new AIServiceError("The AI service did not finish its answer."),
    );
  });

  it("should throw an AI service error when the answer is empty", async () => {
    const response = {
      id: "response-4",
      status: "completed",
      output: [],
      output_text: "",
    };

    const client = createOpenAIAgentClient(
      createMockOpenAI(response),
      "test-model",
    );

    const caughtError = await client
      .generateResponse({
        messages: [{ role: "user", content: "Inspect the login page." }],
        tools: [],
      })
      .catch((error: unknown) => error);

    expect(caughtError).toBeInstanceOf(AIServiceError);
    expect((caughtError as AIServiceError).message).toBe(
      "The AI service sent an empty answer.",
    );
  });

  it("should throw an AI service error when the tool arguments cannot be read", async () => {
    const response = {
      id: "response-5",
      status: "completed",
      output: [
        {
          type: "function_call",
          call_id: "call-1",
          name: "click_element",
          arguments: '{"role": "link", "name": ',
        },
      ],
      output_text: "",
    };

    const client = createOpenAIAgentClient(
      createMockOpenAI(response),
      "test-model",
    );

    const caughtError = await client
      .generateResponse({
        messages: [{ role: "user", content: "Click the Next link." }],
        tools: [],
      })
      .catch((error: unknown) => error);

    expect(caughtError).toBeInstanceOf(AIServiceError);
    expect((caughtError as AIServiceError).message).toBe(
      "The AI service sent tool arguments that could not be read.",
    );
  });
});

describe("openAIAgentClient errors", () => {
  function createFailingOpenAI(error: unknown): OpenAIResponsesClient {
    return {
      responses: {
        create: vi.fn().mockRejectedValue(error),
      },
    } as unknown as OpenAIResponsesClient;
  }

  function generateResponseWith(error: unknown) {
    const client = createOpenAIAgentClient(
      createFailingOpenAI(error),
      "test-model",
    );

    return client.generateResponse({
      messages: [
        {
          role: "user",
          content: "Inspect the login page.",
        },
      ],
      tools: [],
    });
  }

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("should hide the provider message when the usage limit is reached", async () => {
    const providerError = new OpenAI.APIError(
      429,
      undefined,
      "Rate limit reached in organization org-secret",
      undefined,
    );

    await expect(generateResponseWith(providerError)).rejects.toThrow(
      "The AI service usage limit was reached. Try again later.",
    );
  });

  it("should explain when the API key is rejected", async () => {
    const providerError = new OpenAI.APIError(
      401,
      undefined,
      "Incorrect API key provided: sk-secret",
      undefined,
    );

    await expect(generateResponseWith(providerError)).rejects.toThrow(
      "The AI service rejected the API key.",
    );
  });

  it("should report other provider errors by status only", async () => {
    const providerError = new OpenAI.APIError(
      500,
      undefined,
      "Internal details",
      undefined,
    );

    await expect(generateResponseWith(providerError)).rejects.toThrow(
      "The AI service returned an error (500).",
    );
  });

  describe("when the request is too large for the AI service", () => {
    // The shape of Groq's answer when one request is bigger than the plan's tokens per minute
    const requestTooLarge = {
      message:
        "Request too large for model `openai/gpt-oss-120b` in organization `org_test` service tier `on_demand` on tokens per minute (TPM): Limit 8000, Requested 8102, please reduce your message size and try again.",
      type: "tokens",
      code: "rate_limit_exceeded",
    };

    const tooMuchTextMessage =
      "The robot sent too much text to the AI service at once, usually because the page is very long.";

    it("should say that too much text was sent", async () => {
      const providerError = new OpenAI.APIError(
        413,
        requestTooLarge,
        requestTooLarge.message,
        undefined,
      );

      await expect(generateResponseWith(providerError)).rejects.toThrow(
        tooMuchTextMessage,
      );
    });

    it("should say that too much text was sent after the real OpenAI client reads the answer, without retrying", async () => {
      let requestCount = 0;

      const server = createServer((_request, response) => {
        requestCount += 1;
        response.writeHead(413, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: requestTooLarge }));
      });

      await new Promise<void>((resolve) => {
        server.listen(0, "127.0.0.1", resolve);
      });

      const address = server.address();

      if (!address || typeof address === "string") {
        throw new Error("Unable to get the test server address");
      }

      const openai = new OpenAI({
        apiKey: "test-key",
        baseURL: `http://127.0.0.1:${address.port}/v1`,
      });
      const client = createOpenAIAgentClient(openai, "test-model");

      const caughtError = await client
        .generateResponse({
          messages: [{ role: "user", content: "Check this long page." }],
          tools: [],
        })
        .catch((error: unknown) => error);

      server.close();

      expect(caughtError).toBeInstanceOf(AIServiceError);
      expect((caughtError as AIServiceError).message).toBe(tooMuchTextMessage);
      expect(requestCount).toBe(1);
    });
  });

  describe("when Groq rejects a tool call", () => {
    // Copied from a real Groq answer: the AI tried to click a checkbox
    const rejectedCheckboxClick = {
      message:
        "Tool call validation failed: tool call validation failed: parameters for tool click_element did not match schema: errors: [`/role`: value must be one of 'button', 'link']",
      type: "invalid_request_error",
      code: "tool_use_failed",
      failed_generation:
        '{"name": "click_element", "arguments": {"name":"Default checkbox","role":"checkbox"}}',
    };

    it("should name the action the robot can't do", async () => {
      const providerError = new OpenAI.APIError(
        400,
        rejectedCheckboxClick,
        rejectedCheckboxClick.message,
        undefined,
      );

      await expect(generateResponseWith(providerError)).rejects.toThrow(
        'The robot can\'t do this yet: the AI tried to use click_element on a checkbox named "Default checkbox".',
      );
    });

    it("should use a general message when the rejected call is not readable", async () => {
      const providerError = new OpenAI.APIError(
        400,
        {
          ...rejectedCheckboxClick,
          failed_generation: '<function=click_element>{"name": "Default',
        },
        "Failed to call a function.",
        undefined,
      );

      await expect(generateResponseWith(providerError)).rejects.toThrow(
        "The AI sent an action the robot could not use.",
      );
    });

    it("should use a general message when Groq does not send the rejected call", async () => {
      const providerError = new OpenAI.APIError(
        400,
        {
          message:
            "tool call validation failed: attempted to call tool 'press_key' which was not in request.tools",
          type: "invalid_request_error",
          code: "tool_use_failed",
        },
        "tool call validation failed",
        undefined,
      );

      await expect(generateResponseWith(providerError)).rejects.toThrow(
        "The AI sent an action the robot could not use.",
      );
    });

    it("should keep the status message for other 400 errors", async () => {
      const providerError = new OpenAI.APIError(
        400,
        {
          message: "Invalid model",
          type: "invalid_request_error",
          code: "model_not_found",
        },
        "Invalid model",
        undefined,
      );

      await expect(generateResponseWith(providerError)).rejects.toThrow(
        "The AI service returned an error (400).",
      );
    });

    it("should name the action after the real OpenAI client reads Groq's answer, without retrying", async () => {
      let requestCount = 0;

      const server = createServer((_request, response) => {
        requestCount += 1;
        response.writeHead(400, { "content-type": "application/json" });
        response.end(JSON.stringify({ error: rejectedCheckboxClick }));
      });

      await new Promise<void>((resolve) => {
        server.listen(0, "127.0.0.1", resolve);
      });

      const address = server.address();

      if (!address || typeof address === "string") {
        throw new Error("Unable to get the test server address");
      }

      const openai = new OpenAI({
        apiKey: "test-key",
        baseURL: `http://127.0.0.1:${address.port}/v1`,
      });
      const client = createOpenAIAgentClient(openai, "test-model");

      const caughtError = await client
        .generateResponse({
          messages: [{ role: "user", content: "Tick the checkbox." }],
          tools: [],
        })
        .catch((error: unknown) => error);

      server.close();

      expect(caughtError).toBeInstanceOf(AIServiceError);
      expect((caughtError as AIServiceError).message).toBe(
        'The robot can\'t do this yet: the AI tried to use click_element on a checkbox named "Default checkbox".',
      );
      expect(requestCount).toBe(1);
    });
  });

  it("should explain when the AI service takes too long", async () => {
    await expect(
      generateResponseWith(new OpenAI.APIConnectionTimeoutError()),
    ).rejects.toThrow("The AI service took too long to answer.");
  });

  it("should report a connection problem", async () => {
    await expect(
      generateResponseWith(new Error("socket hang up")),
    ).rejects.toThrow("Could not reach the AI service.");
  });

  it("should throw an AI service error so the scenario is marked as couldn't run", async () => {
    const providerError = new OpenAI.APIError(429, undefined, "", undefined);

    await expect(generateResponseWith(providerError)).rejects.toBeInstanceOf(
      AIServiceError,
    );
  });

  it("should throw an AI service error after the real OpenAI client stops retrying a usage limit", async () => {
    let requestCount = 0;

    const server = createServer((_request, response) => {
      requestCount += 1;
      // A short wait between retries keeps the test fast
      response.writeHead(429, {
        "content-type": "application/json",
        "retry-after-ms": "1",
      });
      response.end(
        JSON.stringify({
          error: {
            message: "Rate limit reached in organization org-secret",
            type: "rate_limit_exceeded",
          },
        }),
      );
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Unable to get the test server address");
    }

    const openai = new OpenAI({
      apiKey: "test-key",
      baseURL: `http://127.0.0.1:${address.port}/v1`,
    });
    const client = createOpenAIAgentClient(openai, "test-model");

    const caughtError = await client
      .generateResponse({
        messages: [{ role: "user", content: "Inspect the page." }],
        tools: [],
      })
      .catch((error: unknown) => error);

    server.close();

    expect(caughtError).toBeInstanceOf(AIServiceError);
    expect((caughtError as AIServiceError).message).toBe(
      "The AI service usage limit was reached. Try again later.",
    );
    // The first request and the 2 retries the OpenAI client makes by default
    expect(requestCount).toBe(3);
  });
});

describe("openAIAgentClient when the run is stopped", () => {
  const messages = [{ role: "user" as const, content: "Inspect the page." }];

  it("should give the stop signal to the OpenAI request", async () => {
    const mockOpenAI = createMockOpenAI({
      status: "completed",
      output: [],
      output_text: "Done.",
    });
    const abortController = new AbortController();
    const client = createOpenAIAgentClient(mockOpenAI, "test-model");

    await client.generateResponse({
      messages,
      tools: [],
      signal: abortController.signal,
    });

    expect(mockOpenAI.responses.create).toHaveBeenCalledWith(
      expect.objectContaining({ model: "test-model" }),
      { signal: abortController.signal },
    );
  });

  it("should pass a cancelled request's error on unchanged, without logging it as an AI failure", async () => {
    const cancelError = new OpenAI.APIUserAbortError();
    const failingOpenAI = {
      responses: { create: vi.fn().mockRejectedValue(cancelError) },
    } as unknown as OpenAIResponsesClient;
    const abortController = new AbortController();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    abortController.abort();

    const client = createOpenAIAgentClient(failingOpenAI, "test-model");

    await expect(
      client.generateResponse({
        messages,
        tools: [],
        signal: abortController.signal,
      }),
    ).rejects.toBe(cancelError);

    expect(consoleError).not.toHaveBeenCalled();
  });

  it("should stop a real request that is still waiting for the AI", async () => {
    let requestReceived = false;

    const server = createServer(() => {
      requestReceived = true;
    });

    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", resolve);
    });

    const address = server.address();

    if (!address || typeof address === "string") {
      throw new Error("Unable to get the test server address");
    }

    const openai = new OpenAI({
      apiKey: "test-key",
      baseURL: `http://127.0.0.1:${address.port}/v1`,
      maxRetries: 0,
    });
    const client = createOpenAIAgentClient(openai, "test-model");
    const abortController = new AbortController();

    setTimeout(() => {
      abortController.abort();
    }, 200);

    const startedAt = performance.now();

    await expect(
      client.generateResponse({
        messages,
        tools: [],
        signal: abortController.signal,
      }),
    ).rejects.toThrow();

    const elapsedMilliseconds = performance.now() - startedAt;

    server.closeAllConnections();
    server.close();

    expect(requestReceived).toBe(true);
    // The server never answers, so only the stop signal can end the request this early
    expect(elapsedMilliseconds).toBeLessThan(2000);
  });
});
