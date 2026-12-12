import type { CreateRunInput } from "@frontend-qa-lab/contracts";
import { z } from "zod";

import { testConfigurationSchema } from "./test-configuration.schema.js";

export const MAX_REQUIREMENTS_LENGTH = 2000;

export const createRunInputSchema = z.toZod<CreateRunInput>()(
  z.strictObject({
    configuration: testConfigurationSchema,
    requirements: z.string().trim().min(1).max(MAX_REQUIREMENTS_LENGTH),
  }),
);

export type { CreateRunInput };
