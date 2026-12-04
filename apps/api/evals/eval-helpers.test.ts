import { afterEach, describe, expect, it } from "vitest";

import { env } from "../src/config/env.js";
import { createEvalOpenAIClient } from "./eval-helpers.js";

describe("createEvalOpenAIClient", () => {
  const originalApiKey = env.OPENAI_API_KEY;

  afterEach(() => {
    env.OPENAI_API_KEY = originalApiKey;
  });

  it("should stop each AI request after 60 seconds, like the app", () => {
    env.OPENAI_API_KEY = "test-key";

    expect(createEvalOpenAIClient().timeout).toBe(60 * 1000);
  });
});
