import { describe, expect, it } from "vitest";
import { testConfigurationSchema } from "../src/modules/runs/schemas/test-configuration.schema.js";

describe("testConfigurationSchema", () => {
  it("should accept a valid configuration", () => {
    const result = testConfigurationSchema.safeParse({
      targetUrl: "https://example.com",
      languages: ["en", "ms"],
      routes: ["/", "/about"],
      viewports: [
        {
          name: "Desktop",
          width: 1440,
          height: 900,
        },
      ],
    });

    expect(result.success).toBe(true);
  });
});

it("should reject an invalid URL", () => {
  const result = testConfigurationSchema.safeParse({
    targetUrl: "not-a-url",
    languages: ["en"],
    routes: ["/"],
    viewports: [
      {
        name: "Desktop",
        width: 1440,
        height: 900,
      },
    ],
  });

  expect(result.success).toBe(false);
});

it("should reject empty languages", () => {
  const result = testConfigurationSchema.safeParse({
    targetUrl: "https://example.com",
    languages: [],
    routes: ["/"],
    viewports: [
      {
        name: "Desktop",
        width: 1440,
        height: 900,
      },
    ],
  });

  expect(result.success).toBe(false);
});

it("should reject negative viewport width", () => {
  const result = testConfigurationSchema.safeParse({
    targetUrl: "https://example.com",
    languages: ["en"],
    routes: ["/"],
    viewports: [
      {
        name: "Desktop",
        width: -1440,
        height: 900,
      },
    ],
  });

  expect(result.success).toBe(false);
});

function createConfiguration(overrides: Record<string, unknown>) {
  return {
    targetUrl: "https://example.com",
    languages: ["en"],
    routes: ["/"],
    viewports: [
      {
        name: "Desktop",
        width: 1440,
        height: 900,
      },
    ],
    ...overrides,
  };
}

describe("testConfigurationSchema safety rules", () => {
  it("should accept http and https URLs, including localhost", () => {
    const targetUrls = [
      "https://example.com",
      "http://example.com",
      "http://localhost:5173",
    ];

    for (const targetUrl of targetUrls) {
      const result = testConfigurationSchema.safeParse(
        createConfiguration({ targetUrl }),
      );

      expect(result.success).toBe(true);
    }
  });

  it("should reject URLs that are not http or https", () => {
    const targetUrls = [
      "ftp://example.com",
      "file:///etc/passwd",
      "javascript:alert(1)",
    ];

    for (const targetUrl of targetUrls) {
      const result = testConfigurationSchema.safeParse(
        createConfiguration({ targetUrl }),
      );

      expect(result.success).toBe(false);
    }
  });

  it("should accept routes with a query string or a hash", () => {
    const result = testConfigurationSchema.safeParse(
      createConfiguration({ routes: ["/search?q=shoes", "/docs#install"] }),
    );

    expect(result.success).toBe(true);
  });

  it("should reject a route that does not start with a slash", () => {
    const routes = ["login", "", "https://other-site.test/x"];

    for (const route of routes) {
      const result = testConfigurationSchema.safeParse(
        createConfiguration({ routes: [route] }),
      );

      expect(result.success).toBe(false);
    }
  });

  it("should reject a route that leaves the target website", () => {
    const routes = ["//other-site.test/x", "/\\other-site.test/x"];

    for (const route of routes) {
      const result = testConfigurationSchema.safeParse(
        createConfiguration({ routes: [route] }),
      );

      expect(result.success).toBe(false);
    }
  });

  it("should accept routes with a language marker", () => {
    const result = testConfigurationSchema.safeParse(
      createConfiguration({
        languages: ["en", "ms"],
        routes: ["/{language}/login", "/login?lang={language}"],
      }),
    );

    expect(result.success).toBe(true);
  });

  it("should reject a route that leaves the target website after the language is filled in", () => {
    const languages = ["", "/other-site.test", "\\other-site.test"];

    for (const language of languages) {
      const result = testConfigurationSchema.safeParse(
        createConfiguration({
          languages: ["en", language],
          routes: ["/{language}/login"],
        }),
      );

      expect(result.success).toBe(false);
    }
  });
});

describe("testConfigurationSchema limits", () => {
  function isAccepted(overrides: Record<string, unknown>): boolean {
    return testConfigurationSchema.safeParse(createConfiguration(overrides))
      .success;
  }

  it("should accept the screen sizes and languages the web form offers", () => {
    expect(
      isAccepted({
        languages: ["en", "ms", "zh"],
        viewports: [
          { name: "Desktop", width: 1440, height: 900 },
          { name: "Tablet", width: 768, height: 1024 },
          { name: "Mobile", width: 390, height: 844 },
        ],
      }),
    ).toBe(true);
  });

  it("should accept screen sizes at the edges of the allowed range", () => {
    expect(
      isAccepted({ viewports: [{ name: "Small", width: 320, height: 320 }] }),
    ).toBe(true);
    expect(
      isAccepted({ viewports: [{ name: "4K", width: 3840, height: 2160 }] }),
    ).toBe(true);
  });

  it("should reject screen sizes that are too big or too small", () => {
    const viewports = [
      { name: "Huge", width: 100000, height: 100000 },
      { name: "Too wide", width: 3841, height: 900 },
      { name: "Too tall", width: 1440, height: 2161 },
      { name: "Too narrow", width: 319, height: 900 },
      { name: "Too short", width: 1440, height: 319 },
    ];

    for (const viewport of viewports) {
      expect(isAccepted({ viewports: [viewport] })).toBe(false);
    }
  });

  it("should reject an empty or very long screen name", () => {
    expect(
      isAccepted({ viewports: [{ name: " ", width: 1440, height: 900 }] }),
    ).toBe(false);
    expect(
      isAccepted({
        viewports: [{ name: "x".repeat(51), width: 1440, height: 900 }],
      }),
    ).toBe(false);
  });

  it("should reject languages the app does not offer", () => {
    const languages = ["fr", "English", "not a locale!!", "<script>"];

    for (const language of languages) {
      expect(isAccepted({ languages: [language] })).toBe(false);
    }
  });

  it("should reject a route longer than 500 characters", () => {
    expect(isAccepted({ routes: [`/${"a".repeat(499)}`] })).toBe(true);
    expect(isAccepted({ routes: [`/${"a".repeat(500)}`] })).toBe(false);
  });

  it("should reject the same language, route or screen size chosen twice", () => {
    expect(isAccepted({ languages: ["en", "en"] })).toBe(false);
    expect(isAccepted({ routes: ["/pricing", "/pricing"] })).toBe(false);
    expect(
      isAccepted({
        viewports: [
          { name: "Desktop", width: 1440, height: 900 },
          { name: "Laptop", width: 1440, height: 900 },
        ],
      }),
    ).toBe(false);
  });

  it("should reject more than 30 routes", () => {
    const routes = Array.from({ length: 31 }, (_, index) => `/page-${index}`);

    expect(isAccepted({ routes: routes.slice(0, 30) })).toBe(true);
    expect(isAccepted({ routes })).toBe(false);
  });

  it("should reject a huge list quickly instead of checking every route and language", () => {
    const routes = Array.from({ length: 2000 }, (_, index) => `/page-${index}`);
    const languages = Array.from({ length: 2000 }, () => "en");

    const startedAt = performance.now();
    const accepted = isAccepted({ routes, languages });
    const elapsedMilliseconds = performance.now() - startedAt;

    expect(accepted).toBe(false);
    // Before the limits, checking 2,000 routes x 2,000 languages took about 2.7 seconds
    expect(elapsedMilliseconds).toBeLessThan(500);
  });
});
