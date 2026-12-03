import type { FailureAnalysis } from "@frontend-qa-lab/contracts";
import { z } from "zod";

const MAX_TEXT_LENGTH = 1000;

export const failureAnalysisSchema = z.toZod<FailureAnalysis>()(
  z.strictObject({
    analysis: z.string().min(1).max(MAX_TEXT_LENGTH),
    suggestedAction: z.string().min(1).max(MAX_TEXT_LENGTH),
  }),
);

export type { FailureAnalysis };
