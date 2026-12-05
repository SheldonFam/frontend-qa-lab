import type { Browser, BrowserContext, Page, ViewportSize } from "playwright";

import type { AgentClient, AgentMessage } from "../clients/agent-client.js";
import { openAIAgentClient } from "../clients/openai-agent.client.js";

import { toolExecutor } from "../executor/tool-executor.js";
import { registerAgentTools } from "../register-agent-tools.js";

import {
  attachBrowserDiagnostics,
  createBrowserDiagnostics,
} from "../services/browser-diagnostics.js";

import { toolRegistry } from "../registry/tool-registry.js";

import { convertToolsToDefinitions } from "../utils/tool-schema-converter.js";

import { runAgentLoop, type AgentLoopResult } from "./agent-loop.js";
import { buildAgentStep } from "./build-agent-step.js";

import type {
  ToolCallResult,
  ToolContext,
  ToolResult,
} from "../types/tool.types.js";
import type { AgentStep } from "../../runs/types/scenario.types.js";

import {
  createBrowserContext,
  createPage,
  launchBrowser,
} from "../../../browser/browser-manager.js";
import { env } from "../../../config/env.js";
import { blockPrivateRequests } from "../../../security/block-private-requests.js";

const UNCHANGED_PAGE_RESULT: ToolResult<unknown> = {
  success: true,
  data: {
    unchanged: true,
    message: "The page has not changed since your last inspect_page call.",
  },
  error: null,
};

type AgentRuntimeOptions = {
  runId: string;
  scenarioId: string;
  viewport: ViewportSize;
  language: string;
  allowedTools: string[];
  onAgentStep?: (agentStep: AgentStep) => void;
};

type RunAgentInput = {
  messages: AgentMessage[];
  maxSteps: number;
  client?: AgentClient;
};

type AgentRuntimeSession = {
  page: Page;
  context: BrowserContext;
  diagnostics: ReturnType<typeof createBrowserDiagnostics>;
  agentSteps: AgentStep[];
  toolCallResults: ToolCallResult[];
  toolContext: ToolContext;

  executeTool: (
    toolName: string,
    args: unknown,
  ) => Promise<ToolResult<unknown>>;

  runAgent: (input: RunAgentInput) => Promise<AgentLoopResult>;

  close: () => Promise<void>;
};

export async function createAgentRuntime(
  browser: Browser,
  options: AgentRuntimeOptions,
): Promise<AgentRuntimeSession> {
  registerAgentTools();

  const context = await createBrowserContext(
    browser,
    options.viewport,
    options.language,
  );

  try {
    if (!env.ALLOW_PRIVATE_ADDRESSES) {
      await blockPrivateRequests(context);
    }

    const page = await createPage(context);

    const diagnostics = createBrowserDiagnostics();

    attachBrowserDiagnostics(page, diagnostics);

    const toolContext: ToolContext = {
      page,
      runId: options.runId,
      scenarioId: options.scenarioId,
      diagnostics,
    };

    const executeTool = (
      toolName: string,
      args: unknown,
    ): Promise<ToolResult<unknown>> =>
      toolExecutor.execute({
        toolName,
        args,
        context: toolContext,
        allowedTools: options.allowedTools,
      });

    const agentSteps: AgentStep[] = [];
    const toolCallResults: ToolCallResult[] = [];
    let lastPageInspection: string | null = null;

    const executeAgentTool = async (
      toolName: string,
      args: unknown,
    ): Promise<ToolResult<unknown>> => {
      const result = await executeTool(toolName, args);
      const agentStep = buildAgentStep(toolName, args, result);

      agentSteps.push(agentStep);
      toolCallResults.push({ toolName, result });
      options.onAgentStep?.(agentStep);

      if (toolName === "inspect_page" && result.success) {
        const pageInspection = JSON.stringify(result.data);

        // Every AI request sends the whole conversation again, so repeating an unchanged page wastes the AI usage limit
        if (pageInspection === lastPageInspection) {
          return UNCHANGED_PAGE_RESULT;
        }

        lastPageInspection = pageInspection;
      }

      return result;
    };

    const runAgent = (input: RunAgentInput): Promise<AgentLoopResult> => {
      const registeredTools = toolRegistry
        .getAll()
        .filter((tool) => options.allowedTools.includes(tool.name));

      const toolDefinitions = convertToolsToDefinitions(registeredTools);

      return runAgentLoop({
        client: input.client ?? openAIAgentClient,
        messages: input.messages,
        tools: toolDefinitions,
        executeTool: executeAgentTool,
        maxSteps: input.maxSteps,
      });
    };

    return {
      page,
      context,
      diagnostics,
      agentSteps,
      toolCallResults,
      toolContext,
      executeTool,
      runAgent,
      close: async () => {
        await context.close();
      },
    };
  } catch (error) {
    await context.close();
    throw error;
  }
}

export async function launchAgentBrowser(): Promise<Browser> {
  return launchBrowser();
}
