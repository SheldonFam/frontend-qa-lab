import { afterEach, describe, expect, it, vi } from "vitest";

import { createOpenAIClient } from "./create-openai-client.js";

describe("createOpenAIClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("should stop each AI request after 60 seconds", () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");

    expect(createOpenAIClient().timeout).toBe(60 * 1000);
  });
});
