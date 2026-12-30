import { z } from 'zod';

import { TransparencyLogDetailsSchema } from './common.js';

export const RevokeTransparencyWitnessInputSchema = z.object({
  author: z.string().min(1).max(200),
  reason: z.string().min(1).max(2_000).optional(),
});

export const RevokeTransparencyWitnessOutputSchema = TransparencyLogDetailsSchema;

export type RevokeTransparencyWitnessInput = z.infer<typeof RevokeTransparencyWitnessInputSchema>;
export type RevokeTransparencyWitnessOutput = z.infer<typeof RevokeTransparencyWitnessOutputSchema>;
