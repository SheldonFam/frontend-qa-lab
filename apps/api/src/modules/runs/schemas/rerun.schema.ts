import type { RerunInput } from "@frontend-qa-lab/contracts";
import { z } from "zod";

export const rerunInputSchema = z.toZod<RerunInput>()(
  z.strictObject({
    scope: z.enum(["all", "failed"]),
  }),
);

export type { RerunInput };
