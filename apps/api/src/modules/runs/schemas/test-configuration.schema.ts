import type {
  LanguageCode,
  TestConfiguration,
  Viewport,
} from "@frontend-qa-lab/contracts";
import { z } from "zod";

import { fillRouteLanguage } from "../utils/fill-route-language.js";

export const MAX_SCENARIOS_PER_RUN = 30;

const LANGUAGE_CODES = ["en", "ms", "zh"] as const;

const MIN_VIEWPORT_SIZE = 320;
const MAX_VIEWPORT_WIDTH = 3840;
const MAX_VIEWPORT_HEIGHT = 2160;
const MAX_VIEWPORT_NAME_LENGTH = 50;
const MAX_ROUTE_LENGTH = 500;

const viewportSchema = z.toZod<Viewport>()(
  z.object({
    name: z.string().trim().min(1).max(MAX_VIEWPORT_NAME_LENGTH),
    width: z.number().int().min(MIN_VIEWPORT_SIZE).max(MAX_VIEWPORT_WIDTH),
    height: z.number().int().min(MIN_VIEWPORT_SIZE).max(MAX_VIEWPORT_HEIGHT),
  }),
);

function hasNoDuplicates(values: string[]): boolean {
  return new Set(values).size === values.length;
}

function hasNoDuplicateSizes(viewports: Viewport[]): boolean {
  const sizes = viewports.map(
    (viewport) => `${viewport.width}x${viewport.height}`,
  );

  return hasNoDuplicates(sizes);
}

export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGE_CODES.some((languageCode) => languageCode === value);
}

function isOnTargetWebsite(targetUrl: string, route: string): boolean {
  try {
    const target = new URL(targetUrl);
    const destination = new URL(route, target);

    return destination.origin === target.origin;
  } catch {
    return false;
  }
}

export const testConfigurationSchema = z.toZod<TestConfiguration>()(
  z
    .object({
      targetUrl: z.url({ protocol: /^https?$/ }),
      languages: z
        .enum(LANGUAGE_CODES)
        .array()
        .min(1)
        .max(MAX_SCENARIOS_PER_RUN)
        .refine(hasNoDuplicates, {
          message: "Each language can only be chosen once",
        }),
      routes: z
        .string()
        .startsWith("/")
        .max(MAX_ROUTE_LENGTH)
        .array()
        .min(1)
        .max(MAX_SCENARIOS_PER_RUN)
        .refine(hasNoDuplicates, {
          message: "Each route can only be added once",
        }),
      viewports: z
        .array(viewportSchema)
        .min(1)
        .max(MAX_SCENARIOS_PER_RUN)
        .refine(hasNoDuplicateSizes, {
          message: "Each screen size can only be chosen once",
        }),
    })
    .refine(
      (configuration) =>
        configuration.routes.every((route) =>
          configuration.languages.every((language) =>
            isOnTargetWebsite(
              configuration.targetUrl,
              fillRouteLanguage(route, language),
            ),
          ),
        ),
      {
        message: "Routes must stay on the target website",
        path: ["routes"],
      },
    ),
);

export type { TestConfiguration, Viewport };
