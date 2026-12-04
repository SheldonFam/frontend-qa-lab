import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";

import { env } from "../src/config/env.js";
import { AI_REQUEST_TIMEOUT_MS } from "../src/utils/create-openai-client.js";

const MAX_RETRIES = 5;
const RESULTS_DIRECTORY = path.join(import.meta.dirname, "results");

export function createEvalOpenAIClient(): OpenAI {
  if (!env.OPENAI_API_KEY) {
    throw new Error(
      "OPENAI_API_KEY is missing. Add it to apps/api/.env first.",
    );
  }

  return new OpenAI({
    apiKey: env.OPENAI_API_KEY,
    maxRetries: MAX_RETRIES,
    timeout: AI_REQUEST_TIMEOUT_MS,
  });
}

export function getSecondsSince(startTime: number): number {
  return Math.round((Date.now() - startTime) / 100) / 10;
}

export async function saveResults(
  examName: string,
  results: unknown,
): Promise<string> {
  await mkdir(RESULTS_DIRECTORY, { recursive: true });

  const timestamp = new Date().toISOString().replaceAll(":", "-");
  const filePath = path.join(
    RESULTS_DIRECTORY,
    `${timestamp}-${examName}.json`,
  );

  await writeFile(filePath, `${JSON.stringify(results, null, 2)}\n`);

  return path.relative(process.cwd(), filePath);
}
