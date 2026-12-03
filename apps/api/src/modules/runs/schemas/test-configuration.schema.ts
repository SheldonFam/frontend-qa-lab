import type { TestConfiguration, Viewport } from "@frontend-qa-lab/contracts";
import { z } from "zod";

import { fillRouteLanguage } from "../utils/fill-route-language.js";

const viewportSchema = z.toZod<Viewport>()(
  z.object({
    name: z.string(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
  }),
);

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
      languages: z.string().array().min(1),
      routes: z.string().startsWith("/").array().min(1),
      viewports: z.array(viewportSchema).min(1),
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
